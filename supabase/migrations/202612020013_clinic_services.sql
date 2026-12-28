begin;
create function private.service_name_key(value text) returns text language sql immutable set search_path='' as $$
 select lower(translate(regexp_replace(btrim(normalize(value,NFD)),'[̀-ͯ]','','g'), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz'));
$$;
revoke all on function private.service_name_key(text) from public,anon;
grant execute on function private.service_name_key(text) to authenticated;
create table public.clinic_services(
 id uuid primary key,clinic_id uuid not null references public.clinics(id) on delete cascade,
 name text not null check(char_length(name) between 3 and 120),
 name_key text generated always as(private.service_name_key(name)) stored,
 description text not null default '' check(char_length(description)<=2000),
 price_cents bigint not null check(price_cents between 0 and 99999999999),
 currency text not null check(currency in('USD','VES','BOB','EUR')),
 duration integer not null check(duration in(15,30,45,60,90,120)),active boolean not null default true,
 revision integer not null default 1 check(revision>0),
 created_at timestamptz not null default clock_timestamp(),updated_at timestamptz not null default clock_timestamp(),
 updated_by uuid references auth.users(id) on delete set null,unique(clinic_id,name_key)
);
alter table public.clinic_services enable row level security;
revoke all on public.clinic_services from public,anon,authenticated;
grant select on public.clinic_services to authenticated;
create policy clinic_services_read on public.clinic_services for select to authenticated using(private.is_clinic_member(clinic_id));
create table public.clinic_service_versions(
 service_id uuid not null references public.clinic_services(id) on delete cascade,
 clinic_id uuid not null references public.clinics(id) on delete cascade,revision integer not null,
 snapshot jsonb not null,recorded_by uuid references auth.users(id) on delete set null,
 recorded_at timestamptz not null default clock_timestamp(),primary key(service_id,revision)
);
alter table public.clinic_service_versions enable row level security;
revoke all on public.clinic_service_versions from public,anon,authenticated;
grant select on public.clinic_service_versions to authenticated;
create policy clinic_service_versions_read on public.clinic_service_versions for select to authenticated using(private.has_clinic_permission(clinic_id,'configuracion'));
create function public.list_clinic_services(p_clinic_id uuid) returns setof public.clinic_services language plpgsql stable security invoker set search_path='' as $$
begin
 if auth.uid() is null or not private.is_clinic_member(p_clinic_id) then raise exception 'Service access denied' using errcode='42501';end if;
 return query select * from public.clinic_services where clinic_id=p_clinic_id order by name,id;
end;$$;
create function public.save_clinic_service(p_clinic_id uuid,p_id uuid,p_name text,p_description text,p_price_cents bigint,p_currency text,p_duration integer,p_active boolean,p_expected_revision integer)
 returns setof public.clinic_services language plpgsql security definer set search_path='' as $$
declare saved public.clinic_services;clean_name text;
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'configuracion') then raise exception 'Service write denied' using errcode='42501';end if;
 clean_name:=btrim(regexp_replace(p_name,'\s+',' ','g'));
 if p_id is null or clean_name is null or char_length(clean_name) not between 3 and 120 or p_description is null or char_length(btrim(p_description))>2000
 or p_price_cents is null or p_price_cents not between 0 and 99999999999 or p_currency is null or p_currency not in('USD','VES','BOB','EUR')
 or p_duration is null or p_duration not in(15,30,45,60,90,120) or p_active is null or p_expected_revision is null or p_expected_revision<0 then
 raise exception 'Invalid service data' using errcode='22023';end if;
 -- Serialize catalog writes in this clinic, including simultaneous creates/retries.
 perform 1 from public.clinics where id=p_clinic_id for update;
 select * into saved from public.clinic_services where id=p_id for update;
 if found then
  if saved.clinic_id<>p_clinic_id then raise exception 'Service unavailable' using errcode='42501';end if;
  if saved.revision<>p_expected_revision then
   if saved.name=clean_name and saved.description=btrim(p_description) and saved.price_cents=p_price_cents and saved.currency=p_currency and saved.duration=p_duration and saved.active=p_active then return next saved;return;end if;
   raise exception 'Service changed; reload catalog' using errcode='40001';
  end if;
  if saved.name=clean_name and saved.description=btrim(p_description) and saved.price_cents=p_price_cents and saved.currency=p_currency and saved.duration=p_duration and saved.active=p_active then return next saved;return;end if;
  update public.clinic_services set name=clean_name,description=btrim(p_description),price_cents=p_price_cents,currency=p_currency,duration=p_duration,active=p_active,revision=revision+1,updated_at=clock_timestamp(),updated_by=auth.uid() where id=p_id returning * into saved;
 else
  if p_expected_revision<>0 then raise exception 'Service no longer available' using errcode='40001';end if;
  insert into public.clinic_services(id,clinic_id,name,description,price_cents,currency,duration,active,updated_by)
   values(p_id,p_clinic_id,clean_name,btrim(p_description),p_price_cents,p_currency,p_duration,p_active,auth.uid()) returning * into saved;
 end if;
 insert into public.clinic_service_versions(service_id,clinic_id,revision,snapshot,recorded_by) values(saved.id,saved.clinic_id,saved.revision,to_jsonb(saved)-'updated_by',auth.uid());
 return next saved;
end;$$;
revoke all on function public.list_clinic_services(uuid),public.save_clinic_service(uuid,uuid,text,text,bigint,text,integer,boolean,integer) from public,anon;
grant execute on function public.list_clinic_services(uuid),public.save_clinic_service(uuid,uuid,text,text,bigint,text,integer,boolean,integer) to authenticated;
commit;
