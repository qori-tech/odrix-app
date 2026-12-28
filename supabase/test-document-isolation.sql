-- Execute the whole statement as postgres after migration 009.
-- Two existing Auth users; all fixtures roll back. No binary Storage writes.
do $document_test$
declare
  users uuid[];c uuid:=gen_random_uuid();p uuid:=gen_random_uuid();p2 uuid:=gen_random_uuid();plan uuid;
  clinical uuid:=gen_random_uuid();reception uuid:=gen_random_uuid();administrator name:=current_user;
  saved public.patient_documents;repeated public.patient_documents;pending public.patient_documents;checks integer:=0;
begin
  select array_agg(id) into users from(select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) selected;
  if coalesce(cardinality(users),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.';end if;
  begin
    if not exists(select 1 from storage.buckets where id='nego-patient-documents' and not public and file_size_limit=20971520 and 'application/pdf'=any(allowed_mime_types))
      or(select count(*) from pg_policies where schemaname='storage' and tablename='objects' and permissive='RESTRICTIVE' and policyname like 'patient_documents_guard_%')<>5 then raise exception 'FAIL: bucket/guards';end if;
    checks:=checks+1;
    insert into public.clinics(id,owner_id,name) values(c,users[1],'QA documents');
    insert into public.clinic_roles(id,clinic_id,name,permissions) values(clinical,c,'QA clinical',array['pacientes','tratamientos']),(reception,c,'QA reception',array['pacientes']);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[1],clinical);
    insert into public.patients(id,clinic_id,name,request_key,created_by) values(p,c,'QA patient A','qa-doc-patient-a',users[1]),(p2,c,'QA patient B','qa-doc-patient-b',users[1]);
    perform set_config('request.jwt.claim.sub',users[1]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    select id into plan from public.save_treatment_plan(c,p,'QA plan','QA diagnosis','','',current_date,2,'En curso','QA professional','qa-document-plan');
    select * into saved from public.reserve_patient_document(c,p,plan,'qa.pdf','application/pdf',10,'Radiografía',current_date,'QA description','qa-document-first');
    if saved.created_by is distinct from users[1] or saved.plan_id is distinct from plan or saved.category<>'Radiografía' or saved.note<>'QA description'
      or saved.object_path is distinct from c::text||'/'||p::text||'/'||saved.id::text||'.pdf' then raise exception 'FAIL: path/author/metadata';end if;
    checks:=checks+1;
    select * into repeated from public.reserve_patient_document(c,p,plan,'qa.pdf','application/pdf',10,'Radiografía',current_date,'QA description','qa-document-first');
    if repeated.id is distinct from saved.id then raise exception 'FAIL: duplicate retry';end if;
    checks:=checks+1;
    if not private.can_read_patient_document(saved.object_path) or not private.can_upload_patient_document(saved.object_path) then raise exception 'FAIL: pending author access';end if;
    checks:=checks+1;
    begin
      perform public.finalize_patient_document(saved.id);raise exception 'FAIL: finalized without binary';
    exception when invalid_parameter_value then checks:=checks+1;end;
    begin
      perform public.reserve_patient_document(c,p,gen_random_uuid(),'qa.pdf','application/pdf',10,'Otro',current_date,'','qa-document-wrong-plan');raise exception 'FAIL: missing plan accepted';
    exception when foreign_key_violation then checks:=checks+1;end;
    begin
      perform public.reserve_patient_document(c,p2,plan,'qa.pdf','application/pdf',10,'Otro',current_date,'','qa-document-cross-patient');raise exception 'FAIL: cross-patient plan accepted';
    exception when foreign_key_violation then checks:=checks+1;end;
    select * into pending from public.reserve_patient_document(c,p,null,'pending.png','image/png',68,'Fotografía',current_date,'','qa-document-pending');
    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub',users[2]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[2],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    begin
      perform public.get_patient_documents(c,p);raise exception 'FAIL: outsider metadata access';
    exception when insufficient_privilege then
      if private.can_read_patient_document(saved.object_path) or private.can_upload_patient_document(saved.object_path) then raise exception 'FAIL: outsider Storage access';end if;
      checks:=checks+1;
    end;
    execute format('set local role %I',administrator);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[2],reception);
    execute 'set local role authenticated';
    begin
      perform public.get_patient_documents(c,p);raise exception 'FAIL: reception metadata access';
    exception when insufficient_privilege then
      if private.can_read_patient_document(saved.object_path) or private.can_upload_patient_document(saved.object_path) then raise exception 'FAIL: reception Storage access';end if;
      checks:=checks+1;
    end;
    execute format('set local role %I',administrator);
    -- Test-only metadata state; do not manufacture storage.objects rows in SQL.
    update public.patient_documents set state='ready',ready_at=clock_timestamp() where id=saved.id;
    update public.clinic_memberships set role_id=clinical where clinic_id=c and user_id=users[2];
    execute 'set local role authenticated';
    if(select count(*) from public.get_patient_documents(c,p))<>1 or not private.can_read_patient_document(saved.object_path) or private.can_upload_patient_document(saved.object_path) or private.can_read_patient_document(pending.object_path) then raise exception 'FAIL: clinical sharing/pending isolation';end if;
    checks:=checks+1;
    perform set_config('request.jwt.claim.sub',users[1]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);
    begin
      perform public.discard_patient_document(saved.id);raise exception 'FAIL: discarded ready file';
    exception when insufficient_privilege then
      if private.can_upload_patient_document(saved.object_path) then raise exception 'FAIL: ready file overwrite';end if;
      checks:=checks+1;
    end;
    perform public.discard_patient_document(pending.id);
    if exists(select 1 from public.patient_documents where id=pending.id) or private.can_read_patient_document(pending.object_path) then raise exception 'FAIL: pending discard';end if;
    checks:=checks+1;
    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{"role":"anon"}',true);
    execute 'set local role anon';
    begin
      perform public.get_patient_documents(c,p);raise exception 'FAIL: anonymous access';
    exception when insufficient_privilege then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    if checks<>13 then raise exception 'FAIL: incomplete document tests (% of 13)',checks;end if;
    raise exception using errcode='NQ009',message='Revert successful document test';
  exception when sqlstate 'NQ009' then null;
  end;
  if exists(select 1 from public.clinics where id=c) then raise exception 'FAIL: document fixtures remain';end if;
  raise notice 'Document RLS tests passed: % checks. Fixture writes rolled back.',checks;
end;
$document_test$;
