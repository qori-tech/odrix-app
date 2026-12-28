-- Run the entire statement as postgres after migration 010.
-- Uses two existing Auth accounts, creates no users, and rolls back fixtures.
-- Document states below are test metadata only; no Storage objects are inserted.
do $consent_test$
declare
 users uuid[];c uuid:=gen_random_uuid();p uuid:=gen_random_uuid();p2 uuid:=gen_random_uuid();
 clinical uuid:=gen_random_uuid();reception uuid:=gen_random_uuid();plan uuid;
 pending_doc uuid;good_doc uuid;foreign_doc uuid;wrong_doc uuid;
 administrator name:=current_user;saved public.patient_consents;edited public.patient_consents;repeated public.patient_consents;checks integer:=0;
begin
 select array_agg(id) into users from(select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) selected;
 if coalesce(cardinality(users),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.';end if;
 begin
  insert into public.clinics(id,owner_id,name) values(c,users[1],'QA consents');
  insert into public.clinic_roles(id,clinic_id,name,permissions) values(clinical,c,'QA clinical',array['pacientes','tratamientos']),(reception,c,'QA reception',array['pacientes']);
  insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[1],clinical);
  insert into public.patients(id,clinic_id,name,request_key,created_by) values(p,c,'QA patient A','qa-consent-patient-a',users[1]),(p2,c,'QA patient B','qa-consent-patient-b',users[1]);
  perform set_config('request.jwt.claim.sub',users[1]::text,true);
  perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);
  execute 'set local role authenticated';
  select id into plan from public.save_treatment_plan(c,p,'QA plan','QA diagnosis','','',current_date,2,'En curso','QA professional','qa-consent-plan');
  select id into pending_doc from public.reserve_patient_document(c,p,null,'pending.pdf','application/pdf',10,'Consentimiento',current_date,'','qa-consent-pending');
  select id into good_doc from public.reserve_patient_document(c,p,plan,'ready.pdf','application/pdf',10,'Consentimiento',current_date,'','qa-consent-ready');
  select id into foreign_doc from public.reserve_patient_document(c,p2,null,'foreign.pdf','application/pdf',10,'Consentimiento',current_date,'','qa-consent-foreign');
  select id into wrong_doc from public.reserve_patient_document(c,p,null,'radiograph.pdf','application/pdf',10,'Radiografía',current_date,'','qa-consent-wrong');
  execute format('set local role %I',administrator);
  update public.patient_documents set state='ready',ready_at=clock_timestamp() where id in(good_doc,foreign_doc,wrong_doc);
  execute 'set local role authenticated';
  select * into saved from public.save_patient_consent(c,p,plan,'QA scope','Pendiente',current_date,'','Paciente','QA note',null,'qa-consent-first');
  if saved.revision<>1 or saved.created_by is distinct from users[1] or saved.updated_by is distinct from users[1] or saved.patient_id is distinct from p then raise exception 'FAIL: initial consent/author';end if;
  checks:=checks+1;
  select * into repeated from public.save_patient_consent(c,p,plan,'QA scope','Pendiente',current_date,'','Paciente','QA note',null,'qa-consent-first');
  if repeated.id is distinct from saved.id or(select count(*) from public.get_patient_consent_versions(c,p,saved.id))<>1 then raise exception 'FAIL: create retry duplicated consent/history';end if;
  checks:=checks+1;
  begin
   perform public.save_patient_consent(c,p,null,'QA invalid','Aceptado',current_date,'','Paciente','',null,'qa-consent-no-signer');raise exception 'FAIL: accepted without signer';
  exception when check_violation then checks:=checks+1;end;
  begin
   perform public.save_patient_consent(c,p,null,'QA pending file','Pendiente',current_date,'','Paciente','',pending_doc,'qa-consent-pending-file');raise exception 'FAIL: pending file attached';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   perform public.save_patient_consent(c,p,null,'QA foreign file','Pendiente',current_date,'','Paciente','',foreign_doc,'qa-consent-foreign-file');raise exception 'FAIL: another patient file attached';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   perform public.save_patient_consent(c,p,null,'QA wrong category','Pendiente',current_date,'','Paciente','',wrong_doc,'qa-consent-wrong-category');raise exception 'FAIL: wrong category attached';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   perform public.save_patient_consent(c,p,null,'QA incompatible plan','Pendiente',current_date,'','Paciente','',good_doc,'qa-consent-wrong-plan');raise exception 'FAIL: incompatible document plan';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   perform public.save_patient_consent(c,p2,plan,'QA cross patient','Pendiente',current_date,'','Paciente','',null,'qa-consent-cross-patient');raise exception 'FAIL: another patient plan';
  exception when foreign_key_violation then checks:=checks+1;end;
  select * into edited from public.save_patient_consent(c,p,plan,'QA scope','Aceptado',current_date,'QA representative','Representante legal','QA accepted note',good_doc,'qa-consent-first',saved.id,saved.revision);
  if edited.revision<>2 or edited.document_id is distinct from good_doc or edited.decision<>'Aceptado' then raise exception 'FAIL: edit/attachment';end if;
  checks:=checks+1;
  select * into repeated from public.save_patient_consent(c,p,plan,'QA scope','Aceptado',current_date,'QA representative','Representante legal','QA accepted note',good_doc,'qa-consent-first',saved.id,saved.revision);
  if repeated.revision<>2 or(select count(*) from public.get_patient_consent_versions(c,p,saved.id))<>2 then raise exception 'FAIL: lost edit response duplicated history';end if;
  checks:=checks+1;
  begin
   perform public.save_patient_consent(c,p,plan,'QA stale scope','Pendiente',current_date,'','Paciente','',null,'qa-consent-first',saved.id,saved.revision);raise exception 'FAIL: stale edit overwritten';
  exception when serialization_failure then checks:=checks+1;end;
  if not exists(select 1 from public.get_patient_consent_versions(c,p,saved.id) where revision=1 and decision='Pendiente' and document_id is null)
    or not exists(select 1 from public.get_patient_consent_versions(c,p,saved.id) where revision=2 and decision='Aceptado' and document_id=good_doc and recorded_by=users[1]) then raise exception 'FAIL: old/new audit snapshots';end if;
  checks:=checks+1;
  execute format('set local role %I',administrator);
  perform set_config('request.jwt.claim.sub',users[2]::text,true);
  perform set_config('request.jwt.claims',json_build_object('sub',users[2],'role','authenticated','is_anonymous',false)::text,true);
  execute 'set local role authenticated';
  begin
   perform public.get_patient_consents(c,p);raise exception 'FAIL: outsider read';
  exception when insufficient_privilege then checks:=checks+1;end;
  begin
   perform public.save_patient_consent(c,p,null,'QA outsider','Pendiente',current_date,'','Paciente','',null,'qa-consent-outsider');raise exception 'FAIL: outsider write';
  exception when insufficient_privilege then checks:=checks+1;end;
  begin
   perform public.get_patient_consent_versions(c,p,saved.id);raise exception 'FAIL: outsider history';
  exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[2],reception);
  execute 'set local role authenticated';
  begin
   perform public.get_patient_consents(c,p);raise exception 'FAIL: reception read';
  exception when insufficient_privilege then checks:=checks+1;end;
  begin
   perform public.save_patient_consent(c,p,null,'QA reception','Pendiente',current_date,'','Paciente','',null,'qa-consent-reception');raise exception 'FAIL: reception write';
  exception when insufficient_privilege then checks:=checks+1;end;
  begin
   perform public.get_patient_consent_versions(c,p,saved.id);raise exception 'FAIL: reception history';
  exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  update public.clinic_memberships set role_id=clinical where clinic_id=c and user_id=users[2];
  execute 'set local role authenticated';
  select * into edited from public.save_patient_consent(c,p,plan,'QA scope','Rechazado',current_date,'QA representative','Representante legal','QA rejected note',good_doc,'qa-consent-first',edited.id,edited.revision);
  if edited.revision<>3 or edited.created_by is distinct from users[1] or edited.updated_by is distinct from users[2]
    or(select count(*) from public.get_patient_consent_versions(c,p,saved.id))<>3 then raise exception 'FAIL: clinical peer edit/author/history';end if;
  checks:=checks+1;
  begin
   update public.patient_consents set title='Forbidden' where id=saved.id;raise exception 'FAIL: direct consent write';
  exception when insufficient_privilege then checks:=checks+1;end;
  begin
   update public.patient_consent_versions set title='Forbidden' where consent_id=saved.id;raise exception 'FAIL: history tampering';
  exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  -- Simulate FK author cleanup only on the fixture, without deleting an Auth user.
  update public.patient_consents set created_by=null,updated_by=null where id=saved.id;
  if (select revision from public.patient_consents where id=saved.id)<>3 or(select count(*) from public.patient_consent_versions where consent_id=saved.id)<>3 then raise exception 'FAIL: author cleanup changed clinical history';end if;
  checks:=checks+1;
  perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{"role":"anon"}',true);
  execute 'set local role anon';
  begin
   perform public.get_patient_consents(c,p);raise exception 'FAIL: anonymous read';
  exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  if checks<>23 then raise exception 'FAIL: incomplete consent checks (% of 23)',checks;end if;
  raise exception using errcode='NQ010',message='Revert successful consent test';
 exception when sqlstate 'NQ010' then null;
 end;
 if exists(select 1 from public.clinics where id=c) then raise exception 'FAIL: consent fixtures remain';end if;
 raise notice 'Consent RLS tests passed: % checks. Fixture writes rolled back.',checks;
end;
$consent_test$;
