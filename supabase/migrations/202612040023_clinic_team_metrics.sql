begin;
do $$begin
 if to_regclass('public.clinic_team') is null or to_regclass('public.clinic_appointments') is null then raise exception 'Apply migrations 015 and 016 first';end if;
end;$$;
-- Caller RLS remains active; Equipo permission alone grants no patient/agenda data.
create function public.get_clinic_team_metrics(p_clinic_id uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare v_zone text;v_now timestamptz:=statement_timestamp();v_today date;v_patients boolean;v_agenda boolean;v_members jsonb;
begin
 if auth.uid() is null or not private.is_clinic_member(p_clinic_id) then raise exception 'Team metrics access denied' using errcode='42501';end if;
 select timezone into v_zone from public.clinics where id=p_clinic_id;
 if v_zone is null or not exists(select 1 from pg_catalog.pg_timezone_names where name=v_zone) then raise exception 'Invalid clinic timezone' using errcode='22023';end if;
 v_today:=(v_now at time zone v_zone)::date;
 v_patients:=private.has_clinic_permission(p_clinic_id,'pacientes');v_agenda:=private.has_clinic_permission(p_clinic_id,'agenda');
 with patient_counts as(
  select assigned_user_id,count(*) as total from public.patients where v_patients and clinic_id=p_clinic_id and assigned_user_id is not null group by assigned_user_id
 ),appointment_counts as(
  select dentist_id,count(*) as total from public.clinic_appointments where v_agenda and clinic_id=p_clinic_id and date=v_today and status<>'cancelada' group by dentist_id
 )
 select coalesce(jsonb_agg(jsonb_build_object('user_id',m.user_id,
  'patients',case when v_patients then coalesce(p.total,0) end,
  'appointments',case when v_agenda then coalesce(a.total,0) end) order by m.user_id),'[]'::jsonb)
 into v_members from public.clinic_memberships m
 left join patient_counts p on p.assigned_user_id=m.user_id
 left join appointment_counts a on a.dentist_id=m.user_id
 where m.clinic_id=p_clinic_id;
 return jsonb_build_object('clinic_id',p_clinic_id,'today',v_today,'timezone',v_zone,'generated_at',v_now,
  'permissions',jsonb_build_object('patients',v_patients,'agenda',v_agenda),'members',v_members);
end;$$;
revoke all on function public.get_clinic_team_metrics(uuid) from public,anon;
grant execute on function public.get_clinic_team_metrics(uuid) to authenticated;
commit;
