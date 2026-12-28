begin;
create function private.normalize_budget_items(input jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
declare item jsonb;result jsonb:='[]';ids text[]:='{}';quantity integer;unit_cents bigint;amount numeric:=0;
begin
 if input is null or jsonb_typeof(input)<>'array' then raise exception 'Invalid budget items' using errcode='22023';end if;
 if jsonb_array_length(input) not between 1 and 100 then raise exception 'Invalid budget item count' using errcode='22023';end if;
 for item in select * from jsonb_array_elements(input) loop
  if jsonb_typeof(item)<>'object' or jsonb_typeof(item->'id') is distinct from 'string' or char_length(item->>'id') not between 1 and 100
    or jsonb_typeof(item->'description') is distinct from 'string' or char_length(btrim(item->>'description')) not between 1 and 500
    or jsonb_typeof(item->'quantity') is distinct from 'number' or not (item->>'quantity' ~ '^[0-9]{1,3}$')
    or jsonb_typeof(item->'unitCents') is distinct from 'number' or not (item->>'unitCents' ~ '^[0-9]{1,11}$') then raise exception 'Invalid budget line' using errcode='22023';end if;
  if (item->>'id')=any(ids) then raise exception 'Duplicate budget line' using errcode='22023';end if;
  ids:=array_append(ids,item->>'id');quantity:=(item->>'quantity')::integer;unit_cents:=(item->>'unitCents')::bigint;
  if quantity not between 1 and 999 or unit_cents not between 1 and 99999999999 then raise exception 'Invalid budget amount' using errcode='22023';end if;
  amount:=amount+quantity::numeric*unit_cents;if amount>99999999999 then raise exception 'Budget total exceeds limit' using errcode='22003';end if;
  result:=result||jsonb_build_array(jsonb_build_object('id',item->>'id','description',btrim(item->>'description'),'quantity',quantity,'unitCents',unit_cents));
 end loop;
 return result;
end;$$;
revoke all on function private.normalize_budget_items(jsonb) from public,anon,authenticated;
create table public.patient_budgets(
 id uuid primary key default gen_random_uuid(),clinic_id uuid not null,patient_id uuid not null,plan_id uuid,
 title text not null check(char_length(btrim(title)) between 1 and 200),date date not null,currency text not null check(currency in('USD','VES','BOB','EUR')),
 status text not null check(status in('Borrador','Aprobado','Rechazado')),items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items) between 1 and 100),
 total_cents bigint not null check(total_cents between 1 and 99999999999),note text not null default '' check(char_length(note)<=4000),
 request_key text not null check(char_length(request_key) between 8 and 100),revision integer not null default 1 check(revision>=1),
 created_by uuid references auth.users(id) on delete set null,updated_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default clock_timestamp(),updated_at timestamptz not null default clock_timestamp(),
 foreign key(clinic_id,patient_id) references public.patients(clinic_id,id) on delete restrict,
 foreign key(clinic_id,patient_id,plan_id) references public.treatment_plans(clinic_id,patient_id,id) on delete restrict,
 unique(clinic_id,patient_id,id),unique(clinic_id,patient_id,id,currency),unique(clinic_id,patient_id,request_key)
);
create index patient_budgets_patient_idx on public.patient_budgets(clinic_id,patient_id,date desc,created_at desc,id);
create table public.patient_payments(
 id uuid primary key default gen_random_uuid(),clinic_id uuid not null,patient_id uuid not null,budget_id uuid not null,currency text not null,
 cents bigint not null check(cents between 1 and 99999999999),date date not null,method text not null check(method in('Efectivo','Transferencia','Tarjeta','Otro')),
 reference text not null default '' check(char_length(reference)<=200),note text not null default '' check(char_length(note)<=4000),
 request_key text not null check(char_length(request_key) between 8 and 100),recorded_by uuid references auth.users(id) on delete set null,recorded_at timestamptz not null default clock_timestamp(),
 foreign key(clinic_id,patient_id,budget_id,currency) references public.patient_budgets(clinic_id,patient_id,id,currency) on delete restrict,
 unique(clinic_id,patient_id,budget_id,request_key)
);
create index patient_payments_budget_idx on public.patient_payments(clinic_id,patient_id,budget_id,date,recorded_at,id);
create table public.patient_budget_versions(
 clinic_id uuid not null,patient_id uuid not null,budget_id uuid not null,revision integer not null,snapshot jsonb not null,
 recorded_by uuid references auth.users(id) on delete set null,recorded_at timestamptz not null,
 primary key(budget_id,revision),foreign key(clinic_id,patient_id,budget_id) references public.patient_budgets(clinic_id,patient_id,id) on delete restrict
);
create index patient_budget_versions_patient_idx on public.patient_budget_versions(clinic_id,patient_id,budget_id,revision desc);
alter table public.patient_budgets enable row level security;
alter table public.patient_payments enable row level security;
alter table public.patient_budget_versions enable row level security;
revoke all on public.patient_budgets,public.patient_payments,public.patient_budget_versions from public,anon,authenticated;
grant select on public.patient_budgets,public.patient_payments,public.patient_budget_versions to authenticated;
create policy patient_budgets_read on public.patient_budgets for select to authenticated using(private.has_clinic_permission(clinic_id,'pacientes') and private.has_clinic_permission(clinic_id,'pagos'));
create policy patient_payments_read on public.patient_payments for select to authenticated using(private.has_clinic_permission(clinic_id,'pacientes') and private.has_clinic_permission(clinic_id,'pagos'));
create policy patient_budget_versions_read on public.patient_budget_versions for select to authenticated using(private.has_clinic_permission(clinic_id,'pacientes') and private.has_clinic_permission(clinic_id,'pagos'));
create function private.record_patient_budget_version() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
  if(to_jsonb(new)-'created_by'-'updated_by')=(to_jsonb(old)-'created_by'-'updated_by') then return new;end if;
  if new.revision<>old.revision+1 or new.clinic_id<>old.clinic_id or new.patient_id<>old.patient_id then raise exception 'Invalid budget revision' using errcode='22023';end if;
 end if;
 insert into public.patient_budget_versions(clinic_id,patient_id,budget_id,revision,snapshot,recorded_by,recorded_at) values(new.clinic_id,new.patient_id,new.id,new.revision,to_jsonb(new)-'created_by'-'updated_by',new.updated_by,new.updated_at);
 return new;
