-- After migration 024: run this entire statement with two registered Auth accounts.
-- Read-only RPC test; all temporary fixtures and their notices roll back.
do $upcoming_test$
declare qa_user_ids uuid[];v_clinic uuid:=gen_random_uuid();v_other uuid:=gen_random_uuid();v_owner_role uuid:=gen_random_uuid();v_role uuid:=gen_random_uuid();v_other_role uuid:=gen_random_uuid();
 v_p1 uuid:=gen_random_uuid();v_p2 uuid:=gen_random_uuid();v_p3 uuid:=gen_random_uuid();v_foreign uuid:=gen_random_uuid();v_a uuid:=gen_random_uuid();v_b uuid:=gen_random_uuid();v_c uuid:=gen_random_uuid();
 v_future date:=(statement_timestamp() at time zone 'UTC')::date+3;v_past date:=(statement_timestamp() at time zone 'UTC')::date-3;v_data jsonb;v_row jsonb;v_checks integer:=0;v_admin name:=current_user;
begin
 select array_agg(account.id) into qa_user_ids from(select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) account;
 if coalesce(cardinality(qa_user_ids),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.';end if;
 begin
  insert into public.clinics(id,owner_id,name) values(v_clinic,qa_user_ids[1],'QA upcoming'),(v_other,qa_user_ids[2],'QA other upcoming');
  insert into public.clinic_roles(id,clinic_id,name,permissions) values(v_owner_role,v_clinic,'QA owner','{}'),(v_role,v_clinic,'QA viewer',array['pacientes','agenda']),(v_other_role,v_other,'QA owner','{}');
  insert into public.clinic_memberships(clinic_id,user_id,role_id) values(v_clinic,qa_user_ids[1],v_owner_role),(v_clinic,qa_user_ids[2],v_role),(v_other,qa_user_ids[2],v_other_role);
  insert into public.patients(id,clinic_id,name,assigned_user_id,request_key) values(v_p1,v_clinic,'Paciente Homónimo QA',qa_user_ids[1],'qa-upcoming-patient1'),(v_p2,v_clinic,'Paciente Homónimo QA',qa_user_ids[2],'qa-upcoming-patient2'),(v_p3,v_clinic,'Paciente Finalizado QA',null,'qa-upcoming-patient3'),(v_foreign,v_other,'QA_SECRET_FOREIGN',qa_user_ids[2],'qa-upcoming-foreign');
  insert into public.clinic_appointments(id,clinic_id,patient_id,dentist_id,patient_name,dentist_name,date,start_minute,duration,status,treatment,notes,timezone) values
   (v_a,v_clinic,v_p1,qa_user_ids[1],'Paciente Homónimo QA','QA Doctor',v_future,540,30,'pendiente','QA_SECRET_TREATMENT','QA_SECRET_NOTE','America/Caracas'),
   (v_b,v_clinic,v_p1,qa_user_ids[1],'Paciente Homónimo QA','QA Doctor',v_future,600,30,'confirmada','Control','','UTC'),
   (gen_random_uuid(),v_clinic,v_p1,qa_user_ids[1],'Paciente Homónimo QA','QA Doctor',v_future,420,30,'cancelada','Control','','UTC'),
   (gen_random_uuid(),v_clinic,v_p1,qa_user_ids[1],'Paciente Homónimo QA','QA Doctor',v_future,480,30,'completada','Control','','UTC'),
   (gen_random_uuid(),v_clinic,v_p1,qa_user_ids[1],'Paciente Homónimo QA','QA Doctor',v_past,540,30,'confirmada','Control','','UTC'),
   (v_c,v_clinic,v_p2,qa_user_ids[2],'Paciente Homónimo QA','QA Doctor',v_future+1,660,30,'pendiente','Control','','America/Caracas'),
   (gen_random_uuid(),v_clinic,v_p3,qa_user_ids[1],'Paciente Finalizado QA','QA Doctor',v_future,540,30,'completada','Control','','UTC'),
   (gen_random_uuid(),v_clinic,v_p3,qa_user_ids[1],'Paciente Finalizado QA','QA Doctor',v_future,600,30,'cancelada','Control','','UTC'),
   (gen_random_uuid(),v_other,v_foreign,qa_user_ids[2],'QA_SECRET_FOREIGN','QA Doctor',v_future,540,30,'pendiente','Control','','UTC');
  perform set_config('request.jwt.claim.sub',qa_user_ids[1]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',qa_user_ids[1],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';
  v_data:=public.get_patient_upcoming_appointments(v_clinic);
  if(v_data->>'clinic_id')::uuid<>v_clinic or(v_data->>'generated_at')::timestamptz<>statement_timestamp() or jsonb_array_length(v_data->'appointments')<>2 then raise exception 'FAIL: clinic scope and server clock';end if;v_checks:=v_checks+1;
  select e into v_row from jsonb_array_elements(v_data->'appointments') e where e->>'patient_id'=v_p1::text;
  if(v_row->>'id')::uuid<>v_b or(v_row->>'start_minute')::integer<>600 or v_row->>'timezone'<>'UTC' or v_row->>'status'<>'confirmada' then raise exception 'FAIL: earliest instant across appointment timezones, not local text order';end if;v_checks:=v_checks+1;
  select e into v_row from jsonb_array_elements(v_data->'appointments') e where e->>'patient_id'=v_p2::text;
  if(v_row->>'id')::uuid<>v_c or(v_row->>'date')::date<>v_future+1 or v_row->>'status'<>'pendiente' then raise exception 'FAIL: patient IDs distinguish homonyms and preserve pending status';end if;v_checks:=v_checks+1;
  if exists(select 1 from jsonb_array_elements(v_data->'appointments') e where e->>'patient_id' in(v_p3::text,v_foreign::text)) then raise exception 'FAIL: finalized-only patient and other clinic excluded';end if;v_checks:=v_checks+1;
  if v_data::text like '%QA_SECRET%' or exists(select 1 from jsonb_array_elements(v_data->'appointments') e where(select count(*) from jsonb_object_keys(e))<>6) then raise exception 'FAIL: minimal fields without clinical notes';end if;v_checks:=v_checks+1;
  begin perform public.get_patient_upcoming_appointments(v_other);raise exception 'FAIL: outsider';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  execute format('set local role %I',v_admin);update public.clinic_appointments set status='cancelada',revision=revision+1 where id=v_b;execute 'set local role authenticated';v_data:=public.get_patient_upcoming_appointments(v_clinic);
  if(select(e->>'id')::uuid from jsonb_array_elements(v_data->'appointments') e where e->>'patient_id'=v_p1::text)<>v_a then raise exception 'FAIL: cancelling earliest reveals next appointment';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_admin);update public.clinic_appointments set date=v_future+2,start_minute=720,revision=revision+1 where id=v_a;execute 'set local role authenticated';v_data:=public.get_patient_upcoming_appointments(v_clinic);
  select e into v_row from jsonb_array_elements(v_data->'appointments') e where e->>'patient_id'=v_p1::text;
  if(v_row->>'date')::date<>v_future+2 or(v_row->>'start_minute')::integer<>720 then raise exception 'FAIL: reschedule reflected';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_admin);update public.patients set assigned_user_id=qa_user_ids[2] where id=v_p1;execute 'set local role authenticated';v_data:=public.get_patient_upcoming_appointments(v_clinic);
  if(select(e->>'id')::uuid from jsonb_array_elements(v_data->'appointments') e where e->>'patient_id'=v_p1::text)<>v_a then raise exception 'FAIL: changing responsible professional does not move patient appointments';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_admin);update public.clinic_roles set permissions=array['pacientes'] where id=v_role;
  perform set_config('request.jwt.claim.sub',qa_user_ids[2]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',qa_user_ids[2],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';
  begin perform public.get_patient_upcoming_appointments(v_clinic);raise exception 'FAIL: patients without agenda';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  execute format('set local role %I',v_admin);update public.clinic_roles set permissions=array['agenda'] where id=v_role;execute 'set local role authenticated';
  begin perform public.get_patient_upcoming_appointments(v_clinic);raise exception 'FAIL: agenda without patients';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  execute format('set local role %I',v_admin);update public.clinic_roles set permissions=array['pacientes','agenda'] where id=v_role;execute 'set local role authenticated';v_data:=public.get_patient_upcoming_appointments(v_clinic);
  if jsonb_array_length(v_data->'appointments')<>2 then raise exception 'FAIL: combined permissions';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_admin);update public.clinic_roles set permissions='{}' where id=v_role;execute 'set local role authenticated';
  begin perform public.get_patient_upcoming_appointments(v_clinic);raise exception 'FAIL: revoked permissions';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  execute format('set local role %I',v_admin);perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{"role":"anon"}',true);execute 'set local role anon';
  begin perform public.get_patient_upcoming_appointments(v_clinic);raise exception 'FAIL: anonymous';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  execute format('set local role %I',v_admin);
  if(select prosecdef from pg_proc where oid='public.get_patient_upcoming_appointments(uuid)'::regprocedure) or(select pronargs from pg_proc where oid='public.get_patient_upcoming_appointments(uuid)'::regprocedure)<>1 then raise exception 'FAIL: invoker RLS and no caller-selected clock or patient';end if;v_checks:=v_checks+1;
  update public.clinic_appointments set status='completada',revision=revision+1 where id in(v_a,v_c);
  perform set_config('request.jwt.claim.sub',qa_user_ids[1]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',qa_user_ids[1],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';v_data:=public.get_patient_upcoming_appointments(v_clinic);
  if jsonb_array_length(v_data->'appointments')<>0 then raise exception 'FAIL: completed appointments no longer upcoming';end if;v_checks:=v_checks+1;
  begin perform public.get_patient_upcoming_appointments(null);raise exception 'FAIL: null clinic';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  execute format('set local role %I',v_admin);
  if(select count(*) from public.clinic_appointments where clinic_id=v_clinic)<>8 then raise exception 'FAIL: reads did not preserve source rows';end if;v_checks:=v_checks+1;
  if v_checks<>18 then raise exception 'FAIL: incomplete tests (% of 18)',v_checks;end if;
  raise exception using errcode='NQ024',message='Rollback successful upcoming fixtures';
 exception when sqlstate 'NQ024' then null;
 end;
 if exists(select 1 from public.clinics where id in(v_clinic,v_other)) then raise exception 'FAIL: fixture rollback';end if;
 raise notice 'Patient upcoming tests passed: % checks. Fixture changes rolled back.',v_checks;
end;
$upcoming_test$;
