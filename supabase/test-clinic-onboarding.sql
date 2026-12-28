-- Run after migration 027. No emails are sent; temporary Auth fixtures roll back.
do $qa_onboarding$
declare
  qa_owner uuid:=gen_random_uuid();qa_other uuid:=gen_random_uuid();
  qa_clinic uuid;qa_retry uuid;qa_other_clinic uuid;qa_checks integer:=0;qa_account jsonb;
begin
  begin
    insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
      values(qa_owner,qa_owner::text||'@onboarding.invalid',now(),'{}','{}'),
            (qa_other,qa_other::text||'@onboarding.invalid',now(),'{}','{}');
    perform set_config('request.jwt.claim.sub','',true);
    perform set_config('request.jwt.claims','{"role":"anon"}',true);
    execute 'set local role anon';
    begin
      perform public.complete_clinic_onboarding('QA Owner','','both','QA Clinic','BO','BOB','America/La_Paz');
      raise exception 'FAIL anonymous onboarding';
    exception when insufficient_privilege then qa_checks:=qa_checks+1;end;
    execute 'reset role';
    perform set_config('request.jwt.claim.sub',qa_owner::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',qa_owner,'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    begin
      perform public.complete_clinic_onboarding('QA Owner','','both','QA Clinic','ZZ','BOB','America/La_Paz');
      raise exception 'FAIL unsupported country';
    exception when invalid_parameter_value then qa_checks:=qa_checks+1;end;
    begin
      perform public.complete_clinic_onboarding('QA Owner','','both','QA Clinic','BO','FAKE','America/La_Paz');
      raise exception 'FAIL unsupported currency';
    exception when invalid_parameter_value then qa_checks:=qa_checks+1;end;
    begin
      perform public.complete_clinic_onboarding('QA Owner','123','both','QA Clinic','BO','BOB','America/La_Paz');
      raise exception 'FAIL invalid phone';
    exception when invalid_parameter_value then qa_checks:=qa_checks+1;end;
    begin
      perform public.complete_clinic_onboarding('QA Owner','','both','QA Clinic','BO','BOB','not/a/timezone');
      raise exception 'FAIL invalid timezone';
    exception when invalid_parameter_value then qa_checks:=qa_checks+1;end;
    qa_clinic:=public.complete_clinic_onboarding(' QA   Owner ','+591 70000000','both','QA Clinic','BO','BOB','America/La_Paz');
    if not exists(select 1 from public.clinics where id=qa_clinic and owner_id=qa_owner and country_code='BO' and default_currency='BOB' and timezone='America/La_Paz' and onboarding_completed_at is not null) then raise exception 'FAIL clinic persistence';end if;
    qa_checks:=qa_checks+1;
    qa_account:=public.get_my_account();
    if (select config_revision from public.clinics where id=qa_clinic)<>2
      or (select count(*) from public.clinic_settings_versions where clinic_id=qa_clinic)<>2
      or not exists(select 1 from public.clinic_settings_versions where clinic_id=qa_clinic and revision=2 and snapshot->>'country_code'='BO' and snapshot->>'phone'='+591 70000000')
    then raise exception 'FAIL onboarding configuration audit';end if;
    qa_checks:=qa_checks+1;
    if qa_account->>'full_name'<>'QA Owner' or qa_account->>'phone'<>'+591 70000000' then raise exception 'FAIL profile persistence';end if;
    qa_checks:=qa_checks+1;
    if not exists(select 1 from public.clinic_team where clinic_id=qa_clinic and user_id=qa_owner and name='QA Owner' and can_attend) then raise exception 'FAIL team persistence';end if;
    qa_checks:=qa_checks+1;
    qa_retry:=public.complete_clinic_onboarding('Different name','','administrator','Different clinic','US','USD','America/New_York');
    if qa_retry<>qa_clinic or (select count(*) from public.clinics where owner_id=qa_owner)<>1 or (public.get_my_account()->>'full_name')<>'QA Owner' then raise exception 'FAIL retry changed initial identity';end if;
    qa_checks:=qa_checks+1;
    execute 'reset role';
    perform set_config('request.jwt.claim.sub',qa_other::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',qa_other,'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    qa_other_clinic:=public.complete_clinic_onboarding('QA Other','','administrator','QA Other Clinic','VE','VES','America/Caracas');
    if qa_other_clinic=qa_clinic or exists(select 1 from public.clinics where id=qa_clinic) then raise exception 'FAIL clinic isolation';end if;
    if not exists(select 1 from public.clinic_team where clinic_id=qa_other_clinic and user_id=qa_other and not can_attend) then raise exception 'FAIL descriptive position';end if;
    qa_checks:=qa_checks+1;
    execute 'reset role';
    raise exception 'qa_onboarding_rollback' using errcode='Z0027';
  exception when sqlstate 'Z0027' then null;
  end;
  raise notice 'Onboarding checks passed: %. Temporary users and clinics rolled back.',qa_checks;
end;
$qa_onboarding$;