end;$$;
revoke all on function private.record_patient_budget_version() from public,anon,authenticated;
create trigger patient_budget_version_after_write after insert or update on public.patient_budgets for each row execute function private.record_patient_budget_version();

create view public.patient_budget_overview with(security_invoker=true,security_barrier=true) as
 select b.*,coalesce(p.paid_cents,0)::bigint as paid_cents,coalesce(p.payments,'[]'::jsonb) as payments
 from public.patient_budgets b left join lateral(
  select sum(cents) as paid_cents,jsonb_agg(jsonb_build_object('id',id,'cents',cents,'date',date,'method',method,'reference',reference,'note',note,'request_key',request_key,'recorded_by',recorded_by,'recorded_at',recorded_at) order by date,recorded_at,id) as payments
  from public.patient_payments where clinic_id=b.clinic_id and patient_id=b.patient_id and budget_id=b.id
 )p on true;
revoke all on public.patient_budget_overview from public,anon,authenticated;
grant select on public.patient_budget_overview to authenticated;
create function public.get_patient_budgets(p_clinic_id uuid,p_patient_id uuid) returns setof public.patient_budget_overview language plpgsql stable security invoker set search_path='' as $$
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'pagos') then raise exception 'Financial access denied' using errcode='42501';end if;
 if not exists(select 1 from public.patients where clinic_id=p_clinic_id and id=p_patient_id) then raise exception 'Patient unavailable' using errcode='42501';end if;
 return query select * from public.patient_budget_overview where clinic_id=p_clinic_id and patient_id=p_patient_id;
end;$$;
create function public.save_patient_budget(p_clinic_id uuid,p_patient_id uuid,p_plan_id uuid,p_title text,p_date date,p_currency text,p_status text,p_items jsonb,p_note text,p_request_key text,
 p_budget_id uuid default null,p_expected_revision integer default null) returns setof public.patient_budget_overview language plpgsql security definer set search_path='' as $$
