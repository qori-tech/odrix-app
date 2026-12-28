begin;
create table public.patient_histories (
  patient_id uuid primary key,
  clinic_id uuid not null,
  allergies text not null default '' check (char_length(allergies) <= 4000),
  conditions text not null default '' check (char_length(conditions) <= 4000),
  medication text not null default '' check (char_length(medication) <= 4000),
  surgery text not null default '' check (char_length(surgery) <= 4000),
  dental text not null default '' check (char_length(dental) <= 4000),
  other text not null default '' check (char_length(other) <= 4000),
  reviewed boolean not null default false,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default clock_timestamp(),
  updated_by uuid references auth.users(id) on delete set null,
  foreign key (clinic_id,patient_id) references public.patients(clinic_id,id) on delete restrict,
  check ((reviewed and reviewed_at is not null) or (not reviewed and reviewed_at is null and reviewed_by is null))
);
create index patient_histories_clinic_idx on public.patient_histories(clinic_id);
alter table public.patient_histories enable row level security;
revoke all on public.patient_histories from public, anon, authenticated;
grant select on public.patient_histories to authenticated;
create policy histories_read_clinical on public.patient_histories for select to authenticated
  using (private.has_clinic_permission(clinic_id,'pacientes') and private.has_clinic_permission(clinic_id,'tratamientos'));

-- Explicitly distinguish "no history yet" from revoked/missing access. A plain
-- RLS-filtered SELECT can return zero rows in both cases, unsafe for an allergy UI.
create function public.get_patient_history(p_clinic_id uuid,p_patient_id uuid)
returns setof public.patient_histories language plpgsql stable security invoker set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes')
    or not private.has_clinic_permission(p_clinic_id,'tratamientos') then
    raise exception 'Clinical history access denied' using errcode='42501';
  end if;
  if not exists(select 1 from public.patients where id=p_patient_id and clinic_id=p_clinic_id) then
    raise exception 'Patient unavailable' using errcode='42501';
  end if;
  return query select * from public.patient_histories where patient_id=p_patient_id and clinic_id=p_clinic_id;
end;
$$;
revoke all on function public.get_patient_history(uuid,uuid) from public, anon;
grant execute on function public.get_patient_history(uuid,uuid) to authenticated;

create function public.save_patient_history(
  p_clinic_id uuid, p_patient_id uuid,
  p_allergies text, p_conditions text, p_medication text, p_surgery text,
  p_dental text, p_other text, p_reviewed boolean,
  p_expected_updated_at timestamptz default null
) returns setof public.patient_histories
language plpgsql security definer set search_path = '' as $$
declare saved public.patient_histories;
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes')
    or not private.has_clinic_permission(p_clinic_id,'tratamientos') then
    raise exception 'Clinical history access denied' using errcode='42501';
  end if;
  if not exists(select 1 from public.patients where id=p_patient_id and clinic_id=p_clinic_id) then
    raise exception 'Patient unavailable' using errcode='42501';
  end if;
  if p_reviewed is null or p_allergies is null or p_conditions is null or p_medication is null
    or p_surgery is null or p_dental is null or p_other is null then
    raise exception 'Missing history fields' using errcode='22023';
  end if;
  -- An edit must target an existing revision; never silently recreate a missing row.
  if p_expected_updated_at is not null and not exists(
    select 1 from public.patient_histories where patient_id=p_patient_id and clinic_id=p_clinic_id
  ) then raise exception 'History unavailable; reload' using errcode='40001'; end if;
  insert into public.patient_histories as existing
    (clinic_id,patient_id,allergies,conditions,medication,surgery,dental,other,reviewed,reviewed_at,reviewed_by,updated_by)
  values(p_clinic_id,p_patient_id,btrim(p_allergies),btrim(p_conditions),btrim(p_medication),btrim(p_surgery),
    btrim(p_dental),btrim(p_other),p_reviewed,
    case when p_reviewed then clock_timestamp() end,
    case when p_reviewed then auth.uid() end,auth.uid())
  on conflict(patient_id) do update set allergies=excluded.allergies,conditions=excluded.conditions,
    medication=excluded.medication,surgery=excluded.surgery,dental=excluded.dental,other=excluded.other,
    reviewed=excluded.reviewed,reviewed_at=excluded.reviewed_at,reviewed_by=excluded.reviewed_by,
    updated_at=clock_timestamp(),updated_by=auth.uid()
  where existing.clinic_id=p_clinic_id and existing.updated_at=p_expected_updated_at
  returning * into saved;
  if not found then raise exception 'History changed; reload' using errcode='40001'; end if;
  return next saved;
end;
$$;
revoke all on function public.save_patient_history(uuid,uuid,text,text,text,text,text,text,boolean,timestamptz) from public, anon;
grant execute on function public.save_patient_history(uuid,uuid,text,text,text,text,text,text,boolean,timestamptz) to authenticated;
commit;
