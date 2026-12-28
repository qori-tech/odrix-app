-- Run the complete statement after migration 018. Existing Auth accounts only; profile changes roll back.
do $account_test$
declare qa_user_ids uuid[];v_initial jsonb;v_saved jsonb;v_email text;v_name text:='QA cuenta '||gen_random_uuid()::text;v_revision integer;v_flags jsonb:='{"citas":false,"agenda":true,"pacientes":true,"equipo":false}';v_path text;v_other_path text;v_checks integer:=0;v_administrator name:=current_user;
begin
 select array_agg(account.id) into qa_user_ids from(select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) account;
 if coalesce(cardinality(qa_user_ids),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.';end if;
 select account.email into v_email from auth.users account where account.id=qa_user_ids[1];
 begin
  perform set_config('request.jwt.claim.sub',qa_user_ids[1]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',qa_user_ids[1],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';
  v_initial:=public.get_my_account();v_revision:=(v_initial->>'account_revision')::integer;
  if v_initial->>'id'<>qa_user_ids[1]::text or v_initial->>'email' is distinct from coalesce(v_email,'') then raise exception 'FAIL: own identity and trusted email';end if;v_checks:=v_checks+1;
  v_saved:=public.save_my_account(v_name,'+58 412 1234567','dark',v_flags,null,v_revision);
  if v_saved->>'full_name'<>v_name or v_saved->>'account_theme'<>'dark' or v_saved->'account_notifications'<>v_flags or (v_saved->>'account_revision')::integer<>v_revision+1 then raise exception 'FAIL: profile fields and revision';end if;v_checks:=v_checks+1;
  perform public.save_my_account(v_name,'+58 412 1234567','dark',v_flags,null,v_revision);
  if(public.get_my_account()->>'account_revision')::integer<>v_revision+1 then raise exception 'FAIL: exact lost-response retry';end if;v_checks:=v_checks+1;
  begin perform public.save_my_account('Cambio obsoleto','','light',v_flags,null,v_revision);raise exception 'FAIL: stale update';exception when serialization_failure then v_checks:=v_checks+1;end;
  begin perform public.save_my_account('ab','','light',v_flags,null,v_revision+1);raise exception 'FAIL: short name';exception when invalid_parameter_value then v_checks:=v_checks+1;end;
  begin perform public.save_my_account(repeat('x',161),'','light',v_flags,null,v_revision+1);raise exception 'FAIL: long name';exception when invalid_parameter_value then v_checks:=v_checks+1;end;
  begin perform public.save_my_account(v_name,'123','light',v_flags,null,v_revision+1);raise exception 'FAIL: invalid phone';exception when invalid_parameter_value then v_checks:=v_checks+1;end;
  begin perform public.save_my_account(v_name,'','otro',v_flags,null,v_revision+1);raise exception 'FAIL: invalid theme';exception when invalid_parameter_value then v_checks:=v_checks+1;end;
  begin perform public.save_my_account(v_name,'','light',v_flags-'citas',null,v_revision+1);raise exception 'FAIL: missing preference';exception when invalid_parameter_value then v_checks:=v_checks+1;end;
  begin perform public.save_my_account(v_name,'','light',v_flags||'{"root":true}'::jsonb,null,v_revision+1);raise exception 'FAIL: extra preference';exception when invalid_parameter_value then v_checks:=v_checks+1;end;
  begin perform public.save_my_account(v_name,'','light',v_flags||'{"citas":"true"}'::jsonb,null,v_revision+1);raise exception 'FAIL: preference type';exception when invalid_parameter_value then v_checks:=v_checks+1;end;
  v_path:=qa_user_ids[1]::text||'/'||repeat('a',32)||'.png';v_other_path:=qa_user_ids[2]::text||'/'||repeat('b',32)||'.png';
  if not private.owns_account_avatar(v_path) or private.owns_account_avatar(v_other_path) or private.owns_account_avatar('bad/path.png') then raise exception 'FAIL: private avatar ownership';end if;v_checks:=v_checks+1;
  begin perform public.save_my_account(v_name,'','light',v_flags,'https://example.invalid/photo.png',v_revision+1);raise exception 'FAIL: external avatar';exception when invalid_parameter_value then v_checks:=v_checks+1;end;
  begin perform public.save_my_account(v_name,'','light',v_flags,v_other_path,v_revision+1);raise exception 'FAIL: other account avatar';exception when invalid_parameter_value then v_checks:=v_checks+1;end;
  begin perform public.save_my_account(v_name,'','light',v_flags,qa_user_ids[1]::text||'/'||replace(gen_random_uuid()::text,'-','')||'.png',v_revision+1);raise exception 'FAIL: missing binary object';exception when invalid_parameter_value then v_checks:=v_checks+1;end;
  begin update public.profiles set full_name='Bypass' where id=qa_user_ids[1];raise exception 'FAIL: direct account mutation';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  begin insert into public.profiles(id,full_name,phone) values(qa_user_ids[1],'Bypass','');raise exception 'FAIL: direct insert';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  if exists(select 1 from public.profiles where id=qa_user_ids[2]) then raise exception 'FAIL: other account visibility';end if;v_checks:=v_checks+1;
  v_saved:=public.save_my_account(v_name,'','system',v_flags,null,v_revision+1);
  if v_saved->>'account_theme'<>'system' or v_saved->>'email' is distinct from coalesce(v_email,'') or (v_saved->>'account_revision')::integer<>v_revision+2 then raise exception 'FAIL: theme update and immutable email';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_administrator);perform set_config('request.jwt.claim.sub',qa_user_ids[2]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',qa_user_ids[2],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';
  if public.get_my_account()->>'id'<>qa_user_ids[2]::text or exists(select 1 from public.profiles where id=qa_user_ids[1]) or private.owns_account_avatar(v_path) then raise exception 'FAIL: switched account isolation';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_administrator);
  if not exists(select 1 from storage.buckets where id='nego-account-avatars' and not public and file_size_limit=5242880) or(select count(*) from pg_policies where schemaname='storage' and tablename='objects' and permissive='RESTRICTIVE' and policyname like 'account_avatar_guard_%')<>5 then raise exception 'FAIL: bucket guards';end if;v_checks:=v_checks+1;
  perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{"role":"anon"}',true);execute 'set local role anon';
  begin perform public.get_my_account();raise exception 'FAIL: anonymous read';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  begin perform public.save_my_account(v_name,'','light',v_flags,null,0);raise exception 'FAIL: anonymous write';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  execute format('set local role %I',v_administrator);
  if v_checks<>23 then raise exception 'FAIL: incomplete tests (% of 23)',v_checks;end if;
  raise exception using errcode='NQ018',message='Revert successful account tests';
 exception when sqlstate 'NQ018' then null;
 end;
 raise notice 'Account profile RLS tests passed: % checks. Profile changes rolled back.',v_checks;
end;
$account_test$;
