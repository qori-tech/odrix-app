-- Run this ENTIRE statement after migration 017. Uses two existing Auth accounts; fixtures roll back.
do $dashboard_test$
declare qa_user_ids uuid[];v_clinic uuid:=gen_random_uuid();v_other uuid:=gen_random_uuid();v_empty uuid:=gen_random_uuid();v_role uuid:=gen_random_uuid();v_admin uuid:=gen_random_uuid();v_patient uuid:=gen_random_uuid();v_previous_patient uuid:=gen_random_uuid();v_foreign_patient uuid:=gen_random_uuid();v_budget uuid:=gen_random_uuid();v_paid_budget uuid:=gen_random_uuid();v_a uuid:=gen_random_uuid();v_b uuid:=gen_random_uuid();v_c uuid:=gen_random_uuid();v_asof timestamptz:=clock_timestamp();v_today date;v_week date;v_previous_created timestamptz;v_result jsonb;v_record public.clinic_appointments;v_revision integer;v_snapshot jsonb;v_checks integer:=0;v_administrator name:=current_user;
begin
 select array_agg(account.id) into qa_user_ids from(select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) account;
 if coalesce(cardinality(qa_user_ids),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.';end if;
 v_today:=(v_asof at time zone 'America/Caracas')::date;v_week:=v_today-(extract(isodow from v_today)::integer-1);v_previous_created:=((v_week-6)+time '12:00') at time zone 'America/Caracas';
 begin
  insert into public.clinics(id,owner_id,name) values(v_clinic,qa_user_ids[1],'QA dashboard'),(v_other,qa_user_ids[2],'QA other dashboard'),(v_empty,qa_user_ids[1],'QA empty dashboard');
  insert into public.clinic_roles(id,clinic_id,name,permissions) values(v_admin,v_clinic,'Administrador','{}'),(v_role,v_clinic,'QA viewer',array['agenda']);
  insert into public.clinic_memberships(clinic_id,user_id,role_id) values(v_clinic,qa_user_ids[1],v_admin),(v_clinic,qa_user_ids[2],v_role);
  insert into public.patients(id,clinic_id,name,document,request_key,created_at) values(v_patient,v_clinic,'Paciente actual','QA_SECRET_NOTE','qa-dashboard-current',v_asof),(v_previous_patient,v_clinic,'Paciente anterior','','qa-dashboard-previous',v_previous_created),(v_foreign_patient,v_other,'Paciente ajeno','','qa-dashboard-foreign',v_asof);
  insert into public.clinic_appointments(id,clinic_id,patient_id,dentist_id,patient_name,dentist_name,date,start_minute,duration,status,treatment,notes,timezone,revision) values
   (v_a,v_clinic,v_patient,qa_user_ids[1],'Paciente actual','Profesional',v_today,540,30,'pendiente','Consulta','QA_SECRET_NOTE','America/Caracas',1),
   (v_b,v_clinic,v_patient,qa_user_ids[1],'Paciente actual','Profesional',v_today,600,60,'completada','Consulta','','America/Caracas',4),
   (v_c,v_clinic,v_patient,qa_user_ids[1],'Paciente actual','Profesional',v_today,660,30,'cancelada','Consulta','','America/Caracas',1),
   (gen_random_uuid(),v_clinic,v_patient,qa_user_ids[1],'Paciente actual','Profesional',v_today+1,720,45,'pendiente','Consulta','','America/Caracas',1),
   (gen_random_uuid(),v_clinic,v_patient,qa_user_ids[1],'Paciente actual','Profesional',v_today-1,540,30,'confirmada','Consulta','','America/Caracas',1),
   (gen_random_uuid(),v_clinic,v_patient,qa_user_ids[1],'Paciente actual','Profesional',v_week-6,720,120,'confirmada','Consulta','','America/Caracas',1);
  insert into public.patient_reminders(clinic_id,patient_id,title,date,type,done,completed_at,request_key) values
   (v_clinic,v_patient,'Hoy',v_today,'Control',false,null,'qa-dash-reminder-today'),(v_clinic,v_patient,'Anterior',v_today-1,'Seguimiento',false,null,'qa-dash-reminder-past'),
   (v_clinic,v_patient,'Futuro',v_today+1,'Control',false,null,'qa-dash-reminder-future'),(v_clinic,v_patient,'Realizado',v_today-2,'Control',true,v_asof,'qa-dash-reminder-done');
  insert into public.patient_budgets(id,clinic_id,patient_id,title,date,currency,status,items,total_cents,request_key,note) values
   (v_budget,v_clinic,v_patient,'Con saldo',v_today,'BOB','Aprobado','[{"id":"1","description":"Consulta","quantity":1,"unitCents":10000}]',10000,'qa-dash-budget-open','QA_SECRET_NOTE'),
   (v_paid_budget,v_clinic,v_patient,'Pagado',v_today,'USD','Aprobado','[{"id":"1","description":"Consulta","quantity":1,"unitCents":5000}]',5000,'qa-dash-budget-paid',''),
   (gen_random_uuid(),v_clinic,v_patient,'Borrador',v_today,'USD','Borrador','[{"id":"1","description":"Consulta","quantity":1,"unitCents":5000}]',5000,'qa-dash-budget-draft',''),
   (gen_random_uuid(),v_other,v_foreign_patient,'Ajeno',v_today,'USD','Aprobado','[{"id":"1","description":"Consulta","quantity":1,"unitCents":5000}]',5000,'qa-dash-budget-foreign','');
  insert into public.patient_payments(clinic_id,patient_id,budget_id,currency,cents,date,method,request_key,recorded_at) values(v_clinic,v_patient,v_budget,'BOB',2000,v_today,'Efectivo','qa-dash-payment-partial',v_asof),(v_clinic,v_patient,v_paid_budget,'USD',5000,v_today,'Efectivo','qa-dash-payment-full',v_asof);
  insert into public.clinic_appointment_versions(clinic_id,appointment_id,revision,snapshot,recorded_by) select clinic_id,id,revision,to_jsonb(a),qa_user_ids[1] from public.clinic_appointments a where id in(v_a,v_c);
  select * into v_record from public.clinic_appointments where id=v_b;
  for v_revision in 1..4 loop
   v_snapshot:=to_jsonb(v_record)||jsonb_build_object('revision',v_revision,'status',case v_revision when 1 then 'pendiente' when 4 then 'completada' else 'confirmada' end,'start_minute',case when v_revision<3 then 540 else 600 end);
   insert into public.clinic_appointment_versions(clinic_id,appointment_id,revision,snapshot,recorded_by) values(v_clinic,v_b,v_revision,v_snapshot,qa_user_ids[1]);
  end loop;
  perform set_config('request.jwt.claim.sub',qa_user_ids[1]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',qa_user_ids[1],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';
  v_result:=public.get_clinic_dashboard(v_clinic);
  if v_result->>'today'<>v_today::text or v_result->>'timezone'<>'America/Caracas' or not (v_result#>>'{permissions,finance}')::boolean then raise exception 'FAIL: clinic date and owner scope';end if;v_checks:=v_checks+1;
  if (v_result#>>'{metrics,appointments_today}')::integer<>2 or (v_result#>>'{metrics,pending_today}')::integer<>1 or (v_result#>>'{metrics,cancelled_today}')::integer<>1 or (v_result#>>'{metrics,appointments_yesterday}')::integer<>1 then raise exception 'FAIL: daily status definitions';end if;v_checks:=v_checks+1;
  if (v_result#>>'{metrics,patients}')::integer<>2 or (v_result#>>'{metrics,patients_month}')::integer<>1+(case when (v_previous_created at time zone 'America/Caracas')::date>=date_trunc('month',v_today)::date then 1 else 0 end) then raise exception 'FAIL: patient counts';end if;v_checks:=v_checks+1;
  if (v_result#>>'{attention,unconfirmed}')::integer<>2 or (v_result#>>'{attention,reminders}')::integer<>2 or (v_result#>>'{attention,budgets}')::integer<>1 then raise exception 'FAIL: operational attention definitions';end if;v_checks:=v_checks+1;
  if jsonb_array_length(v_result->'periods')<>2 or jsonb_array_length(v_result#>'{periods,0,minutes}')<>7 then raise exception 'FAIL: period shape';end if;v_checks:=v_checks+1;
  if (v_result#>'{periods,0,minutes}'->>(extract(isodow from v_today)::integer-1))::integer<>90 then raise exception 'FAIL: cancelled minutes excluded';end if;v_checks:=v_checks+1;
  if (select sum(value::text::integer) from jsonb_array_elements(v_result#>'{periods,0,minutes}'))<>90+(case when v_today+1<=v_week+6 then 45 else 0 end)+(case when v_today-1>=v_week then 30 else 0 end) or (v_result#>>'{periods,0,completed}')::integer<>1 then raise exception 'FAIL: current week';end if;v_checks:=v_checks+1;
  if (select sum(value::text::integer) from jsonb_array_elements(v_result#>'{periods,1,minutes}'))<>120+(case when v_today-1<v_week then 30 else 0 end) then raise exception 'FAIL: previous week';end if;v_checks:=v_checks+1;
  if jsonb_array_length(v_result->'activity')<>4 or v_result#>>'{activity,0,action}'<>'Cita completada' or v_result#>>'{activity,1,action}'<>'Cita reprogramada' or v_result#>>'{activity,2,action}'<>'Cita confirmada' or v_result#>>'{activity,3,action}'<>'Cita creada' then raise exception 'FAIL: truthful version activity';end if;v_checks:=v_checks+1;
  if v_result::text like '%QA_SECRET_NOTE%' or v_result::text like '%Paciente ajeno%' then raise exception 'FAIL: sensitive fields/other clinic';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_administrator);update public.clinic_roles set permissions=array['pacientes','pagos'] where id=v_role;
  perform set_config('request.jwt.claim.sub',qa_user_ids[2]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',qa_user_ids[2],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';
  v_result:=public.get_clinic_dashboard(v_clinic);
  if (v_result#>>'{attention,budgets}')::integer<>1 or v_result#>'{attention,reminders}'<>'null'::jsonb or v_result#>'{metrics,appointments_today}'<>'null'::jsonb then raise exception 'FAIL: finance scope';end if;v_checks:=v_checks+1;
  if exists(select 1 from jsonb_array_elements(v_result->'activity') e where e->>'kind' not in('patient','payment')) then raise exception 'FAIL: finance activity scope';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_administrator);update public.clinic_roles set permissions=array['agenda'] where id=v_role;execute 'set local role authenticated';v_result:=public.get_clinic_dashboard(v_clinic);
  if (v_result#>>'{metrics,appointments_today}')::integer<>2 or v_result#>'{metrics,patients}'<>'null'::jsonb or v_result#>'{attention,budgets}'<>'null'::jsonb or v_result#>'{attention,reminders}'<>'null'::jsonb then raise exception 'FAIL: agenda scope';end if;v_checks:=v_checks+1;
  if exists(select 1 from jsonb_array_elements(v_result->'activity') e where e->>'kind'<>'appointment') then raise exception 'FAIL: agenda activity scope';end if;v_checks:=v_checks+1;
  if v_result#>'{periods,0,minutes}'='null'::jsonb or v_result#>'{periods,0,patients}'<>'null'::jsonb then raise exception 'FAIL: agenda period scope';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_administrator);update public.clinic_roles set permissions=array['pacientes','tratamientos'] where id=v_role;execute 'set local role authenticated';v_result:=public.get_clinic_dashboard(v_clinic);
  if (v_result#>>'{attention,reminders}')::integer<>2 or (v_result#>>'{metrics,patients}')::integer<>2 or v_result#>'{attention,budgets}'<>'null'::jsonb then raise exception 'FAIL: clinical scope';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_administrator);update public.clinic_roles set permissions=array['tratamientos','pagos'] where id=v_role;execute 'set local role authenticated';v_result:=public.get_clinic_dashboard(v_clinic);
  if v_result#>'{attention,reminders}'<>'null'::jsonb or v_result#>'{attention,budgets}'<>'null'::jsonb or v_result#>'{metrics,patients}'<>'null'::jsonb then raise exception 'FAIL: patient prerequisite';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_administrator);update public.clinic_roles set permissions='{}' where id=v_role;execute 'set local role authenticated';v_result:=public.get_clinic_dashboard(v_clinic);
  if exists(select 1 from jsonb_each(v_result->'metrics') m where m.value<>'null'::jsonb) or jsonb_array_length(v_result->'activity')<>0 then raise exception 'FAIL: no-access is not zero';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_administrator);
  if (select prosecdef from pg_proc where oid='public.get_clinic_dashboard(uuid)'::regprocedure) then raise exception 'FAIL: dashboard bypasses RLS';end if;v_checks:=v_checks+1;
  perform set_config('request.jwt.claim.sub',qa_user_ids[1]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',qa_user_ids[1],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';
  begin perform public.get_clinic_dashboard(v_other);raise exception 'FAIL: outsider';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  execute format('set local role %I',v_administrator);perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{"role":"anon"}',true);execute 'set local role anon';
  begin perform public.get_clinic_dashboard(v_clinic);raise exception 'FAIL: anonymous';exception when insufficient_privilege then v_checks:=v_checks+1;end;
  execute format('set local role %I',v_administrator);perform set_config('request.jwt.claim.sub',qa_user_ids[1]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',qa_user_ids[1],'role','authenticated','is_anonymous',false)::text,true);execute 'set local role authenticated';v_result:=public.get_clinic_dashboard(v_empty);
  if (v_result#>>'{metrics,patients}')::integer<>0 or (v_result#>>'{metrics,appointments_today}')::integer<>0 or (v_result#>>'{attention,budgets}')::integer<>0 or jsonb_array_length(v_result->'activity')<>0 then raise exception 'FAIL: empty clinic zero';end if;v_checks:=v_checks+1;
  v_result:=public.get_clinic_dashboard(v_clinic);if (v_result#>>'{periods,0,patients}')::integer<>1 or (v_result#>>'{periods,1,patients}')::integer<>1 then raise exception 'FAIL: weekly new patients';end if;v_checks:=v_checks+1;
  if(select count(*) from public.clinic_appointment_versions where clinic_id=v_clinic)<>6 or(select count(*) from public.patient_payments where clinic_id=v_clinic)<>2 then raise exception 'FAIL: read-only aggregate';end if;v_checks:=v_checks+1;
  execute format('set local role %I',v_administrator);if v_checks<>24 then raise exception 'FAIL: incomplete dashboard tests (% of 24)',v_checks;end if;
  raise exception using errcode='NQ017',message='Revert successful dashboard tests';
 exception when sqlstate 'NQ017' then null;
 end;
 if exists(select 1 from public.clinics where id in(v_clinic,v_other,v_empty)) then raise exception 'FAIL: fixtures remain';end if;
 raise notice 'Clinic dashboard RLS tests passed: % checks. Fixture writes rolled back.',v_checks;
end;
$dashboard_test$;
