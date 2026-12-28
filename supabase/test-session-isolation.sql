-- Run the whole statement as postgres after migration 006.
-- Uses two existing accounts, creates no Auth users and reverts all test rows.
do $session_test$
declare
  users uuid[];c uuid:=gen_random_uuid();p uuid:=gen_random_uuid();p2 uuid:=gen_random_uuid();
  r uuid:=gen_random_uuid();reception uuid:=gen_random_uuid();plan uuid;
  administrator name:=current_user;saved record;repeated record;checks integer:=0;
begin
  if to_regclass('public.clinical_sessions') is null then raise exception 'Primero aplica la migración 006 de sesiones.';end if;
  select array_agg(id) into users from(select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) selected;
  if coalesce(cardinality(users),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.';end if;
  begin
    insert into public.clinics(id,owner_id,name) values(c,users[1],'QA sesiones');
    insert into public.clinic_roles(id,clinic_id,name,permissions) values(r,c,'QA clínico',array['pacientes','tratamientos']),(reception,c,'QA recepción',array['pacientes']);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[1],r);
    insert into public.patients(id,clinic_id,name,request_key,created_by) values(p,c,'Paciente QA A','qa-session-patient-a',users[1]),(p2,c,'Paciente QA B','qa-session-patient-b',users[1]);
    perform set_config('request.jwt.claim.sub',users[1]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    select id into plan from public.save_treatment_plan(c,p,'Plan QA','Diagnóstico QA','','',current_date,6,'En curso','Profesional QA','qa-session-plan');
    select * into saved from public.add_clinical_session(c,p,plan,current_date,'Control de evolución','Procedimiento QA','','Notas QA','','qa-session-001');
    if saved.recorded_by is distinct from users[1] or saved.plan_id is distinct from plan or saved.patient_id is distinct from p then raise exception 'FAIL: session author or parent relation';end if;
    checks:=checks+1;
    select * into repeated from public.add_clinical_session(c,p,plan,current_date,'Control de evolución','Procedimiento QA','','Notas QA','','qa-session-001');
    if repeated.id is distinct from saved.id then raise exception 'FAIL: retry duplicated session';end if;
    checks:=checks+1;
    perform public.add_clinical_session(c,p,null,current_date,'Otra atención','General QA','','Notas QA','','qa-session-002');
    if(select count(*) from public.get_clinical_sessions(c))<>2 or not exists(select 1 from public.get_clinical_sessions(c) where plan_id is null) then raise exception 'FAIL: general session or append history';end if;
    checks:=checks+1;
    begin
      perform public.add_clinical_session(c,p2,plan,current_date,'Otra atención','Prohibido','','Prohibido','','qa-wrong-plan');
      raise exception 'FAIL: session linked to another patient plan';
    exception when foreign_key_violation then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub',users[2]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[2],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    begin
      perform public.get_clinical_sessions(c);raise exception 'FAIL: outsider read sessions';
    exception when insufficient_privilege then checks:=checks+1;end;
    begin
      perform public.add_clinical_session(c,p,null,current_date,'Otra atención','Prohibido','','Prohibido','','qa-outsider');
      raise exception 'FAIL: outsider wrote session';
    exception when insufficient_privilege then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[2],reception);
    execute 'set local role authenticated';
    begin
      perform public.get_clinical_sessions(c);raise exception 'FAIL: reception read sessions';
    exception when insufficient_privilege then checks:=checks+1;end;
    begin
      perform public.add_clinical_session(c,p,null,current_date,'Otra atención','Prohibido','','Prohibido','','qa-reception');
      raise exception 'FAIL: reception wrote session';
    exception when insufficient_privilege then checks:=checks+1;end;
    begin
      update public.clinical_sessions set notes='Prohibido' where id=saved.id;
      raise exception 'FAIL: direct session update allowed';
    exception when insufficient_privilege then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{"role":"anon"}',true);
    execute 'set local role anon';
    begin
      perform public.get_clinical_sessions(c);raise exception 'FAIL: anonymous read allowed';
    exception when insufficient_privilege then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    if checks<>10 then raise exception 'FAIL: incomplete session tests (% of 10)',checks;end if;
    raise exception using errcode='NQ006',message='Revert successful session test';
  exception when sqlstate 'NQ006' then null;
  end;
  if exists(select 1 from public.clinics where id=c) then raise exception 'FAIL: session fixtures remain';end if;
  raise notice 'Session RLS tests passed: % checks. Fixture writes rolled back.',checks;
end;
$session_test$;
