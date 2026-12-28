-- Execute the WHOLE statement as postgres after migration 005.
-- Two existing Auth accounts required. Creates no users; all fixtures roll back.
do $treatment_test$
declare
  users uuid[];c uuid:=gen_random_uuid();p uuid:=gen_random_uuid();p2 uuid:=gen_random_uuid();
  r uuid:=gen_random_uuid();reception uuid:=gen_random_uuid();
  administrator name:=current_user;first_plan record;changed record;repeated record;checks integer:=0;
begin
  if to_regclass('public.treatment_plans') is null then raise exception 'Primero aplica la migración 005 de tratamientos.';end if;
  select array_agg(id) into users from(select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) selected;
  if coalesce(cardinality(users),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.';end if;
  begin
    insert into public.clinics(id,owner_id,name) values(c,users[1],'QA tratamientos');
    insert into public.clinic_roles(id,clinic_id,name,permissions) values(r,c,'QA clínico',array['pacientes','tratamientos']),(reception,c,'QA recepción',array['pacientes']);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[1],r);
    insert into public.patients(id,clinic_id,name,request_key,created_by) values(p,c,'Paciente QA A','qa-plan-patient-a',users[1]),(p2,c,'Paciente QA B','qa-plan-patient-b',users[1]);
    perform set_config('request.jwt.claim.sub',users[1]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    select * into first_plan from public.save_treatment_plan(c,p,'Plan QA','Diagnóstico QA','','',current_date,6,'Planificado','Profesional QA','qa-plan-001');
    if first_plan.created_by is distinct from users[1] or first_plan.patient_id is distinct from p then raise exception 'FAIL: plan identity/audit';end if;
    checks:=checks+1;
    select * into repeated from public.save_treatment_plan(c,p,'Plan QA','Diagnóstico QA','','',current_date,6,'Planificado','Profesional QA','qa-plan-001');
    if repeated.id is distinct from first_plan.id or(select count(*) from public.get_treatment_plans(c))<>1 then raise exception 'FAIL: duplicated plan retry';end if;
    checks:=checks+1;
    select * into changed from public.save_treatment_plan(c,p,'Plan QA','Diagnóstico QA','','',current_date,6,'En curso','Profesional QA','qa-plan-001',first_plan.id,first_plan.updated_at);
    if changed.status<>'En curso' or changed.updated_by is distinct from users[1] then raise exception 'FAIL: plan status update';end if;
    checks:=checks+1;
    begin
      perform public.save_treatment_plan(c,p,'Plan QA','Diagnóstico QA','','',current_date,6,'Finalizado','Profesional QA','qa-plan-001',first_plan.id,first_plan.updated_at);
      raise exception 'FAIL: stale edit overwrote treatment';
    exception when serialization_failure then checks:=checks+1;end;
    begin
      perform public.save_treatment_plan(c,p2,'Plan QA','Diagnóstico QA','','',current_date,6,'En curso','Profesional QA','qa-plan-001',changed.id,changed.updated_at);
      raise exception 'FAIL: plan moved to another patient';
    exception when serialization_failure then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub',users[2]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[2],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    begin
      perform public.get_treatment_plans(c);raise exception 'FAIL: outside user read plans';
    exception when insufficient_privilege then checks:=checks+1;end;
    begin
      perform public.save_treatment_plan(c,p,'Prohibido','Prohibido','','',current_date,null,'Planificado','Profesional QA','qa-forbidden');
      raise exception 'FAIL: outside user wrote plan';
    exception when insufficient_privilege then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[2],reception);
    execute 'set local role authenticated';
    begin
      perform public.get_treatment_plans(c);raise exception 'FAIL: reception read plans';
    exception when insufficient_privilege then checks:=checks+1;end;
    begin
      perform public.save_treatment_plan(c,p,'Prohibido','Prohibido','','',current_date,null,'Finalizado','Profesional QA','qa-plan-001',changed.id,changed.updated_at);
      raise exception 'FAIL: reception changed plan';
    exception when insufficient_privilege then checks:=checks+1;end;
    begin
      update public.treatment_plans set status='Finalizado' where id=changed.id;
      raise exception 'FAIL: direct plan write allowed';
    exception when insufficient_privilege then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{"role":"anon"}',true);
    execute 'set local role anon';
    begin
      perform public.get_treatment_plans(c);raise exception 'FAIL: anonymous read allowed';
    exception when insufficient_privilege then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    if checks<>11 then raise exception 'FAIL: incomplete treatment tests (% of 11)',checks;end if;
    raise exception using errcode='NQ005',message='Revert successful treatment test';
  exception when sqlstate 'NQ005' then null;
  end;
  if exists(select 1 from public.clinics where id=c) then raise exception 'FAIL: treatment fixtures remain';end if;
  raise notice 'Treatment RLS tests passed: % checks. Fixture writes rolled back.',checks;
end;
$treatment_test$;
