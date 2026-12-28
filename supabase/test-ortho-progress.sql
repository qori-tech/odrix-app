begin;
do $qa$
declare
  actors uuid[];
  c uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); plan uuid:=gen_random_uuid();
  r uuid:=gen_random_uuid(); reception uuid:=gen_random_uuid();
  result public.ortho_progress;
begin
  select array_agg(id) into actors from (select id from auth.users where not coalesce(is_anonymous,false) limit 2) accounts;
  if actors[2] is null then raise exception 'Two accounts required'; end if;
  insert into public.clinics(id,owner_id,name) values(c,actors[1],'QA fases');
  insert into public.clinic_roles(id,clinic_id,name,permissions) values
    (r,c,'QA clinical',array['pacientes','tratamientos']),(reception,c,'QA reception',array['pacientes']);
  insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,actors[1],r),(c,actors[2],reception);
  insert into public.patients(id,clinic_id,name,request_key,created_by) values(p,c,'QA phases','qa-ortho-patient',actors[1]);
  insert into public.treatment_plans(id,clinic_id,patient_id,title,diagnosis,start,status,dentist,request_key)
    values(plan,c,p,'Ortodoncia','QA',current_date,'En curso','QA','qa-ortho-plan');
  perform set_config('request.jwt.claim.sub',actors[1]::text,true);
  perform set_config('request.jwt.claims',json_build_object('sub',actors[1],'role','authenticated','is_anonymous',false)::text,true);
  execute 'set local role authenticated';
  perform public.save_ortho_progress(c,p,plan,1,'{}',0);
  perform public.save_ortho_progress(c,p,plan,3,array[2,1],1);
  select * into strict result from public.ortho_progress where plan_id=plan order by revision desc limit 1;
  if result.revision<>2 or result.current_phase<>3 or result.completed<>array[1,2] or result.recorded_by is distinct from actors[1] then
    raise exception 'Wrong progress'; end if;
  begin
    perform public.save_ortho_progress(c,p,plan,2,array[1],1);
    raise exception 'Stale revision accepted';
  exception when sqlstate '40001' then null; end;
  begin
    perform public.save_ortho_progress(c,p,plan,3,array[2,2],2);
    raise exception 'Duplicate phase accepted';
  exception when sqlstate '22023' then null; end;
  begin
    perform public.save_ortho_progress(c,gen_random_uuid(),plan,1,'{}',0);
    raise exception 'Wrong patient accepted';
  exception when insufficient_privilege then null; end;
  perform public.save_ortho_progress(c,p,plan,null,array[1,2,3,4,5,6,7,8,9,10],2);
  if (select count(*) from public.ortho_progress where plan_id=plan)<>3 then raise exception 'Wrong history'; end if;
  perform set_config('request.jwt.claim.sub',actors[2]::text,true);
  perform set_config('request.jwt.claims',json_build_object('sub',actors[2],'role','authenticated','is_anonymous',false)::text,true);
  if exists(select from public.ortho_progress where plan_id=plan) then raise exception 'Reception read allowed'; end if;
  begin
    perform public.save_ortho_progress(c,p,plan,1,'{}',3);
    raise exception 'Reception write allowed';
  exception when insufficient_privilege then null; end;
end;
$qa$;
rollback;
