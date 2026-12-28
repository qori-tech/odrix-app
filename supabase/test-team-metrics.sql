-- Run the whole statement after migration 023. Two registered Auth accounts required.
-- Read-only RPC tests: temporary source fixtures are inserted as SQL administrator.
-- All source records, notices, settings and memberships roll back. No messages are sent.
do $team_metrics_test$
declare qa_user_ids uuid[];v_clinic uuid:=gen_random_uuid();v_other uuid:=gen_random_uuid();v_empty uuid:=gen_random_uuid();
 v_owner_role uuid:=gen_random_uuid();v_role uuid:=gen_random_uuid();v_other_role uuid:=gen_random_uuid();v_empty_role uuid:=gen_random_uuid();
 v_p1 uuid:=gen_random_uuid();v_p2 uuid:=gen_random_uuid();v_p3 uuid:=gen_random_uuid();v_unassigned uuid:=gen_random_uuid();v_foreign uuid:=gen_random_uuid();
 v_today date:=(statement_timestamp() at time zone 'America/Caracas')::date;v_other_today date;v_other_zone text;v_checks integer:=0;v_data jsonb;v_owner jsonb;v_member jsonb;v_admin name:=current_user;
begin
 select array_agg(account.id) into qa_user_ids from(select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) account;
 if coalesce(cardinality(qa_user_ids),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.';end if;
 -- Ensure the other clinic's local date differs from UTC at the statement clock.
 v_other_zone:=case when extract(hour from statement_timestamp() at time zone 'UTC')>=10 then 'Pacific/Kiritimati' else 'Etc/GMT+12' end;
 v_other_today:=(statement_timestamp() at time zone v_other_zone)::date;
 begin
  insert into public.clinics(id,owner_id,name,timezone) values(v_clinic,qa_user_ids[1],'QA team metrics','America/Caracas'),(v_other,qa_user_ids[2],'QA other team metrics',v_other_zone),(v_empty,qa_user_ids[1],'QA empty team metrics','UTC');
  insert into public.clinic_roles(id,clinic_id,name,permissions) values(v_owner_role,v_clinic,'QA owner','{}'),(v_role,v_clinic,'QA viewer',array['agenda','pacientes']),(v_other_role,v_other,'QA owner','{}'),(v_empty_role,v_empty,'QA owner','{}');
  insert into public.clinic_memberships(clinic_id,user_id,role_id) values(v_clinic,qa_user_ids[1],v_owner_role),(v_clinic,qa_user_ids[2],v_role),(v_other,qa_user_ids[2],v_other_role),(v_empty,qa_user_ids[1],v_empty_role);
  insert into public.clinic_team(clinic_id,user_id,name,specialty,email,can_attend) values(v_clinic,qa_user_ids[1],'QA doctor owner','Odontología','',true),(v_clinic,qa_user_ids[2],'QA doctor member','Ortodoncia','',true),(v_other,qa_user_ids[2],'QA other doctor','Odontología','',true);
  insert into public.patients(id,clinic_id,name,assigned_user_id,stage,request_key) values
   (v_p1,v_clinic,'QA_SECRET_PATIENT_ONE',qa_user_ids[1],'pendiente','qa-team-metrics-p1'),
   (v_p2,v_clinic,'QA_SECRET_PATIENT_TWO',qa_user_ids[2],'tratamiento','qa-team-metrics-p2'),
   (v_p3,v_clinic,'QA_SECRET_PATIENT_THREE',qa_user_ids[2],'concluido','qa-team-metrics-p3'),
   (v_unassigned,v_clinic,'QA_SECRET_UNASSIGNED',null,'pendiente','qa-team-metrics-none'),
   (v_foreign,v_other,'QA_SECRET_FOREIGN',qa_user_ids[2],'pendiente','qa-team-metrics-foreign');
  insert into public.clinic_appointments(id,clinic_id,patient_id,dentist_id,patient_name,dentist_name,date,start_minute,duration,status,treatment,notes,timezone) values
   (gen_random_uuid(),v_clinic,v_p1,qa_user_ids[1],'QA_SECRET_PATIENT_ONE','QA doctor owner',v_today,540,30,'pendiente','Control','QA_SECRET_CLINICAL_NOTE','America/Caracas'),
   (gen_random_uuid(),v_clinic,v_p1,qa_user_ids[1],'QA_SECRET_PATIENT_ONE','QA doctor owner',v_today,600,30,'confirmada','Control','','America/Caracas'),
   (gen_random_uuid(),v_clinic,v_p1,qa_user_ids[1],'QA_SECRET_PATIENT_ONE','QA doctor owner',v_today,660,30,'completada','Control','','America/Caracas'),
   (gen_random_uuid(),v_clinic,v_p1,qa_user_ids[1],'QA_SECRET_PATIENT_ONE','QA doctor owner',v_today,720,30,'cancelada','Control','','America/Caracas'),
   (gen_random_uuid(),v_clinic,v_p1,qa_user_ids[1],'QA_SECRET_PATIENT_ONE','QA doctor owner',v_today-1,540,30,'confirmada','Control','','America/Caracas'),
   (gen_random_uuid(),v_clinic,v_p1,qa_user_ids[1],'QA_SECRET_PATIENT_ONE','QA doctor owner',v_today+1,540,30,'pendiente','Control','','America/Caracas'),
   (gen_random_uuid(),v_clinic,v_p2,qa_user_ids[2],'QA_SECRET_PATIENT_TWO','QA doctor member',v_today,540,30,'pendiente','Control','','America/Caracas'),
   (gen_random_uuid(),v_clinic,v_unassigned,qa_user_ids[2],'QA_SECRET_UNASSIGNED','QA doctor member',v_today,600,30,'completada','Control','','America/Caracas'),
   (gen_random_uuid(),v_other,v_foreign,qa_user_ids[2],'QA_SECRET_FOREIGN','QA other doctor',v_other_today,540,30,'pendiente','Control','',v_other_zone),
   (gen_random_uuid(),v_other,v_foreign,qa_user_ids[2],'QA_SECRET_FOREIGN','QA other doctor',(statement_timestamp() at time zone 'UTC')::date,540,30,'confirmada','Control','',v_other_zone);
  perform set_config('request.jwt.claim.sub',qa_user_ids[1]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',qa_user_ids[1],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';
  v_data:=public.get_clinic_team_metrics(v_clinic);
  select entry into v_owner from jsonb_array_elements(v_data->'members') entry where entry->>'user_id'=qa_user_ids[1]::text;
  select entry into v_member from jsonb_array_elements(v_data->'members') entry where entry->>'user_id'=qa_user_ids[2]::text;
  if(v_data->>'clinic_id')::uuid<>v_clinic or(v_data->>'today')::date<>v_today or v_data->>'timezone'<>'America/Caracas' or v_data->'permissions'<>'{"patients":true,"agenda":true}'::jsonb or jsonb_array_length(v_data->'members')<>2 then raise exception 'FAIL: owner scope and clock';end if;v_checks:=v_checks+1;
  if(v_owner->>'patients')::integer<>1 or(v_member->>'patients')::integer<>2 then raise exception 'FAIL: assignment counts across stages, excluding unassigned and foreign patients';end if;v_checks:=v_checks+1;
  if(v_owner->>'appointments')::integer<>3 or(v_member->>'appointments')::integer<>2 then raise exception 'FAIL: day/status/doctor counts and no repeated-patient multiplication';end if;v_checks:=v_checks+1;
  if v_data::text like '%QA_SECRET%' or exists(select 1 from jsonb_array_elements(v_data->'members') e where (select count(*) from jsonb_object_keys(e))<>3) then raise exception 'FAIL: minimal aggregate projection';end if;v_checks:=v_checks+1;
  v_data:=public.get_clinic_team_metrics(v_empty);
  if jsonb_array_length(v_data->'members')<>1 or(v_data#>>'{members,0,patients}')::integer<>0 or(v_data#>>'{members,0,appointments}')::integer<>0 then raise exception 'FAIL: empty member without team row has authorized zeros';end if;v_checks:=v_checks+1;
  begin perform public.get_clinic_team_metrics(v_other);raise exception 'FAIL: outsider clinic access';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  begin perform public.get_clinic_team_metrics(null);raise exception 'FAIL: null clinic';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  execute format('set local role %I',v_admin);
  update public.clinic_roles set permissions=array['equipo'] where id=v_role;
  perform set_config('request.jwt.claim.sub',qa_user_ids[2]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',qa_user_ids[2],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';
  v_data:=public.get_clinic_team_metrics(v_clinic);
  if v_data->'permissions'<>'{"patients":false,"agenda":false}'::jsonb or exists(select 1 from jsonb_array_elements(v_data->'members') e where e->'patients'<>'null'::jsonb or e->'appointments'<>'null'::jsonb) then raise exception 'FAIL: equipo alone does not grant statistics';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_admin);update public.clinic_roles set permissions=array['pacientes'] where id=v_role;execute 'set local role authenticated';v_data:=public.get_clinic_team_metrics(v_clinic);
  if v_data->'permissions'<>'{"patients":true,"agenda":false}'::jsonb or exists(select 1 from jsonb_array_elements(v_data->'members') e where e->'appointments'<>'null'::jsonb) or(select(e->>'patients')::integer from jsonb_array_elements(v_data->'members') e where e->>'user_id'=qa_user_ids[2]::text)<>2 then raise exception 'FAIL: patients-only permission';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_admin);update public.clinic_roles set permissions=array['agenda'] where id=v_role;execute 'set local role authenticated';v_data:=public.get_clinic_team_metrics(v_clinic);
  if v_data->'permissions'<>'{"patients":false,"agenda":true}'::jsonb or exists(select 1 from jsonb_array_elements(v_data->'members') e where e->'patients'<>'null'::jsonb) or(select(e->>'appointments')::integer from jsonb_array_elements(v_data->'members') e where e->>'user_id'=qa_user_ids[2]::text)<>2 then raise exception 'FAIL: agenda-only permission';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_admin);update public.clinic_roles set permissions=array['agenda','pacientes'] where id=v_role;execute 'set local role authenticated';v_data:=public.get_clinic_team_metrics(v_clinic);
  if exists(select 1 from jsonb_array_elements(v_data->'members') e where e->'patients'='null'::jsonb or e->'appointments'='null'::jsonb) then raise exception 'FAIL: combined permissions';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_admin);update public.patients set assigned_user_id=qa_user_ids[2] where id=v_p1;execute 'set local role authenticated';v_data:=public.get_clinic_team_metrics(v_clinic);
  if(select(e->>'patients')::integer from jsonb_array_elements(v_data->'members') e where e->>'user_id'=qa_user_ids[1]::text)<>0 or(select(e->>'patients')::integer from jsonb_array_elements(v_data->'members') e where e->>'user_id'=qa_user_ids[2]::text)<>3 or(select(e->>'appointments')::integer from jsonb_array_elements(v_data->'members') e where e->>'user_id'=qa_user_ids[1]::text)<>3 then raise exception 'FAIL: reassignment updates patient counts without moving appointments';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_admin);update public.clinic_team set can_attend=false,availability='ausente' where clinic_id=v_clinic and user_id=qa_user_ids[2];execute 'set local role authenticated';v_data:=public.get_clinic_team_metrics(v_clinic);
  if(select(e->>'appointments')::integer from jsonb_array_elements(v_data->'members') e where e->>'user_id'=qa_user_ids[2]::text)<>2 then raise exception 'FAIL: availability does not erase existing appointments';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_admin);update public.clinic_roles set permissions='{}' where id=v_role;execute 'set local role authenticated';v_data:=public.get_clinic_team_metrics(v_clinic);
  if exists(select 1 from jsonb_array_elements(v_data->'members') e where e->'patients'<>'null'::jsonb or e->'appointments'<>'null'::jsonb) then raise exception 'FAIL: live permission revocation';end if;v_checks:=v_checks+1;
  v_data:=public.get_clinic_team_metrics(v_other);
  if(v_data->>'today')::date<>v_other_today or v_other_today=(statement_timestamp() at time zone 'UTC')::date or jsonb_array_length(v_data->'members')<>1 or(v_data#>>'{members,0,appointments}')::integer<>1 or(v_data#>>'{members,0,patients}')::integer<>1 then raise exception 'FAIL: independent clinic timezone, local day and counts';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_admin);perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{"role":"anon"}',true);execute 'set local role anon';
  begin perform public.get_clinic_team_metrics(v_clinic);raise exception 'FAIL: anonymous access';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  execute format('set local role %I',v_admin);
  if(select prosecdef from pg_proc where oid='public.get_clinic_team_metrics(uuid)'::regprocedure) or(select pronargs from pg_proc where oid='public.get_clinic_team_metrics(uuid)'::regprocedure)<>1 then raise exception 'FAIL: invoker RLS and no caller-controlled clock/recipient';end if;v_checks:=v_checks+1;
  update public.clinics set timezone='No/Such_Zone',config_revision=config_revision+1 where id=v_empty;
  perform set_config('request.jwt.claim.sub',qa_user_ids[1]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',qa_user_ids[1],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';
  begin perform public.get_clinic_team_metrics(v_empty);raise exception 'FAIL: invalid timezone';exception when invalid_parameter_value then v_checks:=v_checks+1;end;
  execute format('set local role %I',v_admin);
  if v_checks<>18 then raise exception 'FAIL: incomplete tests (% of 18)',v_checks;end if;
  raise exception using errcode='NQ023',message='Rollback successful team metrics fixtures';
 exception when sqlstate 'NQ023' then null;
 end;
 if exists(select 1 from public.clinics where id in(v_clinic,v_other,v_empty)) then raise exception 'FAIL: fixture rollback';end if;
 raise notice 'Team metrics tests passed: % checks. Fixture changes rolled back.',v_checks;
end;
$team_metrics_test$;
