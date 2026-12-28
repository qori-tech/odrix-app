-- Run the whole statement as postgres after migration 012.
-- Two existing Auth accounts; fixture writes roll back. No Storage binary writes.
do $settings_test$
declare
 users uuid[];c uuid:=gen_random_uuid();reader uuid:=gen_random_uuid();editor uuid:=gen_random_uuid();administrator name:=current_user;
 saved public.clinics;edited public.clinics;repeated public.clinics;hours jsonb;invalid jsonb;path_a text;path_b text;checks integer:=0;
begin
 select array_agg(id) into users from(select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) selected;
 if coalesce(cardinality(users),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.';end if;
 begin
  insert into public.clinics(id,owner_id,name) values(c,users[1],'QA settings');
  insert into public.clinic_roles(id,clinic_id,name,permissions) values(reader,c,'QA reader','{}'),(editor,c,'QA configuration',array['configuracion']);
  insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[1],editor);
  path_a:=c::text||'/'||users[1]::text||'/'||repeat('a',32)||'.png';path_b:=c::text||'/'||users[2]::text||'/'||repeat('b',32)||'.png';
  perform set_config('request.jwt.claim.sub',users[1]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);
  execute 'set local role authenticated';
  select * into saved from public.get_clinic_settings(c);hours:=saved.schedule;
  if jsonb_array_length(hours)<>7 or exists(select 1 from jsonb_array_elements(hours)d where(d->>'open')::boolean) or saved.config_revision<>1 then raise exception 'FAIL: closed initial schedule';end if;checks:=checks+1;
  hours:=jsonb_set(hours,'{0,open}','true');
  select * into edited from public.save_clinic_settings(c,'QA renamed','123','QA address',hours,45,5,null,null,1);
  if edited.name<>'QA renamed' or edited.config_revision<>2 or edited.duration<>45 or edited.buffer<>5 or edited.config_updated_by is distinct from users[1] then raise exception 'FAIL: saved settings/author';end if;checks:=checks+1;
  select * into repeated from public.save_clinic_settings(c,'QA renamed','123','QA address',hours,45,5,null,null,1);
  if repeated.config_revision<>2 or(select count(*) from public.clinic_settings_versions where clinic_id=c)<>2 then raise exception 'FAIL: exact retry';end if;checks:=checks+1;
  begin
   perform public.save_clinic_settings(c,'QA stale','123','QA address',hours,45,5,null,null,1);raise exception 'FAIL: stale change';
  exception when serialization_failure then checks:=checks+1;end;
  begin
   perform public.save_clinic_settings(c,'QA renamed','123','QA address',hours-0,45,5,null,null,2);raise exception 'FAIL: missing day';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   invalid:=jsonb_set(hours,'{0,day}','"Martes"');perform public.save_clinic_settings(c,'QA renamed','123','QA address',invalid,45,5,null,null,2);raise exception 'FAIL: duplicate day';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   invalid:=jsonb_set(hours,'{0,to}','"24:30"');perform public.save_clinic_settings(c,'QA renamed','123','QA address',invalid,45,5,null,null,2);raise exception 'FAIL: invalid closing';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   invalid:=jsonb_set(hours,'{0,to}','"08:00"');perform public.save_clinic_settings(c,'QA renamed','123','QA address',invalid,45,5,null,null,2);raise exception 'FAIL: reversed hours';
  exception when invalid_parameter_value then checks:=checks+1;end;
  hours:=jsonb_set(jsonb_set(hours,'{0,from}','"23:00"'),'{0,to}','"24:00"');
  select * into edited from public.save_clinic_settings(c,'QA renamed','123','QA address',hours,45,5,null,null,2);
  if edited.config_revision<>3 or edited.schedule->0->>'to'<>'24:00' then raise exception 'FAIL: midnight closing';end if;checks:=checks+1;
  begin
   perform public.save_clinic_settings(c,'QA renamed','123','QA address',hours,20,5,null,null,3);raise exception 'FAIL: invalid duration';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   perform public.save_clinic_settings(c,'QA renamed','123','QA address',hours,45,3,null,null,3);raise exception 'FAIL: invalid buffer';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   perform public.save_clinic_settings(c,'QA renamed','123','QA address',hours,45,5,'https://example.invalid/logo.png',null,3);raise exception 'FAIL: external image URL';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   perform public.save_clinic_settings(c,'QA renamed','123','QA address',hours,45,5,path_a,null,3);raise exception 'FAIL: nonexistent storage image';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   update public.clinics set name='Forbidden' where id=c;raise exception 'FAIL: direct update';
  exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  perform set_config('request.jwt.claim.sub',users[2]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',users[2],'role','authenticated','is_anonymous',false)::text,true);
  execute 'set local role authenticated';
  begin
   perform public.get_clinic_settings(c);raise exception 'FAIL: outsider read';
  exception when insufficient_privilege then checks:=checks+1;end;
  begin
   perform public.save_clinic_settings(c,'QA outsider','','',hours,30,0,null,null,3);raise exception 'FAIL: outsider write';
  exception when insufficient_privilege then checks:=checks+1;end;
  if private.can_read_brand(path_a) or private.can_upload_brand(path_b) then raise exception 'FAIL: outsider brand access';end if;checks:=checks+1;
  execute format('set local role %I',administrator);insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[2],reader);execute 'set local role authenticated';
  if not exists(select 1 from public.get_clinic_settings(c)) or not private.can_read_brand(path_a) then raise exception 'FAIL: member cannot read settings/branding';end if;
  begin
   perform public.save_clinic_settings(c,'QA member','','',hours,30,0,null,null,3);raise exception 'FAIL: member without permission wrote';
  exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);update public.clinic_memberships set role_id=editor where clinic_id=c and user_id=users[2];execute 'set local role authenticated';
  select * into edited from public.save_clinic_settings(c,'QA editor','','',hours,30,0,null,null,3);
  if edited.config_revision<>4 or edited.config_updated_by is distinct from users[2] then raise exception 'FAIL: config editor';end if;checks:=checks+1;
  if not private.can_upload_brand(path_b) or private.can_upload_brand(path_a) then raise exception 'FAIL: upload folder ownership';end if;checks:=checks+1;
  begin
   update public.clinic_settings_versions set snapshot='{}' where clinic_id=c;raise exception 'FAIL: audit tampering';
  exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  update public.clinics set config_updated_by=null where id=c;
  if(select config_revision from public.clinics where id=c)<>4 or(select count(*) from public.clinic_settings_versions where clinic_id=c)<>4 then raise exception 'FAIL: author cleanup';end if;checks:=checks+1;
  if private.valid_brand_path('malformed/path.png') or not exists(select 1 from storage.buckets where id='nego-clinic-branding' and not public and file_size_limit=5242880)
    or(select count(*) from pg_policies where schemaname='storage' and tablename='objects' and permissive='RESTRICTIVE' and policyname like 'clinic_brand_guard_%')<>5 then raise exception 'FAIL: branding guards';end if;checks:=checks+1;
  perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{"role":"anon"}',true);execute 'set local role anon';
  begin
   perform public.get_clinic_settings(c);raise exception 'FAIL: anonymous read';
  exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  if checks<>24 then raise exception 'FAIL: incomplete settings tests (% of 24)',checks;end if;
  raise exception using errcode='NQ012',message='Revert successful configuration test';
 exception when sqlstate 'NQ012' then null;
 end;
 if exists(select 1 from public.clinics where id=c) then raise exception 'FAIL: settings fixtures remain';end if;
 raise notice 'Clinic settings RLS tests passed: % checks. Fixture writes rolled back.',checks;
end;
$settings_test$;