declare saved public.patient_budgets;normalized jsonb;amount bigint;
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'pagos') then raise exception 'Financial access denied' using errcode='42501';end if;
 if not exists(select 1 from public.patients where clinic_id=p_clinic_id and id=p_patient_id) then raise exception 'Patient unavailable' using errcode='42501';end if;
 normalized:=private.normalize_budget_items(p_items);select sum((item->>'quantity')::bigint*(item->>'unitCents')::bigint)::bigint into amount from jsonb_array_elements(normalized)item;
 if p_budget_id is null then
  insert into public.patient_budgets(clinic_id,patient_id,plan_id,title,date,currency,status,items,total_cents,note,request_key,created_by,updated_by)
  values(p_clinic_id,p_patient_id,p_plan_id,btrim(p_title),p_date,p_currency,p_status,normalized,amount,btrim(p_note),p_request_key,auth.uid(),auth.uid())
  on conflict(clinic_id,patient_id,request_key) do nothing returning * into saved;
  if not found then select * into saved from public.patient_budgets where clinic_id=p_clinic_id and patient_id=p_patient_id and request_key=p_request_key;end if;
 else
  select * into saved from public.patient_budgets where id=p_budget_id and clinic_id=p_clinic_id and patient_id=p_patient_id for update;
  if not found then raise exception 'Budget unavailable' using errcode='42501';end if;
  if saved.revision is distinct from p_expected_revision then
   if saved.plan_id is not distinct from p_plan_id and saved.title=btrim(p_title) and saved.date=p_date and saved.currency=p_currency and saved.status=p_status and saved.items=normalized and saved.note=btrim(p_note) then
    return query select * from public.patient_budget_overview where id=saved.id;return;
   end if;
   raise exception 'Budget changed; reload' using errcode='40001';
  end if;
  if exists(select 1 from public.patient_payments where budget_id=saved.id) then raise exception 'Budget already has payments' using errcode='55000';end if;
  update public.patient_budgets set plan_id=p_plan_id,title=btrim(p_title),date=p_date,currency=p_currency,status=p_status,items=normalized,total_cents=amount,note=btrim(p_note),revision=saved.revision+1,updated_by=auth.uid(),updated_at=clock_timestamp() where id=saved.id returning * into saved;
 end if;
 return query select * from public.patient_budget_overview where id=saved.id;
end;$$;
create function public.add_patient_payment(p_clinic_id uuid,p_patient_id uuid,p_budget_id uuid,p_cents bigint,p_date date,p_method text,p_reference text,p_note text,p_request_key text)
 returns setof public.patient_budget_overview language plpgsql security definer set search_path='' as $$
declare budget public.patient_budgets;received bigint;zone text;
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'pagos') then raise exception 'Financial access denied' using errcode='42501';end if;
 -- Every budget edit and payment insertion locks this same parent row.
 select * into budget from public.patient_budgets where id=p_budget_id and clinic_id=p_clinic_id and patient_id=p_patient_id for update;
 if not found then raise exception 'Budget unavailable' using errcode='42501';end if;
 -- Check idempotency before the remaining balance so a retry also works when fully paid.
 if exists(select 1 from public.patient_payments where clinic_id=p_clinic_id and patient_id=p_patient_id and budget_id=p_budget_id and request_key=p_request_key) then
  return query select * from public.patient_budget_overview where id=p_budget_id;return;
 end if;
 if budget.status<>'Aprobado' then raise exception 'Budget is not approved' using errcode='55000';end if;
 select timezone into zone from public.clinics where id=p_clinic_id;
 select coalesce(sum(cents),0)::bigint into received from public.patient_payments where budget_id=p_budget_id;
 if p_cents is null or p_cents<=0 or p_cents>budget.total_cents-received or p_date is null or p_date>(clock_timestamp() at time zone zone)::date then raise exception 'Invalid payment amount/date/balance' using errcode='22023';end if;
 insert into public.patient_payments(clinic_id,patient_id,budget_id,currency,cents,date,method,reference,note,request_key,recorded_by)
 values(p_clinic_id,p_patient_id,p_budget_id,budget.currency,p_cents,p_date,p_method,btrim(p_reference),btrim(p_note),p_request_key,auth.uid());
 return query select * from public.patient_budget_overview where id=p_budget_id;
end;$$;
revoke all on function public.get_patient_budgets(uuid,uuid),public.save_patient_budget(uuid,uuid,uuid,text,date,text,text,jsonb,text,text,uuid,integer),public.add_patient_payment(uuid,uuid,uuid,bigint,date,text,text,text,text) from public,anon;
grant execute on function public.get_patient_budgets(uuid,uuid),public.save_patient_budget(uuid,uuid,uuid,text,date,text,text,jsonb,text,text,uuid,integer),public.add_patient_payment(uuid,uuid,uuid,bigint,date,text,text,text,text) to authenticated;
commit;
