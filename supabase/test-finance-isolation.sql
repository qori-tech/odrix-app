-- Execute this entire statement as postgres after migration 011.
-- Uses two existing Auth users and rolls back all fixture rows; no real payments.
do $finance_test$
declare
 users uuid[];c uuid:=gen_random_uuid();p uuid:=gen_random_uuid();p2 uuid:=gen_random_uuid();
 financial uuid:=gen_random_uuid();clinical uuid:=gen_random_uuid();administrator name:=current_user;
 saved public.patient_budget_overview;edited public.patient_budget_overview;repeated public.patient_budget_overview;draft_budget public.patient_budget_overview;peer_budget public.patient_budget_overview;
 first_items jsonb:='[{"id":"qa-line","description":" QA item ","quantity":3,"unitCents":10000}]';
 edited_items jsonb:='[{"id":"qa-line","description":"QA item","quantity":2,"unitCents":10000}]';
 day date:=(clock_timestamp() at time zone 'America/Caracas')::date;checks integer:=0;
begin
 select array_agg(id) into users from(select id from auth.users where not coalesce(is_anonymous,false) order by created_at,id limit 2) selected;
 if coalesce(cardinality(users),0)<2 then raise exception 'Se requieren dos cuentas registradas en Auth.';end if;
 begin
  insert into public.clinics(id,owner_id,name,timezone) values(c,users[1],'QA finances','America/Caracas');
  insert into public.clinic_roles(id,clinic_id,name,permissions) values(financial,c,'QA reception',array['pacientes','pagos']),(clinical,c,'QA clinician',array['pacientes','tratamientos']);
  insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[1],financial);
  insert into public.patients(id,clinic_id,name,request_key,created_by) values(p,c,'QA patient A','qa-finance-patient-a',users[1]),(p2,c,'QA patient B','qa-finance-patient-b',users[1]);
  perform set_config('request.jwt.claim.sub',users[1]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',users[1],'role','authenticated','is_anonymous',false)::text,true);
  execute 'set local role authenticated';
  select * into saved from public.save_patient_budget(c,p,null,'QA budget',day,'USD','Aprobado',first_items,'QA note','qa-budget-first');
  if saved.total_cents<>30000 or saved.paid_cents<>0 or saved.created_by is distinct from users[1] or saved.items->0->>'description'<>'QA item' then raise exception 'FAIL: calculated total/author/normalization';end if;checks:=checks+1;
  select * into repeated from public.save_patient_budget(c,p,null,'QA budget',day,'USD','Aprobado',first_items,'QA note','qa-budget-first');
  if repeated.id is distinct from saved.id or(select count(*) from public.patient_budget_versions where budget_id=saved.id)<>1 then raise exception 'FAIL: duplicate budget retry';end if;checks:=checks+1;
  select * into edited from public.save_patient_budget(c,p,null,'QA edited',day,'USD','Aprobado',edited_items,'QA edited note','qa-budget-first',saved.id,saved.revision);
  if edited.revision<>2 or edited.total_cents<>20000 then raise exception 'FAIL: budget edit';end if;checks:=checks+1;
  select * into repeated from public.save_patient_budget(c,p,null,'QA edited',day,'USD','Aprobado',edited_items,'QA edited note','qa-budget-first',saved.id,saved.revision);
  if repeated.revision<>2 or(select count(*) from public.patient_budget_versions where budget_id=saved.id)<>2 then raise exception 'FAIL: duplicate budget revision';end if;checks:=checks+1;
  begin
   perform public.save_patient_budget(c,p,null,'QA stale',day,'USD','Aprobado',first_items,'','qa-budget-first',saved.id,saved.revision);raise exception 'FAIL: stale edit';
  exception when serialization_failure then checks:=checks+1;end;
  begin
   perform public.save_patient_budget(c,p,gen_random_uuid(),'QA wrong plan',day,'USD','Aprobado',first_items,'','qa-budget-wrong-plan');raise exception 'FAIL: invalid plan';
  exception when foreign_key_violation then checks:=checks+1;end;
  begin
   perform public.save_patient_budget(c,p,null,'QA invalid line',day,'USD','Aprobado','[{"id":"x","description":"QA","quantity":1,"unitCents":-1}]','','qa-budget-invalid-line');raise exception 'FAIL: negative price';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   perform public.save_patient_budget(c,p,null,'QA overflow',day,'USD','Aprobado','[{"id":"x","description":"QA","quantity":2,"unitCents":99999999999}]','','qa-budget-overflow');raise exception 'FAIL: unbounded total';
  exception when numeric_value_out_of_range then checks:=checks+1;end;
  begin
   perform public.save_patient_budget(c,p,null,'QA fraction',day,'USD','Aprobado','[{"id":"x","description":"QA","quantity":1.5,"unitCents":100}]','','qa-budget-fraction');raise exception 'FAIL: fractional quantity';
  exception when invalid_parameter_value then checks:=checks+1;end;
  select * into draft_budget from public.save_patient_budget(c,p,null,'QA draft',day,'USD','Borrador',first_items,'','qa-budget-draft');
  begin
   perform public.add_patient_payment(c,p,draft_budget.id,1000,day,'Efectivo','','','qa-payment-draft');raise exception 'FAIL: unapproved payment';
  exception when object_not_in_prerequisite_state then checks:=checks+1;end;
  begin
   perform public.add_patient_payment(c,p,saved.id,20001,day,'Efectivo','','','qa-payment-over');raise exception 'FAIL: excess payment';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   perform public.add_patient_payment(c,p,saved.id,1000,day+1,'Efectivo','','','qa-payment-future');raise exception 'FAIL: future payment';
  exception when invalid_parameter_value then checks:=checks+1;end;
  select * into edited from public.add_patient_payment(c,p,saved.id,5000,day,'Transferencia','QA REF','QA payment','qa-payment-first');
  if edited.paid_cents<>5000 or jsonb_array_length(edited.payments)<>1 or edited.payments->0->>'recorded_by' is distinct from users[1]::text or edited.currency<>'USD' then raise exception 'FAIL: partial payment/actor/currency';end if;checks:=checks+1;
  select * into repeated from public.add_patient_payment(c,p,saved.id,5000,day,'Transferencia','QA REF','QA payment','qa-payment-first');
  if repeated.paid_cents<>5000 or jsonb_array_length(repeated.payments)<>1 then raise exception 'FAIL: duplicated payment';end if;checks:=checks+1;
  begin
   perform public.save_patient_budget(c,p,null,'QA edited after payment',day,'EUR','Aprobado',edited_items,'','qa-budget-first',saved.id,edited.revision);raise exception 'FAIL: paid budget edited';
  exception when object_not_in_prerequisite_state then checks:=checks+1;end;
  begin
   perform public.add_patient_payment(c,p2,saved.id,1000,day,'Efectivo','','','qa-payment-wrong-parent');raise exception 'FAIL: cross patient payment';
  exception when insufficient_privilege then checks:=checks+1;end;
  select * into edited from public.add_patient_payment(c,p,saved.id,15000,day,'Efectivo','','','qa-payment-final');
  if edited.paid_cents<>20000 or edited.total_cents-edited.paid_cents<>0 then raise exception 'FAIL: full settlement';end if;checks:=checks+1;
  select * into repeated from public.add_patient_payment(c,p,saved.id,15000,day,'Efectivo','','','qa-payment-final');
  if repeated.paid_cents<>20000 or jsonb_array_length(repeated.payments)<>2 then raise exception 'FAIL: final retry failed at zero balance';end if;checks:=checks+1;
  begin
   perform public.add_patient_payment(c,p,saved.id,1,day,'Efectivo','','','qa-payment-extra');raise exception 'FAIL: payment after zero balance';
  exception when invalid_parameter_value then checks:=checks+1;end;
  begin
   update public.patient_payments set cents=1 where budget_id=saved.id;raise exception 'FAIL: payment tampered';
  exception when insufficient_privilege then checks:=checks+1;end;
  begin
   update public.patient_budget_versions set snapshot='{}' where budget_id=saved.id;raise exception 'FAIL: budget history tampered';
  exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  perform set_config('request.jwt.claim.sub',users[2]::text,true);perform set_config('request.jwt.claims',json_build_object('sub',users[2],'role','authenticated','is_anonymous',false)::text,true);
  execute 'set local role authenticated';
  begin
   perform public.get_patient_budgets(c,p);raise exception 'FAIL: outsider read';
  exception when insufficient_privilege then
   if exists(select 1 from public.patient_budget_overview where clinic_id=c) then raise exception 'FAIL: view bypassed RLS';end if;checks:=checks+1;
  end;
  begin
   perform public.add_patient_payment(c,p,saved.id,1,day,'Efectivo','','','qa-outsider-payment');raise exception 'FAIL: outsider wrote';
  exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  insert into public.clinic_memberships(clinic_id,user_id,role_id) values(c,users[2],clinical);
  execute 'set local role authenticated';
  begin
   perform public.get_patient_budgets(c,p);raise exception 'FAIL: clinician without payments read';
  exception when insufficient_privilege then checks:=checks+1;end;
  begin
   perform public.save_patient_budget(c,p,null,'QA denied',day,'USD','Aprobado',first_items,'','qa-budget-no-permission');raise exception 'FAIL: clinician without payments wrote';
  exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  update public.clinic_memberships set role_id=financial where clinic_id=c and user_id=users[2];
  execute 'set local role authenticated';
  if not exists(select 1 from public.get_patient_budgets(c,p) where id=saved.id and paid_cents=20000) then raise exception 'FAIL: reception financial access';end if;checks:=checks+1;
  select * into peer_budget from public.save_patient_budget(c,p,null,'QA reception budget',day,'BOB','Aprobado',first_items,'','qa-budget-reception');
  select * into peer_budget from public.add_patient_payment(c,p,peer_budget.id,1000,day,'Tarjeta','','','qa-payment-reception');
  if peer_budget.paid_cents<>1000 or peer_budget.payments->0->>'recorded_by' is distinct from users[2]::text or peer_budget.currency<>'BOB' then raise exception 'FAIL: reception payment/author';end if;checks:=checks+1;
  begin
   perform public.get_clinical_sessions(c);raise exception 'FAIL: reception acquired clinical access';
  exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  update public.patient_budgets set created_by=null,updated_by=null where id=saved.id;
  if(select revision from public.patient_budgets where id=saved.id)<>2 or(select count(*) from public.patient_budget_versions where budget_id=saved.id)<>2 then raise exception 'FAIL: author cleanup changed budget history';end if;checks:=checks+1;
  perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{"role":"anon"}',true);
  execute 'set local role anon';
  begin
   perform public.get_patient_budgets(c,p);raise exception 'FAIL: anonymous read';
  exception when insufficient_privilege then checks:=checks+1;end;
  execute format('set local role %I',administrator);
  if checks<>30 then raise exception 'FAIL: incomplete finance tests (% of 30)',checks;end if;
  raise exception using errcode='NQ011',message='Revert successful finance test';
 exception when sqlstate 'NQ011' then null;
 end;
 if exists(select 1 from public.clinics where id=c) then raise exception 'FAIL: finance fixtures remain';end if;
 raise notice 'Finance RLS tests passed: % checks. Fixture writes rolled back.',checks;
end;
$finance_test$;
