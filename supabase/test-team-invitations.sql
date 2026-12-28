-- Run the entire block after migration 025, using SQL Editor. Fixtures roll back.
-- Requires two existing confirmed email accounts; never sends emails.
do $qa_invites$
declare qa_user_ids uuid[];target_email text;c uuid:=gen_random_uuid();other_c uuid:=gen_random_uuid();r uuid:=gen_random_uuid();foreign_r uuid:=gen_random_uuid();request_id uuid:=gen_random_uuid();v jsonb;invitation_id uuid;accepted_clinic uuid;admin_role name:=current_user;checks integer:=0;
begin
 select array_agg(id) into qa_user_ids from(select id from auth.users where email_confirmed_at is not null and email is not null and not coalesce(is_anonymous,false) order by created_at,id limit 2) accounts;
 if coalesce(cardinality(qa_user_ids),0)<2 then raise exception 'Se necesitan dos cuentas de correo confirmadas.';end if;
 select u.email into target_email from auth.users u where u.id=qa_user_ids[2];
 begin
  insert into public.clinics(id,owner_id,name) values(c,qa_user_ids[1],'QA invitaciones'),(other_c,qa_user_ids[2],'QA clínica ajena');
  insert into public.clinic_roles(id,clinic_id,name,permissions) values(r,c,'Recepción QA',array['agenda']),(foreign_r,other_c,'Rol ajeno','{}');
  perform set_config('request.jwt.claim.sub',qa_user_ids[1]::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',qa_user_ids[1],'role','authenticated')::text,true);execute 'set local role authenticated';
  begin perform public.prepare_team_invitation(c,gen_random_uuid(),target_email,foreign_r,'Miembro QA','Recepción','','ausente',false);raise exception 'FAIL foreign role';exception when invalid_parameter_value then checks:=checks+1;end;
  v:=public.prepare_team_invitation(c,request_id,target_email,r,'Miembro QA','Recepción','','ausente',false);invitation_id:=(v->>'id')::uuid;
  if not (v->>'should_send')::boolean or exists(select 1 from public.clinic_memberships where clinic_id=c and user_id=qa_user_ids[2]) then raise exception 'FAIL pending creates access';end if;checks:=checks+1;
  v:=public.prepare_team_invitation(c,request_id,target_email,r,'Miembro QA','Recepción','','ausente',false);
  if (v->>'id')::uuid<>invitation_id or (v->>'should_send')::boolean then raise exception 'FAIL duplicate dispatch';end if;checks:=checks+1;
  begin perform public.prepare_team_invitation(c,request_id,target_email,r,'Datos cambiados','Recepción','','ausente',false);raise exception 'FAIL modified request';exception when serialization_failure then checks:=checks+1;end;
  begin perform public.accept_team_invitation(invitation_id);raise exception 'FAIL other account acceptance';exception when insufficient_privilege then checks:=checks+1;end;
  begin perform public.finish_team_invitation_delivery(invitation_id,now(),'sent');raise exception 'FAIL client can mark sent';exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',admin_role);perform set_config('request.jwt.claim.sub',qa_user_ids[2]::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',qa_user_ids[2],'role','authenticated')::text,true);execute 'set local role authenticated';
  if exists(select 1 from public.clinic_team_invitations where clinic_id=c) then raise exception 'FAIL private list';end if;checks:=checks+1;
  begin perform public.revoke_team_invitation(invitation_id);raise exception 'FAIL nonowner revocation';exception when insufficient_privilege then checks:=checks+1;end;
  begin perform public.prepare_team_invitation(c,gen_random_uuid(),target_email,r,'Miembro QA','Recepción','','ausente',false);raise exception 'FAIL nonowner invite';exception when insufficient_privilege then checks:=checks+1;end;
  perform public.get_my_team_invitation(invitation_id);
  -- Keep the write and RLS read in different SQL statements. SQL expressions do
  -- not guarantee left-to-right evaluation, and stable RLS helpers use the
  -- calling statement's snapshot, before the membership was inserted.
  accepted_clinic:=public.accept_team_invitation(invitation_id);
  if accepted_clinic is distinct from c then raise exception 'FAIL acceptance returned wrong clinic';end if;
  if not exists(select 1 from public.clinic_memberships where clinic_id=c and user_id=qa_user_ids[2] and role_id=r) then raise exception 'FAIL accepted membership role or visibility';end if;checks:=checks+1;
  perform public.accept_team_invitation(invitation_id);
  if (select count(*) from public.clinic_team where clinic_id=c and user_id=qa_user_ids[2])<>1 then raise exception 'FAIL duplicate member';end if;checks:=checks+1;
  execute format('set local role %I',admin_role);delete from public.clinic_memberships where clinic_id=c and user_id=qa_user_ids[2];
  update public.clinic_team_invitations set status='revoked' where id=invitation_id;
  execute 'set local role authenticated';
  begin perform public.accept_team_invitation(invitation_id);raise exception 'FAIL revoked invitation';exception when invalid_parameter_value then checks:=checks+1;end;
  execute format('set local role %I',admin_role);update public.clinic_team_invitations set status='pending',expires_at=now()-interval '1 second' where id=invitation_id;execute 'set local role authenticated';
  begin perform public.accept_team_invitation(invitation_id);raise exception 'FAIL expired invitation';exception when invalid_parameter_value then checks:=checks+1;end;
  execute format('set local role %I',admin_role);perform set_config('request.jwt.claim.sub','',true);execute 'set local role anon';
  begin perform public.accept_team_invitation(invitation_id);raise exception 'FAIL anonymous acceptance';exception when insufficient_privilege then checks:=checks+1;end;
  raise exception 'qa_invites_rollback' using errcode='Z0025';
 exception when sqlstate 'Z0025' then null;end;
 raise notice 'Invitation checks passed: %. QA changes rolled back. Email delivery must be tested separately.',checks;
end;$qa_invites$;
