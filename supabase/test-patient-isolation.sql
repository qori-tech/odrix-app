-- Run the ENTIRE statement in Supabase SQL Editor as postgres.
-- Requires two existing non-anonymous Auth users; creates no Auth users.
-- No temporary tables. All fixture writes are rolled back within this statement.
-- Tests database roles/claims, not login/JWT issuance.
do $nego_test$
declare
  users uuid[];
  ca uuid := gen_random_uuid(); cb uuid := gen_random_uuid();
  ra uuid := gen_random_uuid(); rb uuid := gen_random_uuid(); rr uuid := gen_random_uuid();
  pa uuid; pb uuid := gen_random_uuid(); repeated uuid; revision timestamptz;
  administrator name := current_user;
  checks integer := 0;
begin
  if to_regclass('public.patients') is null or to_regclass('public.patient_intakes') is null then
    raise exception 'Primero aplica la migración 202611220002_patients.sql.';
  end if;
  select array_agg(id) into users from (
    select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2
  ) selected;
  if coalesce(cardinality(users),0) < 2 then
    raise exception 'Necesitas dos cuentas registradas en Authentication > Users. No compartas sus contraseñas.';
  end if;

  -- Every fixture and every simulated role/claim is in this subtransaction.
  begin
    insert into public.clinics(id,owner_id,name) values
      (ca,users[1],'QA aislamiento A'), (cb,users[2],'QA aislamiento B');
    insert into public.clinic_roles(id,clinic_id,name,permissions) values
      (ra,ca,'QA propietario',array['pacientes','tratamientos']),
      (rb,cb,'QA propietario',array['pacientes','tratamientos']),
      (rr,ca,'QA recepción',array['pacientes']);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values
      (ca,users[1],ra), (cb,users[2],rb);
    insert into public.patients(id,clinic_id,name,request_key,created_by)
      values(pb,cb,'Paciente QA B','qa-isolation-b',users[2]);
    insert into public.patient_intakes(clinic_id,patient_id,reason) values(cb,pb,'Motivo QA B');

    perform set_config('request.jwt.claim.sub',users[1]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    if exists(select 1 from public.clinics where id=cb)
      or exists(select 1 from public.patients where clinic_id=cb)
      or exists(select 1 from public.patient_intakes where clinic_id=cb) then
      raise exception 'FAIL: A can read clinic B';
    end if;
    checks := checks + 1;

    pa := public.save_patient(ca,'Paciente QA A','QA-DOC',null,'','','','pendiente',null,'qa-create-a',p_reason=>'Motivo reservado QA');
    repeated := public.save_patient(ca,'Paciente QA A','QA-DOC',null,'','','','pendiente',null,'qa-create-a',p_reason=>'Motivo reservado QA');
    if pa is null or pa is distinct from repeated or (select count(*) from public.patients where id=pa) <> 1 then
      raise exception 'FAIL: create retry duplicated or hid a patient';
    end if;
    checks := checks + 1;
    begin
      perform public.save_patient(cb,'Paciente prohibido','',null,'','','','pendiente',null,'qa-forbidden');
      raise exception 'FAIL: A wrote to clinic B';
    exception when insufficient_privilege then checks := checks + 1; end;
    begin
      update public.patients set stage='concluido' where id=pa;
      raise exception 'FAIL: direct table update allowed';
    exception when insufficient_privilege then checks := checks + 1; end;
    begin
      perform public.save_patient(ca,'Otro paciente QA','QA-DOC',null,'','','','pendiente',null,'qa-duplicate-document');
      raise exception 'FAIL: duplicate document allowed';
    exception when unique_violation then checks := checks + 1; end;
    begin
      perform public.save_patient(ca,'Paciente QA A','QA-DOC',null,'','','','concluido',null,'qa-create-a',pa,'2000-01-01'::timestamptz);
      raise exception 'FAIL: stale revision accepted';
    exception when serialization_failure then checks := checks + 1; end;

    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub',users[2]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[2],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    if exists(select 1 from public.patients where id=pa)
      or not exists(select 1 from public.patients where id=pb) then
      raise exception 'FAIL: B sees the wrong clinic';
    end if;
    checks := checks + 1;
    begin
      insert into public.clinic_memberships(clinic_id,user_id,role_id) values(cb,users[1],ra);
      raise exception 'FAIL: cross-clinic role accepted';
    exception when foreign_key_violation then checks := checks + 1; end;

    execute format('set local role %I',administrator);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(ca,users[2],rr);
    execute 'set local role authenticated';
    select updated_at into revision from public.patients where id=pa;
    if revision is null or exists(select 1 from public.patient_intakes where patient_id=pa) then
      raise exception 'FAIL: reception contact/clinical separation';
    end if;
    checks := checks + 1;
    begin
      perform public.save_patient(ca,'Paciente QA A','QA-DOC',null,'','','','pendiente',null,'qa-create-a',pa,revision,'Intento clínico');
      raise exception 'FAIL: reception wrote clinical intake';
    exception when insufficient_privilege then checks := checks + 1; end;
    begin
      update public.clinic_memberships set role_id=ra where clinic_id=ca and user_id=users[2];
      if found then raise exception 'FAIL: reception changed its own role'; end if;
    exception when insufficient_privilege then null; end;
    checks := checks + 1;
    perform public.save_patient(ca,'Paciente QA A','QA-DOC',null,'','','','tratamiento',null,'qa-create-a',pa,revision);

    execute format('set local role %I',administrator);
    if (select reason from public.patient_intakes where patient_id=pa) is distinct from 'Motivo reservado QA' then
      raise exception 'FAIL: contact edit modified clinical intake';
    end if;
    checks := checks + 1;
    perform set_config('request.jwt.claim.sub','',true);
    perform set_config('request.jwt.claims','{"role":"anon"}',true);
    execute 'set local role anon';
    begin
      perform 1 from public.patients limit 0;
      raise exception 'FAIL: anonymous patient read allowed';
    exception when insufficient_privilege then checks := checks + 1; end;
    begin
      perform public.save_patient(null,'Prohibido','',null,'','','','pendiente',null,'qa-anonymous');
      raise exception 'FAIL: anonymous RPC allowed';
    exception when insufficient_privilege then checks := checks + 1; end;
    execute format('set local role %I',administrator);

    if checks <> 14 then raise exception 'FAIL: incomplete test run (% of 14)',checks; end if;
    -- Only this dedicated success signal is caught. All writes and SET LOCAL
    -- changes are reverted before entering its handler. Other errors propagate.
    raise exception using errcode='NQ001',message='Revert successful test fixtures';
  exception when sqlstate 'NQ001' then
    null; -- The handler is entered after the subtransaction has been reverted.
  end;
  if exists(select 1 from public.clinics where id in (ca,cb)) then
    raise exception 'FAIL: fixture cleanup incomplete';
  end if;
  raise notice 'Patient RLS tests passed: % checks. All fixture writes were rolled back.',checks;
end;
$nego_test$;

