-- Whole block as postgres after migration 004. Two existing Auth accounts required.
-- No new Auth users; all fixture rows revert within this single statement.
do $dental_test$
declare
  users uuid[]; c uuid := gen_random_uuid(); p uuid := gen_random_uuid();
  r uuid := gen_random_uuid(); reception uuid := gen_random_uuid();
  administrator name := current_user; original record; repeated record; checks integer := 0;
begin
  if to_regclass('public.patient_dental_findings') is null then raise exception 'Primero aplica la migración 004 del odontograma.'; end if;
  select array_agg(id) into users from (select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) selected;
  if coalesce(cardinality(users),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.'; end if;
  begin
    insert into public.clinics(id,owner_id,name) values(c,users[1],'QA odontograma');
    insert into public.clinic_roles(id,clinic_id,name,permissions) values(r,c,'QA clínico',array['pacientes','tratamientos']),(reception,c,'QA recepción',array['pacientes']);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[1],r);
    insert into public.patients(id,clinic_id,name,request_key,created_by) values(p,c,'Paciente QA dental','qa-dental-patient',users[1]);
    perform set_config('request.jwt.claim.sub',users[1]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    select * into original from public.add_patient_dental_finding(c,p,11::smallint,array['Pieza completa'],'Bracket','Pendiente','Inicial',current_date,'qa-dental-001');
    if original.recorded_by is distinct from users[1] then raise exception 'FAIL: incorrect server author'; end if;
    checks := checks+1;
    select * into repeated from public.add_patient_dental_finding(c,p,11::smallint,array['Pieza completa'],'Bracket','Pendiente','Inicial',current_date,'qa-dental-001');
    if repeated.id is distinct from original.id then raise exception 'FAIL: retry duplicated finding'; end if;
    checks := checks+1;
    perform public.add_patient_dental_finding(c,p,11::smallint,array['Pieza completa'],'Bracket','Realizado','Seguimiento',current_date,'qa-dental-002');
    if (select count(*) from public.get_patient_dental_findings(c,p))<>2
      or not exists(select 1 from public.get_patient_dental_findings(c,p) where id=original.id and status='Pendiente') then
      raise exception 'FAIL: new finding overwrote history'; end if;
    checks := checks+1;
    begin
      perform public.add_patient_dental_finding(c,p,19::smallint,array['Pieza completa'],'Bracket','Pendiente','',current_date,'qa-invalid-tooth');
      raise exception 'FAIL: invalid tooth accepted';
    exception when check_violation then checks := checks+1; end;
    begin
      perform public.add_patient_dental_finding(c,p,41::smallint,array['Palatina'],'Bracket','Pendiente','',current_date,'qa-invalid-surface');
      raise exception 'FAIL: invalid surface accepted';
    exception when invalid_parameter_value then checks := checks+1; end;
    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub',users[2]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[2],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    begin
      perform public.get_patient_dental_findings(c,p);
      raise exception 'FAIL: outside user read dental data';
    exception when insufficient_privilege then checks := checks+1; end;
    execute format('set local role %I',administrator);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[2],reception);
    execute 'set local role authenticated';
    begin
      perform public.get_patient_dental_findings(c,p);
      raise exception 'FAIL: reception read dental data';
    exception when insufficient_privilege then checks := checks+1; end;
    begin
      perform public.add_patient_dental_finding(c,p,11::smallint,array['Pieza completa'],'Bracket','Pendiente','',current_date,'qa-forbidden');
      raise exception 'FAIL: reception wrote dental data';
    exception when insufficient_privilege then checks := checks+1; end;
    begin
      update public.patient_dental_findings set notes='Prohibido' where id=original.id;
      raise exception 'FAIL: direct update allowed';
    exception when insufficient_privilege then checks := checks+1; end;
    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub','',true);
    perform set_config('request.jwt.claims','{"role":"anon"}',true);
    execute 'set local role anon';
    begin
      perform public.get_patient_dental_findings(c,p);
      raise exception 'FAIL: anonymous read allowed';
    exception when insufficient_privilege then checks := checks+1; end;
    execute format('set local role %I',administrator);
    if checks<>10 then raise exception 'FAIL: incomplete dental tests (% of 10)',checks; end if;
    raise exception using errcode='NQ004',message='Revert successful dental test';
  exception when sqlstate 'NQ004' then null;
  end;
  if exists(select 1 from public.clinics where id=c) then raise exception 'FAIL: dental fixtures remain'; end if;
  raise notice 'Dental RLS tests passed: % checks. Fixture writes rolled back.',checks;
end;
$dental_test$;
