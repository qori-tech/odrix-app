-- Run after migration 029. Temporary accounts and patients roll back; no emails sent.
do $qa_identity$
declare
  qa_owner uuid:=gen_random_uuid();qa_other uuid:=gen_random_uuid();qa_clinic uuid;
  qa_patient uuid;qa_retry uuid;qa_updated timestamptz;qa_checks integer:=0;
begin
  begin
    insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data)
      values(qa_owner,qa_owner::text||'@identity.invalid','{}','{}'),(qa_other,qa_other::text||'@identity.invalid','{}','{}');
    perform set_config('request.jwt.claim.sub',qa_owner::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',qa_owner,'role','authenticated')::text,true);
    execute 'set local role authenticated';
    qa_clinic:=public.create_clinic('QA Identity Clinic','America/La_Paz');
    qa_patient:=public.save_patient_identity(qa_clinic,'María José de la Cruz','',null,'76653234','','','pendiente',null,'identity-qa-create',p_first_name=>'María José',p_last_name=>'de la Cruz');
    if not exists(select 1 from public.patients where id=qa_patient and first_name='María José' and last_name='de la Cruz' and document='' and email='') then raise exception 'FAIL identity or optional fields';end if;
    qa_checks:=qa_checks+1;
    qa_retry:=public.save_patient_identity(qa_clinic,'María José de la Cruz','',null,'76653234','','','pendiente',null,'identity-qa-create',p_first_name=>'María José',p_last_name=>'de la Cruz');
    if qa_retry<>qa_patient or (select count(*) from public.patients where clinic_id=qa_clinic)<>1 then raise exception 'FAIL retry duplicated patient';end if;
    qa_checks:=qa_checks+1;
    begin
      perform public.save_patient_identity(qa_clinic,'Ana Pérez','',null,'','','','pendiente',null,'identity-qa-no-phone',p_first_name=>'Ana',p_last_name=>'Pérez');
      raise exception 'FAIL missing phone accepted';
    exception when invalid_parameter_value then qa_checks:=qa_checks+1;end;
    begin
      perform public.save_patient_identity(qa_clinic,'Ana Pérez','',null,'76653234','','','pendiente',null,'identity-qa-no-surname',p_first_name=>'Ana',p_last_name=>'');
      raise exception 'FAIL missing surname accepted';
    exception when invalid_parameter_value then qa_checks:=qa_checks+1;end;
    select updated_at into qa_updated from public.patients where id=qa_patient;
    perform public.save_patient_identity(qa_clinic,'Ana María Pérez Ruiz','',null,'76653235','','','tratamiento',null,'identity-qa-create',qa_patient,qa_updated,null,'Ana María','Pérez Ruiz');
    if not exists(select 1 from public.patients where id=qa_patient and name='Ana María Pérez Ruiz' and first_name='Ana María' and last_name='Pérez Ruiz') then raise exception 'FAIL edit not saved';end if;
    qa_checks:=qa_checks+1;
    begin
      perform public.save_patient_identity(qa_clinic,'Ana María Pérez Ruiz','',null,'76653235','','','pendiente',null,'identity-qa-create',qa_patient,qa_updated,null,'Ana María','Pérez Ruiz');
      raise exception 'FAIL stale edit accepted';
    exception when serialization_failure then qa_checks:=qa_checks+1;end;
    execute 'reset role';
    perform set_config('request.jwt.claim.sub',qa_other::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',qa_other,'role','authenticated')::text,true);
    execute 'set local role authenticated';
    begin
      perform public.save_patient_identity(qa_clinic,'Other User','',null,'76653234','','','pendiente',null,'identity-qa-cross-clinic',p_first_name=>'Other',p_last_name=>'User');
      raise exception 'FAIL cross clinic write accepted';
    exception when insufficient_privilege then qa_checks:=qa_checks+1;end;
    execute 'reset role';
    raise exception 'qa_identity_rollback' using errcode='Z0029';
  exception when sqlstate 'Z0029' then null;end;
  raise notice 'Patient identity checks passed: %. Temporary data rolled back.',qa_checks;
end;
$qa_identity$;
