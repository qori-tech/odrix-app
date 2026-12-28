begin;

-- Contact data is separate from clinical intake. No demo records are inserted.
create table public.patients (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 3 and 120),
  document text not null default '' check (char_length(document) <= 80),
  birth date check (birth <= current_date),
  phone text not null default '' check (char_length(phone) <= 40),
  email text not null default '' check (char_length(email) <= 254),
  emergency text not null default '' check (char_length(emergency) <= 500),
  stage text not null default 'pendiente' check (stage in ('pendiente','tratamiento','concluido')),
  assigned_user_id uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  request_key text not null check (char_length(request_key) between 8 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp(),
  unique (clinic_id, id), unique (clinic_id, request_key)
);
create index patients_clinic_created_idx on public.patients(clinic_id, created_at desc, id);
create index patients_assigned_idx on public.patients(clinic_id, assigned_user_id);
create unique index patients_document_unique on public.patients(clinic_id, lower(regexp_replace(document, '\s', '', 'g'))) where document <> '';

create table public.patient_intakes (
  clinic_id uuid not null,
  patient_id uuid primary key,
  reason text not null default '' check (char_length(reason) <= 4000),
  foreign key (clinic_id, patient_id) references public.patients(clinic_id, id) on delete cascade
);
alter table public.patients enable row level security;
alter table public.patient_intakes enable row level security;
revoke all on public.patients, public.patient_intakes from public, anon, authenticated;
grant select on public.patients, public.patient_intakes to authenticated;
create policy patients_read on public.patients for select to authenticated
  using (private.has_clinic_permission(clinic_id, 'pacientes'));
create policy intakes_read on public.patient_intakes for select to authenticated
  using (private.has_clinic_permission(clinic_id, 'pacientes') and private.has_clinic_permission(clinic_id, 'tratamientos'));

-- All writes go through this validated, atomic RPC. The expected timestamp rejects
-- stale edits; the request key makes retrying a create safe after a lost response.
create function public.save_patient(
  p_clinic_id uuid, p_name text, p_document text, p_birth date,
  p_phone text, p_email text, p_emergency text, p_stage text,
  p_assigned_user_id uuid, p_request_key text,
  p_patient_id uuid default null, p_expected_updated_at timestamptz default null,
  p_reason text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare result_id uuid;
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id, 'pacientes') then
    raise exception 'Patient access denied' using errcode = '42501';
  end if;
  if p_reason is not null and not private.has_clinic_permission(p_clinic_id, 'tratamientos') then
    raise exception 'Clinical access denied' using errcode = '42501';
  end if;
  if p_assigned_user_id is not null and not exists (
    select 1 from public.clinic_memberships where clinic_id = p_clinic_id and user_id = p_assigned_user_id
  ) then raise exception 'Responsible user is not a clinic member' using errcode = '22023'; end if;
  if p_name is null or p_document is null or p_phone is null or p_email is null or p_emergency is null
    or p_stage is null or p_request_key is null then
    raise exception 'Missing patient fields' using errcode = '22023';
  end if;
  if p_email <> '' and p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Invalid email' using errcode = '22023';
  end if;
  if p_phone <> '' and (p_phone !~ '^[+0-9 ().-]+$' or char_length(regexp_replace(p_phone,'[^0-9]','','g')) not between 7 and 15) then
    raise exception 'Invalid phone' using errcode = '22023';
  end if;
  if p_patient_id is null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_clinic_id::text || ':' || p_request_key, 0));
    select id into result_id from public.patients where clinic_id = p_clinic_id and request_key = p_request_key;
    if result_id is not null then return result_id; end if;
    insert into public.patients(clinic_id,name,document,birth,phone,email,emergency,stage,assigned_user_id,created_by,request_key)
      values(p_clinic_id,btrim(p_name),btrim(p_document),p_birth,btrim(p_phone),lower(btrim(p_email)),btrim(p_emergency),p_stage,p_assigned_user_id,auth.uid(),p_request_key)
      returning id into result_id;
  else
    update public.patients set name=btrim(p_name),document=btrim(p_document),birth=p_birth,phone=btrim(p_phone),
      email=lower(btrim(p_email)),emergency=btrim(p_emergency),stage=p_stage,assigned_user_id=p_assigned_user_id,updated_at=clock_timestamp()
      where id=p_patient_id and clinic_id=p_clinic_id and updated_at=p_expected_updated_at returning id into result_id;
    if result_id is null then raise exception 'Patient changed or unavailable; reload' using errcode = '40001'; end if;
  end if;
  if p_reason is not null then
    insert into public.patient_intakes(clinic_id,patient_id,reason) values(p_clinic_id,result_id,btrim(p_reason))
      on conflict(patient_id) do update set reason=excluded.reason;
  end if;
  return result_id;
end;
$$;
revoke all on function public.save_patient(uuid,text,text,date,text,text,text,text,uuid,text,uuid,timestamptz,text) from public, anon;
grant execute on function public.save_patient(uuid,text,text,date,text,text,text,text,uuid,text,uuid,timestamptz,text) to authenticated;
commit;
