begin;

alter table public.clinics
  add column country_code text check(country_code is null or country_code in('AR','BO','BR','CL','CO','CR','CU','EC','SV','ES','US','GT','HN','MX','NI','PA','PY','PE','PR','DO','UY','VE')),
  add column default_currency text not null default 'USD' check(default_currency in('USD','VES','BOB','EUR')),
  add column owner_position text check(owner_position is null or owner_position in('dentist','administrator','both')),
  add column onboarding_completed_at timestamptz;

-- One transaction: never leave a clinic without its owner's initial profile.
-- Position is descriptive. It cannot grant roles, change another user or pick an owner.
create function public.complete_clinic_onboarding(
  p_full_name text,p_phone text,p_position text,p_clinic_name text,p_country text,p_currency text,p_timezone text
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_user uuid:=auth.uid();v_clinic uuid;v_name text;v_phone text;v_email text;
begin
  if v_user is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then
    raise exception 'Registered account required' using errcode='42501';
  end if;
  select email into v_email from auth.users where id=v_user;
  if not found then raise exception 'Account unavailable' using errcode='42501';end if;
  v_name:=btrim(regexp_replace(p_full_name,'\s+',' ','g'));v_phone:=btrim(p_phone);
  if v_name is null or char_length(v_name) not between 3 and 120 or v_phone is null or char_length(v_phone)>40
    or p_position is null or p_position not in('dentist','administrator','both')
    or p_clinic_name is null or char_length(btrim(p_clinic_name)) not between 3 and 120
    or p_country is null or p_country not in('AR','BO','BR','CL','CO','CR','CU','EC','SV','ES','US','GT','HN','MX','NI','PA','PY','PE','PR','DO','UY','VE')
    or p_currency is null or p_currency not in('USD','VES','BOB','EUR')
    or p_timezone is null or not exists(select 1 from pg_catalog.pg_timezone_names where name=p_timezone)
  then raise exception 'Invalid onboarding data' using errcode='22023';end if;
  if v_phone<>'' and (v_phone !~ '^[+0-9 ().-]+$' or char_length(regexp_replace(v_phone,'[^0-9]','','g')) not between 7 and 15)
  then raise exception 'Invalid contact phone' using errcode='22023';end if;

  -- Match create_clinic's lock. A retry returns the clinic without overwriting later edits.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text,0));
  select id into v_clinic from public.clinics where owner_id=v_user order by created_at,id limit 1;
  if v_clinic is not null then return v_clinic;end if;
  v_clinic:=public.create_clinic(btrim(p_clinic_name),p_timezone);
  update public.profiles set full_name=v_name,phone=v_phone,account_revision=account_revision+1,account_updated_at=clock_timestamp() where id=v_user;
  update public.clinics set phone=v_phone,country_code=p_country,default_currency=p_currency,
    owner_position=p_position,onboarding_completed_at=clock_timestamp(),
    config_revision=config_revision+1,config_updated_at=clock_timestamp(),config_updated_by=v_user
    where id=v_clinic and owner_id=v_user;
  insert into public.clinic_team(clinic_id,user_id,name,specialty,email,phone,can_attend,updated_by)
  values(v_clinic,v_user,v_name,case p_position when 'dentist' then 'Odontólogo' when 'administrator' then 'Administrador' else 'Odontólogo y administrador' end,
    coalesce(v_email,''),v_phone,p_position in('dentist','both'),v_user);
  return v_clinic;
end;
$$;
revoke all on function public.complete_clinic_onboarding(text,text,text,text,text,text,text) from public,anon;
grant execute on function public.complete_clinic_onboarding(text,text,text,text,text,text,text) to authenticated;
commit;
