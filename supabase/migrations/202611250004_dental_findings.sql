begin;
create table public.patient_dental_findings (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  patient_id uuid not null,
  tooth smallint not null check ((tooth/10 between 1 and 4 and tooth%10 between 1 and 8) or (tooth/10 between 5 and 8 and tooth%10 between 1 and 5)),
  surfaces text[] not null check (cardinality(surfaces) between 1 and 5 and array_position(surfaces,null) is null),
  condition text not null check (condition in ('Caries','Restauración','Corona','Endodoncia','Pieza ausente','Extracción','Bracket','Otro')),
  status text not null check (status in ('Hallazgo','Pendiente','Realizado')),
  notes text not null default '' check (char_length(notes)<=4000),
  date date not null,
  request_key text not null check (char_length(request_key) between 8 and 100),
  recorded_by uuid references auth.users(id) on delete set null,
  recorded_name text not null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (clinic_id,patient_id) references public.patients(clinic_id,id) on delete restrict,
  unique(clinic_id,patient_id,request_key)
);
create index dental_findings_patient_idx on public.patient_dental_findings(clinic_id,patient_id,date desc,created_at desc,id);
alter table public.patient_dental_findings enable row level security;
revoke all on public.patient_dental_findings from public, anon, authenticated;
grant select on public.patient_dental_findings to authenticated;
create policy dental_findings_read_clinical on public.patient_dental_findings for select to authenticated
  using (private.has_clinic_permission(clinic_id,'pacientes') and private.has_clinic_permission(clinic_id,'tratamientos'));

create function public.get_patient_dental_findings(p_clinic_id uuid,p_patient_id uuid)
returns setof public.patient_dental_findings language plpgsql stable security invoker set search_path='' as $$
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then
    raise exception 'Dental finding access denied' using errcode='42501';
  end if;
  if not exists(select 1 from public.patients where clinic_id=p_clinic_id and id=p_patient_id) then
    raise exception 'Patient unavailable' using errcode='42501';
  end if;
  return query select * from public.patient_dental_findings where clinic_id=p_clinic_id and patient_id=p_patient_id;
end;
$$;
revoke all on function public.get_patient_dental_findings(uuid,uuid) from public, anon;
grant execute on function public.get_patient_dental_findings(uuid,uuid) to authenticated;

-- Append-only: subsequent observations add records instead of overwriting history.
create function public.add_patient_dental_finding(
  p_clinic_id uuid,p_patient_id uuid,p_tooth smallint,p_surfaces text[],
  p_condition text,p_status text,p_notes text,p_date date,p_request_key text
) returns setof public.patient_dental_findings language plpgsql security definer set search_path='' as $$
declare saved public.patient_dental_findings; allowed text[]; author_name text;
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then
    raise exception 'Dental finding access denied' using errcode='42501';
  end if;
  if not exists(select 1 from public.patients where clinic_id=p_clinic_id and id=p_patient_id) then
    raise exception 'Patient unavailable' using errcode='42501';
  end if;
  allowed := array['Pieza completa','Mesial','Distal','Vestibular',
    case when p_tooth/10 in (1,2,5,6) then 'Palatina' else 'Lingual' end,
    case when p_tooth%10 <= 3 then 'Incisal' else 'Oclusal' end];
  if p_tooth is null or p_surfaces is null or p_condition is null or p_status is null or p_notes is null or p_date is null or p_request_key is null
    or not (p_surfaces <@ allowed) or cardinality(p_surfaces) <> (select count(distinct surface) from unnest(p_surfaces) surface)
    or ('Pieza completa'=any(p_surfaces) and cardinality(p_surfaces)<>1)
    or (p_condition in ('Pieza ausente','Extracción') and p_surfaces<>array['Pieza completa'])
    or (p_condition='Otro' and btrim(p_notes)='') then
    raise exception 'Invalid dental finding' using errcode='22023';
  end if;
  select coalesce(nullif(btrim(full_name),''),'Profesional de la clínica') into author_name from public.profiles where id=auth.uid();
  insert into public.patient_dental_findings(clinic_id,patient_id,tooth,surfaces,condition,status,notes,date,request_key,recorded_by,recorded_name)
    values(p_clinic_id,p_patient_id,p_tooth,p_surfaces,p_condition,p_status,btrim(p_notes),p_date,p_request_key,auth.uid(),coalesce(author_name,'Profesional de la clínica'))
    on conflict(clinic_id,patient_id,request_key) do nothing returning * into saved;
  if not found then
    select * into saved from public.patient_dental_findings where clinic_id=p_clinic_id and patient_id=p_patient_id and request_key=p_request_key;
  end if;
  return next saved;
end;
$$;
revoke all on function public.add_patient_dental_finding(uuid,uuid,smallint,text[],text,text,text,date,text) from public, anon;
grant execute on function public.add_patient_dental_finding(uuid,uuid,smallint,text[],text,text,text,date,text) to authenticated;
commit;
