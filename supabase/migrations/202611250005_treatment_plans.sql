begin;
create table public.treatment_plans (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,patient_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  diagnosis text not null check (char_length(btrim(diagnosis)) between 1 and 4000),
  area text not null default '' check (char_length(area)<=160),
  objective text not null default '' check (char_length(objective)<=4000),
  start date not null,sessions integer check (sessions between 1 and 10000),
  status text not null check (status in ('Planificado','En curso','Finalizado','Suspendido')),
  dentist text not null check (char_length(btrim(dentist)) between 1 and 160),
  request_key text not null check (char_length(request_key) between 8 and 100),
  created_at timestamptz not null default clock_timestamp(),created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default clock_timestamp(),updated_by uuid references auth.users(id) on delete set null,
  foreign key (clinic_id,patient_id) references public.patients(clinic_id,id) on delete restrict,
  unique(clinic_id,patient_id,id),unique(clinic_id,patient_id,request_key)
);
create index treatment_plans_clinic_idx on public.treatment_plans(clinic_id,created_at desc,id);
create index treatment_plans_patient_idx on public.treatment_plans(clinic_id,patient_id);
alter table public.treatment_plans enable row level security;
revoke all on public.treatment_plans from public,anon,authenticated;
grant select on public.treatment_plans to authenticated;
create policy treatment_plans_read_clinical on public.treatment_plans for select to authenticated
  using (private.has_clinic_permission(clinic_id,'pacientes') and private.has_clinic_permission(clinic_id,'tratamientos'));
create function public.get_treatment_plans(p_clinic_id uuid)
returns setof public.treatment_plans language plpgsql stable security invoker set search_path='' as $$
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then
    raise exception 'Treatment access denied' using errcode='42501';
  end if;
  return query select * from public.treatment_plans where clinic_id=p_clinic_id;
end;
$$;
revoke all on function public.get_treatment_plans(uuid) from public,anon;
grant execute on function public.get_treatment_plans(uuid) to authenticated;
create function public.save_treatment_plan(
  p_clinic_id uuid,p_patient_id uuid,p_title text,p_diagnosis text,p_area text,p_objective text,
  p_start date,p_sessions integer,p_status text,p_dentist text,p_request_key text,
  p_plan_id uuid default null,p_expected_updated_at timestamptz default null
) returns setof public.treatment_plans language plpgsql security definer set search_path='' as $$
declare saved public.treatment_plans;
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then
    raise exception 'Treatment access denied' using errcode='42501';
  end if;
  if not exists(select 1 from public.patients where clinic_id=p_clinic_id and id=p_patient_id) then
    raise exception 'Patient unavailable' using errcode='42501';
  end if;
  if p_plan_id is null then
    insert into public.treatment_plans(clinic_id,patient_id,title,diagnosis,area,objective,start,sessions,status,dentist,request_key,created_by,updated_by)
      values(p_clinic_id,p_patient_id,btrim(p_title),btrim(p_diagnosis),btrim(p_area),btrim(p_objective),p_start,p_sessions,p_status,btrim(p_dentist),p_request_key,auth.uid(),auth.uid())
      on conflict(clinic_id,patient_id,request_key) do nothing returning * into saved;
    if not found then select * into saved from public.treatment_plans where clinic_id=p_clinic_id and patient_id=p_patient_id and request_key=p_request_key; end if;
  else
    update public.treatment_plans set title=btrim(p_title),diagnosis=btrim(p_diagnosis),area=btrim(p_area),objective=btrim(p_objective),
      start=p_start,sessions=p_sessions,status=p_status,dentist=btrim(p_dentist),updated_at=clock_timestamp(),updated_by=auth.uid()
      where id=p_plan_id and clinic_id=p_clinic_id and patient_id=p_patient_id and updated_at=p_expected_updated_at returning * into saved;
    if not found then raise exception 'Treatment changed or unavailable; reload' using errcode='40001'; end if;
  end if;
  return next saved;
end;
$$;
revoke all on function public.save_treatment_plan(uuid,uuid,text,text,text,text,date,integer,text,text,text,uuid,timestamptz) from public,anon;
grant execute on function public.save_treatment_plan(uuid,uuid,text,text,text,text,date,integer,text,text,text,uuid,timestamptz) to authenticated;
commit;
