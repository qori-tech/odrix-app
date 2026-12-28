begin;
create table public.ortho_progress (
  clinic_id uuid not null,
  patient_id uuid not null,
  plan_id uuid not null,
  revision integer not null check (revision > 0),
  current_phase integer check (current_phase between 1 and 10),
  completed integer[] not null,
  recorded_at timestamptz not null default clock_timestamp(),
  recorded_by uuid references auth.users(id) on delete set null,
  primary key (clinic_id,patient_id,plan_id,revision),
  foreign key (clinic_id,patient_id,plan_id)
    references public.treatment_plans(clinic_id,patient_id,id) on delete restrict,
  check ((current_phase is null) = (cardinality(completed) = 10)),
  check (current_phase is null or not (current_phase = any(completed)))
);
alter table public.ortho_progress enable row level security;
revoke all on public.ortho_progress from public,anon,authenticated;
grant select on public.ortho_progress to authenticated;
create policy ortho_clinical_read on public.ortho_progress for select to authenticated
  using (private.has_clinic_permission(clinic_id,'pacientes')
     and private.has_clinic_permission(clinic_id,'tratamientos'));

create function public.save_ortho_progress(
  p_clinic_id uuid,p_patient_id uuid,p_plan_id uuid,p_current integer,
  p_completed integer[],p_expected_revision integer
) returns setof public.ortho_progress
language plpgsql security definer set search_path='' as $$
declare
  last_revision integer;
begin
  if auth.uid() is null or not coalesce(private.has_clinic_permission(p_clinic_id,'pacientes')
    and private.has_clinic_permission(p_clinic_id,'tratamientos'), false) then
    raise exception 'Clinical access required' using errcode='42501';
  end if;
  if p_completed is null or cardinality(p_completed)>10
    or cardinality(p_completed) <> (select count(distinct n) from unnest(p_completed) n where n between 1 and 10)
    or (p_current is null) <> (cardinality(p_completed)=10)
    or p_current not between 1 and 10 or p_current=any(p_completed) then
    raise exception 'Invalid phases' using errcode='22023';
  end if;
  -- Serialize even the first save, when there is no progress row yet.
  perform 1 from public.treatment_plans
    where clinic_id=p_clinic_id and patient_id=p_patient_id and id=p_plan_id
      and lower(btrim(title))='ortodoncia' for update;
  if not found then raise exception 'Plan unavailable' using errcode='42501'; end if;
  select coalesce(max(revision),0) into last_revision from public.ortho_progress
    where clinic_id=p_clinic_id and patient_id=p_patient_id and plan_id=p_plan_id;
  if last_revision is distinct from p_expected_revision then
    raise exception 'Progress changed' using errcode='40001';
  end if;
  return query insert into public.ortho_progress
    (clinic_id,patient_id,plan_id,revision,current_phase,completed,recorded_by)
    values(p_clinic_id,p_patient_id,p_plan_id,last_revision+1,p_current,
      array(select n from unnest(p_completed) n order by n),auth.uid())
    returning *;
end;
$$;
revoke all on function public.save_ortho_progress(uuid,uuid,uuid,integer,integer[],integer) from public,anon;
grant execute on function public.save_ortho_progress(uuid,uuid,uuid,integer,integer[],integer) to authenticated;
notify pgrst,'reload schema';
commit;
