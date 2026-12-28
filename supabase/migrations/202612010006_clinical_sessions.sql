begin;
create table public.clinical_sessions(
  id uuid primary key default gen_random_uuid(),clinic_id uuid not null,patient_id uuid not null,plan_id uuid,
  date date not null,
  kind text not null check(kind in ('Registro inicial','Control de evolución','Cambio de brackets','Ajuste de ortodoncia','Tratamiento especial','Otra atención')),
  procedure_text text not null check(char_length(btrim(procedure_text)) between 1 and 500),
  area text not null default '' check(char_length(area)<=160),
  notes text not null check(char_length(btrim(notes)) between 1 and 8000),
  follow_up text not null default '' check(char_length(follow_up)<=4000),
  request_key text not null check(char_length(request_key) between 8 and 100),
  recorded_by uuid references auth.users(id) on delete set null,recorded_name text not null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key(clinic_id,patient_id) references public.patients(clinic_id,id) on delete restrict,
  foreign key(clinic_id,patient_id,plan_id) references public.treatment_plans(clinic_id,patient_id,id) on delete restrict,
  unique(clinic_id,patient_id,id),unique(clinic_id,patient_id,request_key)
);
create index clinical_sessions_clinic_idx on public.clinical_sessions(clinic_id,date desc,created_at desc,id);
create index clinical_sessions_plan_idx on public.clinical_sessions(clinic_id,patient_id,plan_id);
alter table public.clinical_sessions enable row level security;
revoke all on public.clinical_sessions from public,anon,authenticated;
grant select on public.clinical_sessions to authenticated;
create policy sessions_read_clinical on public.clinical_sessions for select to authenticated
  using(private.has_clinic_permission(clinic_id,'pacientes') and private.has_clinic_permission(clinic_id,'tratamientos'));
create function public.get_clinical_sessions(p_clinic_id uuid) returns setof public.clinical_sessions
language plpgsql stable security invoker set search_path='' as $$
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then
    raise exception 'Clinical session access denied' using errcode='42501';end if;
  return query select * from public.clinical_sessions where clinic_id=p_clinic_id;
end;$$;
revoke all on function public.get_clinical_sessions(uuid) from public,anon;
grant execute on function public.get_clinical_sessions(uuid) to authenticated;
create function public.add_clinical_session(p_clinic_id uuid,p_patient_id uuid,p_plan_id uuid,p_date date,p_kind text,p_procedure text,p_area text,p_notes text,p_follow_up text,p_request_key text)
returns setof public.clinical_sessions language plpgsql security definer set search_path='' as $$
declare saved public.clinical_sessions;author_name text;
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then
    raise exception 'Clinical session access denied' using errcode='42501';end if;
  if not exists(select 1 from public.patients where id=p_patient_id and clinic_id=p_clinic_id) then
    raise exception 'Patient unavailable' using errcode='42501';end if;
  select coalesce(nullif(btrim(full_name),''),'Profesional de la clínica') into author_name from public.profiles where id=auth.uid();
  insert into public.clinical_sessions(clinic_id,patient_id,plan_id,date,kind,procedure_text,area,notes,follow_up,request_key,recorded_by,recorded_name)
    values(p_clinic_id,p_patient_id,p_plan_id,p_date,p_kind,btrim(p_procedure),btrim(p_area),btrim(p_notes),btrim(p_follow_up),p_request_key,auth.uid(),coalesce(author_name,'Profesional de la clínica'))
    on conflict(clinic_id,patient_id,request_key) do nothing returning * into saved;
  if not found then select * into saved from public.clinical_sessions where clinic_id=p_clinic_id and patient_id=p_patient_id and request_key=p_request_key;end if;
  return next saved;
end;$$;
revoke all on function public.add_clinical_session(uuid,uuid,uuid,date,text,text,text,text,text,text) from public,anon;
grant execute on function public.add_clinical_session(uuid,uuid,uuid,date,text,text,text,text,text,text) to authenticated;
commit;
