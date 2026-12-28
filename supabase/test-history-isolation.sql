-- Execute the whole DO block as postgres after migration 003.
-- Requires two existing Auth accounts. No users are created.
-- All fixtures are reverted inside this one statement, including on test failure.
do $history_test$
declare
  users uuid[]; c uuid := gen_random_uuid(); p uuid := gen_random_uuid();
  r uuid := gen_random_uuid(); reception uuid := gen_random_uuid();
  administrator name := current_user; h record; checks integer := 0;
begin
  if to_regclass('public.patient_histories') is null then
    raise exception 'Primero ejecuta la migración 202611250003_patient_histories.sql.';
  end if;
  select array_agg(id) into users from (
    select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2
  ) selected;
  if coalesce(cardinality(users),0) < 2 then raise exception 'Se requieren dos cuentas registradas en Auth.'; end if;
  begin
    insert into public.clinics(id,owner_id,name) values(c,users[1],'QA antecedentes');
    insert into public.clinic_roles(id,clinic_id,name,permissions) values
      (r,c,'QA clínico',array['pacientes','tratamientos']), (reception,c,'QA recepción',array['pacientes']);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[1],r);
    insert into public.patients(id,clinic_id,name,request_key,created_by) values(p,c,'Paciente QA antecedentes','qa-history-patient',users[1]);
    perform set_config('request.jwt.claim.sub',users[1]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    select * into h from public.save_patient_history(c,p,'Alergia QA','','','','','',true);
    if h.patient_id is distinct from p or h.reviewed_by is distinct from users[1] or h.reviewed_at is null
      or h.updated_by is distinct from users[1] then raise exception 'FAIL: saved identity/review metadata'; end if;
    checks := checks + 1;
    if not exists(select 1 from public.get_patient_history(c,p) where allergies='Alergia QA') then
      raise exception 'FAIL: clinical history cannot be read'; end if;
    checks := checks + 1;
    begin
      perform public.save_patient_history(c,p,'Cambio obsoleto','','','','','',false);
      raise exception 'FAIL: stale history was overwritten';
    exception when serialization_failure then checks := checks + 1; end;
    select * into h from public.save_patient_history(c,p,'Alergia QA actualizada','','','','','',false,h.updated_at);
    if h.reviewed or h.reviewed_by is not null or h.reviewed_at is not null then
      raise exception 'FAIL: unreviewed history retains review metadata'; end if;
    checks := checks + 1;

    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub',users[2]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[2],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    begin
      perform public.get_patient_history(c,p);
      raise exception 'FAIL: outside user read clinical history';
    exception when insufficient_privilege then checks := checks + 1; end;
    execute format('set local role %I',administrator);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[2],reception);
    execute 'set local role authenticated';
    begin
      perform public.get_patient_history(c,p);
      raise exception 'FAIL: reception read history';
    exception when insufficient_privilege then checks := checks + 1; end;
    begin
      perform public.save_patient_history(c,p,'Prohibido','','','','','',false,h.updated_at);
      raise exception 'FAIL: reception changed history';
    exception when insufficient_privilege then checks := checks + 1; end;
    begin
      update public.patient_histories set allergies='Prohibido' where patient_id=p;
      raise exception 'FAIL: direct history update allowed';
    exception when insufficient_privilege then checks := checks + 1; end;

    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub','',true);
    perform set_config('request.jwt.claims','{"role":"anon"}',true);
    execute 'set local role anon';
    begin
      perform public.get_patient_history(c,p);
      raise exception 'FAIL: anonymous history read allowed';
    exception when insufficient_privilege then checks := checks + 1; end;
    begin
      perform public.save_patient_history(c,p,'Prohibido','','','','','',false);
      raise exception 'FAIL: anonymous history write allowed';
    exception when insufficient_privilege then checks := checks + 1; end;
    execute format('set local role %I',administrator);
    if checks <> 10 then raise exception 'FAIL: incomplete history tests (% of 10)',checks; end if;
    raise exception using errcode='NQ003',message='Revert successful history test';
  exception when sqlstate 'NQ003' then null;
  end;
  if exists(select 1 from public.clinics where id=c) then raise exception 'FAIL: history fixtures remain'; end if;
  raise notice 'History RLS tests passed: % checks. Fixture writes rolled back.',checks;
end;
$history_test$;
