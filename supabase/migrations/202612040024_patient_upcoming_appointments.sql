begin;
do $$begin
 if to_regclass('public.clinic_appointments') is null then raise exception 'Apply migration 016 first';end if;
end;$$;
-- Read-only projection. Keep both patient and agenda RLS active.
create function public.get_patient_upcoming_appointments(p_clinic_id uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare v_now timestamptz:=statement_timestamp();v_items jsonb;
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'agenda') then raise exception 'Patient agenda access denied' using errcode='42501';end if;
 with scheduled as(
  select a.*,case when exists(select 1 from pg_catalog.pg_timezone_names where name=a.timezone)
   then(a.date::timestamp+make_interval(mins=>a.start_minute)) at time zone a.timezone end as starts_at
  from public.clinic_appointments a where a.clinic_id=p_clinic_id and a.status in('pendiente','confirmada') and a.date>=(v_now at time zone 'UTC')::date-1
 ),upcoming as(
  select distinct on(a.patient_id) a.* from scheduled a join public.patients p on p.clinic_id=a.clinic_id and p.id=a.patient_id
  where a.starts_at>=v_now order by a.patient_id,a.starts_at,a.id
 )
 select coalesce(jsonb_agg(jsonb_build_object('patient_id',a.patient_id,'id',a.id,'date',a.date,'start_minute',a.start_minute,'status',a.status,'timezone',a.timezone) order by a.patient_id),'[]'::jsonb) into v_items from upcoming a;
 return jsonb_build_object('clinic_id',p_clinic_id,'generated_at',v_now,'appointments',v_items);
end;$$;
revoke all on function public.get_patient_upcoming_appointments(uuid) from public,anon;
grant execute on function public.get_patient_upcoming_appointments(uuid) to authenticated;
commit;
