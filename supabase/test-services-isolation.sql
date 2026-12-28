-- Run this entire statement after migration 013. Requires two existing Auth users.
-- No Auth users are created. All fixture writes roll back.
do $service_test$
declare users uuid[];c uuid:=gen_random_uuid();other_c uuid:=gen_random_uuid();sid uuid:=gen_random_uuid();rid uuid:=gen_random_uuid();administrator name:=current_user;
 saved public.clinic_services;edited public.clinic_services;checks integer:=0;
begin
 select array_agg(id) into users from(select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) selected;
 if coalesce(cardinality(users),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.';end if;
 begin
  insert into public.clinics(id,owner_id,name) values(c,users[1],'QA services'),(other_c,users[2],'QA other services');
  insert into public.clinic_roles(id,clinic_id,name,permissions) values(rid,c,'QA catalog reader','{}');
  perform set_config('request.jwt.claim.sub',users[1]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';
  if exists(select 1 from public.list_clinic_services(c)) then raise exception 'FAIL: initial catalog';end if;checks:=checks+1;
  select * into saved from public.save_clinic_service(c,sid,' Limpieza   dental ',' Descripción ',12345,'BOB',45,true,0);
  if saved.revision<>1 or saved.name<>'Limpieza dental' or saved.description<>'Descripción' or saved.price_cents<>12345 or saved.updated_by is distinct from users[1] then raise exception 'FAIL: create';end if;checks:=checks+1;
  select * into edited from public.save_clinic_service(c,sid,'Limpieza dental','Descripción',12345,'BOB',45,true,0);
  if edited.revision<>1 or(select count(*) from public.clinic_service_versions where service_id=sid)<>1 then raise exception 'FAIL: create retry';end if;checks:=checks+1;
  select * into edited from public.save_clinic_service(c,sid,'Limpieza dental','Descripción',20000,'USD',60,false,1);
  if edited.revision<>2 or edited.active or edited.price_cents<>20000 or edited.currency<>'USD' then raise exception 'FAIL: edit and deactivate';end if;checks:=checks+1;
  select * into saved from public.save_clinic_service(c,sid,'Limpieza dental','Descripción',20000,'USD',60,false,1);
  if saved.revision<>2 or(select count(*) from public.clinic_service_versions where service_id=sid)<>2 then raise exception 'FAIL: edit retry';end if;checks:=checks+1;
  begin perform public.save_clinic_service(c,sid,'Cambio obsoleto','',100,'USD',30,true,1);raise exception 'FAIL: stale write';exception when serialization_failure then checks:=checks+1;end;
  begin perform public.save_clinic_service(c,gen_random_uuid(),'LÍMPIEZA dental','',0,'USD',30,true,0);raise exception 'FAIL: inactive duplicate';exception when unique_violation then checks:=checks+1;end;
  begin perform public.save_clinic_service(c,gen_random_uuid(),'Precio negativo','',-1,'USD',30,true,0);raise exception 'FAIL: negative price';exception when invalid_parameter_value then checks:=checks+1;end;
  begin perform public.save_clinic_service(c,gen_random_uuid(),'Precio excesivo','',100000000000,'USD',30,true,0);raise exception 'FAIL: price limit';exception when invalid_parameter_value then checks:=checks+1;end;
  begin perform public.save_clinic_service(c,gen_random_uuid(),'Moneda inválida','',100,'XXX',30,true,0);raise exception 'FAIL: currency';exception when invalid_parameter_value then checks:=checks+1;end;
  begin perform public.save_clinic_service(c,gen_random_uuid(),'Duración inválida','',100,'USD',20,true,0);raise exception 'FAIL: duration';exception when invalid_parameter_value then checks:=checks+1;end;
  begin perform public.save_clinic_service(c,gen_random_uuid(),'Nombre válido',repeat('x',2001),100,'USD',30,true,0);raise exception 'FAIL: description';exception when invalid_parameter_value then checks:=checks+1;end;
  begin update public.clinic_services set price_cents=1 where id=sid;raise exception 'FAIL: direct mutation';exception when insufficient_privilege then checks:=checks+1;end;
  begin delete from public.clinic_services where id=sid;raise exception 'FAIL: deletion';exception when insufficient_privilege then checks:=checks+1;end;
  begin update public.clinic_service_versions set snapshot='{}' where service_id=sid;raise exception 'FAIL: audit mutation';exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  perform set_config('request.jwt.claim.sub',users[2]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',users[2],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';
  if exists(select 1 from public.clinic_services where clinic_id=c) then raise exception 'FAIL: outsider table read';end if;checks:=checks+1;
  begin perform public.list_clinic_services(c);raise exception 'FAIL: outsider RPC read';exception when insufficient_privilege then checks:=checks+1;end;
  begin perform public.save_clinic_service(c,sid,'Limpieza dental','',1,'USD',30,true,2);raise exception 'FAIL: outsider write';exception when insufficient_privilege then checks:=checks+1;end;
  begin perform public.save_clinic_service(other_c,sid,'Servicio ajeno','',1,'USD',30,true,2);raise exception 'FAIL: cross clinic ID';exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[2],rid);execute 'set local role authenticated';
  if(select count(*) from public.list_clinic_services(c))<>1 or exists(select 1 from public.clinic_service_versions where clinic_id=c) then raise exception 'FAIL: reader access';end if;checks:=checks+1;
  begin perform public.save_clinic_service(c,sid,'Limpieza dental','',1,'USD',30,true,2);raise exception 'FAIL: reader write';exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);update public.clinic_roles set permissions=array['configuracion'] where id=rid;execute 'set local role authenticated';
  select * into saved from public.save_clinic_service(c,sid,'Limpieza dental','Descripción',0,'USD',60,true,2);
  if saved.revision<>3 or not saved.active or saved.price_cents<>0 or saved.updated_by is distinct from users[2] or(select count(*) from public.clinic_service_versions where service_id=sid)<>3 then raise exception 'FAIL: permitted editor/zero price/reactivation';end if;checks:=checks+1;
  execute format('set local role %I',administrator);perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{"role":"anon"}',true);execute 'set local role anon';
  begin perform public.list_clinic_services(c);raise exception 'FAIL: anonymous read';exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  if checks<>23 then raise exception 'FAIL: incomplete tests (% of 23)',checks;end if;
  raise exception using errcode='NQ013',message='Revert successful services test';
 exception when sqlstate 'NQ013' then null;
 end;
 if exists(select 1 from public.clinics where id=c or id=other_c) then raise exception 'FAIL: fixtures remain';end if;
 raise notice 'Clinic services RLS tests passed: % checks. Fixture writes rolled back.',checks;
end;
$service_test$;
