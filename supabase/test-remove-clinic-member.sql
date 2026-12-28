-- Run entire block after 025 and 026. Two confirmed accounts required. No emails; fixtures roll back.
do $qa_remove$
declare qa_user_ids uuid[];c uuid:=gen_random_uuid();other_c uuid:=gen_random_uuid();r uuid:=gen_random_uuid();other_r uuid:=gen_random_uuid();p uuid:=gen_random_uuid();a uuid:=gen_random_uuid();stamp timestamptz;old_stamp timestamptz;owner_stamp timestamptz;target_email text;admin_role name:=current_user;checks integer:=0;
begin
 select array_agg(id) into qa_user_ids from(select id from auth.users where email_confirmed_at is not null and email is not null and not coalesce(is_anonymous,false) order by created_at,id limit 2) accounts;
 if coalesce(cardinality(qa_user_ids),0)<2 then raise exception 'Se necesitan dos cuentas de correo confirmadas.';end if;
 select u.email into target_email from auth.users u where u.id=qa_user_ids[2];
 begin
  insert into public.clinics(id,owner_id,name) values(c,qa_user_ids[1],'QA retiro'),(other_c,qa_user_ids[2],'QA otra clínica');
  insert into public.clinic_roles(id,clinic_id,name,permissions) values(r,c,'Admin QA',array['equipo','agenda','pacientes']),(other_r,other_c,'Otro rol','{}');
  insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,qa_user_ids[1],r),(c,qa_user_ids[2],r),(other_c,qa_user_ids[2],other_r);
  select created_at into stamp from public.clinic_memberships where clinic_id=c and user_id=qa_user_ids[2];old_stamp:=stamp;
  select created_at into owner_stamp from public.clinic_memberships where clinic_id=c and user_id=qa_user_ids[1];
  insert into public.clinic_team(clinic_id,user_id,name,specialty,email,availability,can_attend) values(c,qa_user_ids[2],'Miembro QA','Odontología',target_email,'disponible',true);
  insert into public.patients(id,clinic_id,name,request_key,assigned_user_id) values(p,c,'Paciente QA','qa-removal-'||p::text,qa_user_ids[2]);
  insert into public.clinic_appointments(id,clinic_id,patient_id,dentist_id,patient_name,dentist_name,date,start_minute,duration,status,treatment,timezone) values(a,c,p,qa_user_ids[2],'Paciente QA','Miembro QA','2030-01-07',600,30,'confirmada','Control','America/Caracas');
  insert into public.clinic_team_invitations(clinic_id,request_id,email,role_id,name,specialty,phone,availability,can_attend,invited_by) values(c,gen_random_uuid(),lower(target_email),r,'Miembro QA','Odontología','','ausente',false,qa_user_ids[1]);
  perform set_config('request.jwt.claim.sub',qa_user_ids[2]::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',qa_user_ids[2],'role','authenticated')::text,true);execute 'set local role authenticated';
  begin perform public.remove_clinic_member(c,qa_user_ids[1],owner_stamp,1);raise exception 'FAIL delegated team admin can remove owner';exception when insufficient_privilege then checks:=checks+1;end;
  begin perform public.remove_clinic_member(c,qa_user_ids[2],stamp,1);raise exception 'FAIL self removal';exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',admin_role);perform set_config('request.jwt.claim.sub',qa_user_ids[1]::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',qa_user_ids[1],'role','authenticated')::text,true);execute 'set local role authenticated';
  begin perform public.remove_clinic_member(c,qa_user_ids[1],owner_stamp,1);raise exception 'FAIL owner self removal';exception when insufficient_privilege then checks:=checks+1;end;
  begin perform public.remove_clinic_member(other_c,qa_user_ids[2],stamp,1);raise exception 'FAIL foreign clinic removal';exception when insufficient_privilege then checks:=checks+1;end;
  begin perform public.remove_clinic_member(c,qa_user_ids[2],stamp,2);raise exception 'FAIL stale revision';exception when serialization_failure then checks:=checks+1;end;
  perform public.remove_clinic_member(c,qa_user_ids[2],stamp,1);
  if exists(select 1 from public.clinic_memberships where clinic_id=c and user_id=qa_user_ids[2]) or exists(select 1 from public.clinic_team where clinic_id=c and user_id=qa_user_ids[2]) then raise exception 'FAIL access retained';end if;checks:=checks+1;
  if not exists(select 1 from public.clinic_appointments where id=a and dentist_id=qa_user_ids[2] and dentist_name='Miembro QA') or not exists(select 1 from public.patients where id=p and assigned_user_id=qa_user_ids[2]) then raise exception 'FAIL historical records changed';end if;checks:=checks+1;
  if exists(select 1 from public.clinic_team_invitations where clinic_id=c and status='pending') then raise exception 'FAIL pending invite can restore access';end if;checks:=checks+1;
  if (select count(*) from public.clinic_access_events where clinic_id=c and action='member_removed' and target_id=qa_user_ids[2])<>1 then raise exception 'FAIL audit';end if;checks:=checks+1;
  perform public.remove_clinic_member(c,qa_user_ids[2],stamp,1);
  if (select count(*) from public.clinic_access_events where clinic_id=c and action='member_removed')<>1 then raise exception 'FAIL duplicate removal';end if;checks:=checks+1;
  execute format('set local role %I',admin_role);
  if not exists(select 1 from auth.users where id=qa_user_ids[2]) or not exists(select 1 from public.clinic_memberships where clinic_id=other_c and user_id=qa_user_ids[2]) then raise exception 'FAIL global account or other clinic removed';end if;checks:=checks+1;
  perform set_config('request.jwt.claim.sub',qa_user_ids[2]::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',qa_user_ids[2],'role','authenticated')::text,true);execute 'set local role authenticated';
  if exists(select 1 from public.patients where id=p) or exists(select 1 from public.clinic_appointments where id=a) then raise exception 'FAIL removed member reads clinic';end if;checks:=checks+1;
  begin perform public.list_clinic_team(c);raise exception 'FAIL removed member team RPC';exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',admin_role);
  insert into public.clinic_memberships(clinic_id,user_id,role_id,created_at) values(c,qa_user_ids[2],r,stamp+interval '1 second');
  perform set_config('request.jwt.claim.sub',qa_user_ids[1]::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',qa_user_ids[1],'role','authenticated')::text,true);execute 'set local role authenticated';
  begin perform public.remove_clinic_member(c,qa_user_ids[2],old_stamp,1);raise exception 'FAIL stale action removes newly granted access';exception when serialization_failure then checks:=checks+1;end;
  execute format('set local role %I',admin_role);perform set_config('request.jwt.claim.sub','',true);execute 'set local role anon';
  begin perform public.remove_clinic_member(c,qa_user_ids[2],stamp,1);raise exception 'FAIL anonymous removal';exception when insufficient_privilege then checks:=checks+1;end;
  raise exception 'qa_removal_rollback' using errcode='Z0026';
 exception when sqlstate 'Z0026' then null;end;
 raise notice 'Member removal checks passed: %. Fixtures rolled back.',checks;
end;$qa_remove$;
