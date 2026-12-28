begin;
-- Do not guess boundaries in legacy full names; they remain null until reviewed.
alter table public.patients add column first_name text check(first_name is null or char_length(btrim(first_name)) between 1 and 120),add column last_name text check(last_name is null or char_length(btrim(last_name)) between 1 and 120);

create function public.save_patient_identity(
  p_clinic_id uuid, p_name text, p_document text, p_birth date,
  p_phone text, p_email text, p_emergency text, p_stage text,
  p_assigned_user_id uuid, p_request_key text,
  p_patient_id uuid default null, p_expected_updated_at timestamptz default null,
  p_reason text default null, p_first_name text default null, p_last_name text default null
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
  if p_first_name is null or p_last_name is null or btrim(p_first_name)='' or btrim(p_last_name)=''
    or btrim(regexp_replace(p_first_name||' '||p_last_name,'\s+',' ','g'))<>btrim(p_name)
    or btrim(p_phone)='' then raise exception 'Missing patient identity or phone' using errcode='22023';end if;
  if p_patient_id is null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_clinic_id::text || ':' || p_request_key, 0));
    select id into result_id from public.patients where clinic_id = p_clinic_id and request_key = p_request_key;
    if result_id is not null then return result_id; end if;
    insert into public.patients(clinic_id,name,first_name,last_name,document,birth,phone,email,emergency,stage,assigned_user_id,created_by,request_key)
      values(p_clinic_id,btrim(p_name),btrim(p_first_name),btrim(p_last_name),btrim(p_document),p_birth,btrim(p_phone),lower(btrim(p_email)),btrim(p_emergency),p_stage,p_assigned_user_id,auth.uid(),p_request_key)
      returning id into result_id;
  else
    update public.patients set name=btrim(p_name),first_name=btrim(p_first_name),last_name=btrim(p_last_name),document=btrim(p_document),birth=p_birth,phone=btrim(p_phone),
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
revoke all on function public.save_patient_identity(uuid,text,text,date,text,text,text,text,uuid,text,uuid,timestamptz,text,text,text) from public, anon;
grant execute on function public.save_patient_identity(uuid,text,text,date,text,text,text,text,uuid,text,uuid,timestamptz,text,text,text) to authenticated;
commit;
