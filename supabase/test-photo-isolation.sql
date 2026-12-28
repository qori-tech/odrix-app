-- Execute this entire statement as postgres after migration 007.
-- Uses two existing Auth accounts; all fixture writes are rolled back.
-- Tests metadata/RLS helpers, not binary delivery through the Storage API.
do $photo_test$
declare
  users uuid[]; c uuid:=gen_random_uuid(); p uuid:=gen_random_uuid();
  clinical uuid:=gen_random_uuid(); reception uuid:=gen_random_uuid(); sid uuid;
  administrator name:=current_user; saved public.session_photos; repeated public.session_photos;
  pending public.session_photos; checks integer:=0;
begin
  select array_agg(id) into users from(select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) selected;
  if coalesce(cardinality(users),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.'; end if;
  begin
    if not exists(select 1 from storage.buckets where id='nego-session-photos' and not public and file_size_limit=20971520)
      or (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and permissive='RESTRICTIVE' and policyname like 'session_photos_guard_%')<>5 then
      raise exception 'FAIL: private bucket or restrictive guards missing'; end if;
    checks:=checks+1;
    insert into public.clinics(id,owner_id,name) values(c,users[1],'QA photographs');
    insert into public.clinic_roles(id,clinic_id,name,permissions) values(clinical,c,'QA clinical',array['pacientes','tratamientos']),(reception,c,'QA reception',array['pacientes']);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[1],clinical);
    insert into public.patients(id,clinic_id,name,request_key,created_by) values(p,c,'QA patient','qa-photo-patient',users[1]);
    perform set_config('request.jwt.claim.sub',users[1]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    select id into sid from public.add_clinical_session(c,p,null,current_date,'Otra atención','QA procedure','','QA notes','','qa-photo-session');
    select * into saved from public.reserve_session_photo(c,p,sid,'qa.png','image/png',68,'qa-photo-first');
    if saved.created_by is distinct from users[1] or saved.session_id is distinct from sid
      or saved.object_path is distinct from c::text||'/'||p::text||'/'||sid::text||'/'||saved.id::text||'.png' then raise exception 'FAIL: generated parent/path/author';end if;
    checks:=checks+1;
    select * into repeated from public.reserve_session_photo(c,p,sid,'qa.png','image/png',68,'qa-photo-first');
    if repeated.id is distinct from saved.id then raise exception 'FAIL: retry duplicated photo';end if;
    checks:=checks+1;
    if not private.can_read_session_photo(saved.object_path) or not private.can_upload_session_photo(saved.object_path) then raise exception 'FAIL: author pending permissions';end if;
    checks:=checks+1;
    begin
      perform public.finalize_session_photo(saved.id);raise exception 'FAIL: finalized missing binary';
    exception when invalid_parameter_value then checks:=checks+1;end;
    begin
      perform public.reserve_session_photo(c,p,gen_random_uuid(),'qa.png','image/png',68,'qa-photo-wrong');raise exception 'FAIL: accepted wrong session';
    exception when insufficient_privilege then checks:=checks+1;end;
    select * into pending from public.reserve_session_photo(c,p,sid,'pending.png','image/png',68,'qa-photo-pending');
    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub',users[2]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[2],'role','authenticated','is_anonymous',false)::text,true);
    execute 'set local role authenticated';
    begin
      perform public.get_session_photos(c,p);raise exception 'FAIL: outsider metadata access';
    exception when insufficient_privilege then
      if private.can_read_session_photo(saved.object_path) or private.can_upload_session_photo(saved.object_path) then raise exception 'FAIL: outsider Storage access';end if;
      checks:=checks+1;
    end;
    execute format('set local role %I',administrator);
    insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[2],reception);
    execute 'set local role authenticated';
    begin
      perform public.get_session_photos(c,p);raise exception 'FAIL: reception metadata access';
    exception when insufficient_privilege then
      if private.can_read_session_photo(saved.object_path) or private.can_upload_session_photo(saved.object_path) then raise exception 'FAIL: reception Storage access';end if;
      checks:=checks+1;
    end;
    execute format('set local role %I',administrator);
    -- Test-only metadata state to inspect ready-photo sharing. Never insert Storage objects using SQL.
    update public.session_photos set state='ready',ready_at=clock_timestamp() where id=saved.id;
    update public.clinic_memberships set role_id=clinical where clinic_id=c and user_id=users[2];
    execute 'set local role authenticated';
    if (select count(*) from public.get_session_photos(c,p))<>1 or not private.can_read_session_photo(saved.object_path)
      or private.can_upload_session_photo(saved.object_path) or private.can_read_session_photo(pending.object_path) then raise exception 'FAIL: clinical sharing or pending isolation';end if;
    checks:=checks+1;
    perform set_config('request.jwt.claim.sub',users[1]::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);
    begin
      perform public.discard_session_photo(saved.id);raise exception 'FAIL: discarded ready photo';
    exception when insufficient_privilege then
      if private.can_upload_session_photo(saved.object_path) then raise exception 'FAIL: ready object can be overwritten';end if;
      checks:=checks+1;
    end;
    perform public.discard_session_photo(pending.id);
    if exists(select 1 from public.session_photos where id=pending.id) or private.can_read_session_photo(pending.object_path) then raise exception 'FAIL: pending discard';end if;
    checks:=checks+1;
    execute format('set local role %I',administrator);
    perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{"role":"anon"}',true);
    execute 'set local role anon';
    begin
      perform public.get_session_photos(c,p);raise exception 'FAIL: anonymous metadata access';
    exception when insufficient_privilege then checks:=checks+1;end;
    execute format('set local role %I',administrator);
    if checks<>12 then raise exception 'FAIL: incomplete photo tests (% of 12)',checks;end if;
    raise exception using errcode='NQ007',message='Revert successful photo test';
  exception when sqlstate 'NQ007' then null;
  end;
  if exists(select 1 from public.clinics where id=c) then raise exception 'FAIL: photo fixtures remain';end if;
  raise notice 'Photo RLS tests passed: % checks. Fixture writes rolled back.',checks;
end;
$photo_test$;
