begin;
create function public.get_clinic_dashboard(p_clinic_id uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare v_zone text;v_asof timestamptz:=clock_timestamp();v_today date;v_week date;v_start date;v_end date;v_offset integer;
 v_agenda boolean;v_patients boolean;v_clinical boolean;v_finance boolean;v_metrics jsonb;v_attention jsonb;v_periods jsonb:='[]';v_minutes jsonb;v_scheduled bigint;v_completed bigint;v_new bigint;v_activity jsonb;
begin
 if auth.uid() is null or not private.is_clinic_member(p_clinic_id) then raise exception 'Dashboard access denied' using errcode='42501';end if;
 select timezone into v_zone from public.clinics where id=p_clinic_id;
 v_today:=(v_asof at time zone v_zone)::date;v_week:=v_today-(extract(isodow from v_today)::integer-1);
 v_agenda:=private.has_clinic_permission(p_clinic_id,'agenda');v_patients:=private.has_clinic_permission(p_clinic_id,'pacientes');
 v_clinical:=v_patients and private.has_clinic_permission(p_clinic_id,'tratamientos');v_finance:=v_patients and private.has_clinic_permission(p_clinic_id,'pagos');
 v_metrics:=jsonb_build_object(
  'appointments_today',case when v_agenda then(select count(*) from public.clinic_appointments a where a.clinic_id=p_clinic_id and a.date=v_today and a.status<>'cancelada') end,
  'appointments_yesterday',case when v_agenda then(select count(*) from public.clinic_appointments a where a.clinic_id=p_clinic_id and a.date=v_today-1 and a.status<>'cancelada') end,
  'pending_today',case when v_agenda then(select count(*) from public.clinic_appointments a where a.clinic_id=p_clinic_id and a.date=v_today and a.status='pendiente') end,
  'cancelled_today',case when v_agenda then(select count(*) from public.clinic_appointments a where a.clinic_id=p_clinic_id and a.date=v_today and a.status='cancelada') end,
  'cancelled_yesterday',case when v_agenda then(select count(*) from public.clinic_appointments a where a.clinic_id=p_clinic_id and a.date=v_today-1 and a.status='cancelada') end,
  'patients',case when v_patients then(select count(*) from public.patients p where p.clinic_id=p_clinic_id) end,
  'patients_month',case when v_patients then(select count(*) from public.patients p where p.clinic_id=p_clinic_id and (p.created_at at time zone v_zone)::date>=date_trunc('month',v_today)::date and p.created_at<=v_asof) end);
 v_attention:=jsonb_build_object(
  'unconfirmed',case when v_agenda then(select count(*) from public.clinic_appointments a where a.clinic_id=p_clinic_id and a.date between v_today and v_today+1 and a.status='pendiente') end,
  'reminders',case when v_clinical then(select count(*) from public.patient_reminders r where r.clinic_id=p_clinic_id and not r.done and r.date<=v_today) end,
  'budgets',case when v_finance then(select count(*) from public.patient_budgets b where b.clinic_id=p_clinic_id and b.status='Aprobado' and b.total_cents>coalesce((select sum(p.cents) from public.patient_payments p where p.clinic_id=b.clinic_id and p.patient_id=b.patient_id and p.budget_id=b.id),0)) end);
 for v_offset in 0..1 loop
  v_start:=v_week-v_offset*7;v_end:=v_start+6;v_minutes:=null;v_scheduled:=null;v_completed:=null;v_new:=null;
  if v_agenda then
   select jsonb_agg(coalesce((select sum(a.duration) from public.clinic_appointments a where a.clinic_id=p_clinic_id and a.date=v_start+d.day_offset and a.status<>'cancelada'),0) order by d.day_offset) into v_minutes from generate_series(0,6) d(day_offset);
   select count(*),count(*) filter(where a.status='completada') into v_scheduled,v_completed from public.clinic_appointments a where a.clinic_id=p_clinic_id and a.date between v_start and v_end and a.status<>'cancelada';
  end if;
  if v_patients then select count(*) into v_new from public.patients p where p.clinic_id=p_clinic_id and (p.created_at at time zone v_zone)::date between v_start and v_end and p.created_at<=v_asof;end if;
  v_periods:=v_periods||jsonb_build_array(jsonb_build_object('start',v_start,'end',v_end,'minutes',v_minutes,'scheduled',v_scheduled,'completed',v_completed,'patients',v_new));
 end loop;
 -- Each branch remains subject to its original RLS. No clinical notes or payment amounts are returned.
 with versioned as(
  select v.appointment_id,v.revision,v.recorded_at,v.snapshot,lag(v.snapshot) over(partition by v.appointment_id order by v.revision) as previous
  from public.clinic_appointment_versions v where v_agenda and v.clinic_id=p_clinic_id
 ),events as(
  select 'appointment:'||v.appointment_id::text||':'||v.revision::text as event_id,v.snapshot->>'patient_name' as name,'appointment' as kind,v.recorded_at as happened_at,
   case when v.previous is null then 'Cita creada'
    when v.snapshot->>'status' is distinct from v.previous->>'status' then case v.snapshot->>'status' when 'confirmada' then 'Cita confirmada' when 'cancelada' then 'Cita cancelada' when 'completada' then 'Cita completada' else 'Cita pendiente' end
    when (v.snapshot->>'date',v.snapshot->>'start_minute',v.snapshot->>'duration',v.snapshot->>'dentist_id',v.snapshot->>'patient_id') is distinct from (v.previous->>'date',v.previous->>'start_minute',v.previous->>'duration',v.previous->>'dentist_id',v.previous->>'patient_id') then 'Cita reprogramada'
    else 'Cita actualizada' end as action,'/agenda' as href from versioned v
  union all
  select 'patient:'||p.id::text,p.name,'patient',p.created_at,'Paciente registrado','/pacientes' from public.patients p where v_patients and p.clinic_id=p_clinic_id
  union all
  select 'payment:'||p.id::text,patient.name,'payment',p.recorded_at,'Abono registrado','/pacientes' from public.patient_payments p join public.patients patient on patient.clinic_id=p.clinic_id and patient.id=p.patient_id where v_finance and p.clinic_id=p_clinic_id
 ),recent as(select * from events where happened_at<=v_asof order by happened_at desc,event_id desc limit 4)
 select coalesce(jsonb_agg(jsonb_build_object('id',event_id,'name',name,'kind',kind,'at',happened_at,'action',action,'href',href) order by happened_at desc,event_id desc),'[]') into v_activity from recent;
 return jsonb_build_object('generated_at',v_asof,'today',v_today,'timezone',v_zone,'permissions',jsonb_build_object('agenda',v_agenda,'patients',v_patients,'clinical',v_clinical,'finance',v_finance),'metrics',v_metrics,'attention',v_attention,'periods',v_periods,'activity',v_activity);
end;$$;
revoke all on function public.get_clinic_dashboard(uuid) from public,anon;
grant execute on function public.get_clinic_dashboard(uuid) to authenticated;
commit;
