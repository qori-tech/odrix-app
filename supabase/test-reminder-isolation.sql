-- Run this entire statement as postgres after migration 008.
-- Requires two existing Auth users. Creates no users and reverts all fixtures.
do $reminder_test$
declare
  users uuid[]; c uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); p2 uuid:=gen_random_uuid();
  clinical uuid:=gen_random_uuid(); reception uuid:=gen_random_uuid();
  administrator name:=current_user; saved public.patient_reminders; edited public.patient_reminders; repeated public.patient_reminders;
  checks integer:=0;
begin
  select array_agg(id) into users from(select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) selected;
  if coalesce(cardinality(users),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.';end if;
  begin
    insert into public.clinics(id,owner_id,name) values(c,users[1],'QA reminders');
    insert into public.clinic_roles(id,clinic_id,name,permissions) values(clinical,c,'QA clinical',array['pacientes','tratamientos']),(reception,c,'QA reception',array['pacientes']);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[1],clinical);
    insert into public.patients(id,clinic_id,name,request_key,created_by) values(p,c,'QA patient A','qa-reminder-patient-a',users[1]),(p2,c,'QA patient B','qa-reminder-patient-b',users[1]);
    perform set_config('request.jwt.claim.sub',users[1]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    select * into saved from public.save_patient_reminder(c,p,'QA control',current_date,'Control','QA note',false,'qa-reminder-001');
    if saved.created_by is distinct from users[1] or saved.updated_by is distinct from users[1] or saved.patient_id is distinct from p or saved.completed_at is not null then raise exception 'FAIL: reminder parent/author';end if;
    checks:=checks+1;
    select * into repeated from public.save_patient_reminder(c,p,'QA control',current_date,'Control','QA note',false,'qa-reminder-001');
    if repeated.id is distinct from saved.id or(select count(*) from public.get_patient_reminders(c,p))<>1 then raise exception 'FAIL: duplicate create retry';end if;
    checks:=checks+1;
    select * into edited from public.save_patient_reminder(c,p,'QA edited',current_date,'Seguimiento','QA edited note',false,'qa-reminder-001',saved.id,saved.updated_at);
    if edited.title<>'QA edited' or edited.created_by is distinct from saved.created_by or edited.updated_at=saved.updated_at then raise exception 'FAIL: edit or revision';end if;
    checks:=checks+1;
    select * into repeated from public.save_patient_reminder(c,p,'QA edited',current_date,'Seguimiento','QA edited note',false,'qa-reminder-001',saved.id,saved.updated_at);
    if repeated.updated_at is distinct from edited.updated_at then raise exception 'FAIL: exact edit retry changed revision';end if;
    checks:=checks+1;
    begin
      perform public.save_patient_reminder(c,p,'QA stale',current_date,'Control','QA note',false,'qa-reminder-001',saved.id,saved.updated_at);
      raise exception 'FAIL: stale edit overwrote newer revision';
    exception when serialization_failure then checks:=checks+1;end;
    select * into edited from public.save_patient_reminder(c,p,edited.title,edited.date,edited.type,edited.note,true,'qa-reminder-001',edited.id,edited.updated_at);
    if not edited.done or edited.completed_at is null then raise exception 'FAIL: completion timestamp';end if;
    checks:=checks+1;
    select * into edited from public.save_patient_reminder(c,p,edited.title,edited.date,edited.type,edited.note,false,'qa-reminder-001',edited.id,edited.updated_at);
    if edited.done or edited.completed_at is not null then raise exception 'FAIL: reopen task';end if;
    checks:=checks+1;
    begin
      perform public.save_patient_reminder(c,p2,'QA wrong parent',current_date,'Control','',false,'qa-wrong-parent',edited.id,edited.updated_at);
      raise exception 'FAIL: edited another patient reminder';
    exception when insufficient_privilege then checks:=checks+1;end;
    begin
      perform public.save_patient_reminder(c,gen_random_uuid(),'QA absent patient',current_date,'Control','',false,'qa-absent-parent');
      raise exception 'FAIL: created without valid patient';
    exception when insufficient_privilege then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub',users[2]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[2],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    begin
      perform public.get_patient_reminders(c,p);raise exception 'FAIL: outsider read';
    exception when insufficient_privilege then checks:=checks+1;end;
    begin
      perform public.save_patient_reminder(c,p,'QA outsider',current_date,'Control','',false,'qa-outsider-reminder');raise exception 'FAIL: outsider wrote';
    exception when insufficient_privilege then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[2],reception);
    execute 'set local role authenticated';
    begin
      perform public.get_patient_reminders(c,p);raise exception 'FAIL: reception read';
    exception when insufficient_privilege then checks:=checks+1;end;
    begin
      perform public.save_patient_reminder(c,p,'QA reception',current_date,'Control','',false,'qa-reception-reminder');raise exception 'FAIL: reception wrote';
    exception when insufficient_privilege then checks:=checks+1;end;
    begin
      update public.patient_reminders set note='Forbidden' where id=saved.id;raise exception 'FAIL: direct update';
    exception when insufficient_privilege then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{"role":"anon"}',true);
    execute 'set local role anon';
    begin
      perform public.get_patient_reminders(c,p);raise exception 'FAIL: anonymous read';
    exception when insufficient_privilege then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    if checks<>15 then raise exception 'FAIL: incomplete reminder checks (% of 15)',checks;end if;
    raise exception using errcode='NQ008',message='Revert successful reminder test';
  exception when sqlstate 'NQ008' then null;
  end;
  if exists(select 1 from public.clinics where id=c) then raise exception 'FAIL: reminder fixtures remain';end if;
  raise notice 'Reminder RLS tests passed: % checks. Fixture writes rolled back.',checks;
end;
$reminder_test$;
