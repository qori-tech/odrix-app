begin;
do $$begin
 if to_regclass('public.clinic_inbox') is null then raise exception 'Apply inbox migration 020 first';end if;
end;$$;
alter table public.clinic_inbox add column scheduled_for timestamptz;
alter table public.clinic_inbox drop constraint clinic_inbox_kind_check,drop constraint clinic_inbox_check;
alter table public.clinic_inbox add constraint clinic_inbox_kind_check check(kind in('appointment_created','appointment_cancelled','patient_created','appointment_reminder')),
 add constraint clinic_inbox_check check((kind='patient_created' and patient_id is not null and patient_id=source_id and appointment_id is null and source_revision=1)
  or(kind in('appointment_created','appointment_cancelled','appointment_reminder') and appointment_id is not null and appointment_id=source_id and patient_id is null)),
 add constraint clinic_inbox_scheduled_for_check check((kind='appointment_reminder' and scheduled_for is not null) or(kind<>'appointment_reminder' and scheduled_for is null));
create unique index clinic_inbox_reminder_slot_unique on public.clinic_inbox(clinic_id,recipient_id,appointment_id,scheduled_for) where kind='appointment_reminder';
create index clinic_appointments_reminder_date_idx on public.clinic_appointments(date,clinic_id) where status in('pendiente','confirmada');

create function private.appointment_reminder_start(p_date date,p_minute integer,p_timezone text) returns timestamptz language plpgsql stable set search_path='' as $$
begin
 if p_date is null or p_minute is null or p_minute not between 0 and 1439 or p_timezone is null
  or not exists(select 1 from pg_catalog.pg_timezone_names where name=p_timezone) then return null;end if;
 return (p_date::timestamp+make_interval(mins=>p_minute)) at time zone p_timezone;
end;$$;
revoke all on function private.appointment_reminder_start(date,integer,text) from public,anon,authenticated,service_role;

create or replace function private.can_read_clinic_inbox(p_clinic uuid,p_recipient uuid,p_kind text,p_source uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid()=p_recipient and private.is_clinic_member(p_clinic) and case
  when p_kind='patient_created' then private.has_clinic_permission(p_clinic,'pacientes') and exists(select 1 from public.patients where clinic_id=p_clinic and id=p_source)
  when p_kind in('appointment_created','appointment_cancelled') then private.has_clinic_permission(p_clinic,'agenda') and exists(select 1 from public.clinic_appointments where clinic_id=p_clinic and id=p_source)
  when p_kind='appointment_reminder' then private.has_clinic_permission(p_clinic,'agenda') and exists(select 1 from public.clinic_appointments a join public.clinic_team t on t.clinic_id=a.clinic_id and t.user_id=a.dentist_id where a.clinic_id=p_clinic and a.id=p_source and a.dentist_id=p_recipient and a.status in('pendiente','confirmada') and t.can_attend)
  else false end;
$$;

create function private.invalidate_appointment_reminders() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.patient_id is distinct from old.patient_id or new.dentist_id is distinct from old.dentist_id or new.date is distinct from old.date
  or new.start_minute is distinct from old.start_minute or new.timezone is distinct from old.timezone or new.status not in('pendiente','confirmada') then
  delete from public.clinic_inbox where clinic_id=new.clinic_id and appointment_id=new.id and kind='appointment_reminder';
 end if;
 return new;
end;$$;
revoke all on function private.invalidate_appointment_reminders() from public,anon,authenticated,service_role;
create trigger invalidate_appointment_reminders after update of patient_id,dentist_id,date,start_minute,timezone,status on public.clinic_appointments for each row execute function private.invalidate_appointment_reminders();

-- Server-only entry point. No cron job is installed by this migration.
-- Optional arguments allow a scoped, deterministic rollback test without real notices.
create function private.generate_appointment_reminders(p_clinic uuid default null,p_now timestamptz default clock_timestamp()) returns integer language plpgsql security definer set search_path='' as $$
declare v_clinic record;v_row record;v_start timestamptz;v_added integer;v_total integer:=0;
begin
 if p_now is null or not isfinite(p_now) then raise exception 'Invalid reminder clock' using errcode='22023';end if;
 if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('nego-internal-appointment-reminders',0)) then return 0;end if;
 -- Match the clinic-before-appointment lock order of the agenda/settings RPCs.
 for v_clinic in
  select c.id,s.preferences from public.clinics c join public.clinic_notification_settings s on s.clinic_id=c.id
  where (p_clinic is null or c.id=p_clinic) and s.preferences->'channels'->'staff'='true'::jsonb
  order by c.id for update of c skip locked
 loop
  for v_row in select a.* from public.clinic_appointments a where a.clinic_id=v_clinic.id and a.status in('pendiente','confirmada')
   and a.date between (p_now at time zone 'UTC')::date-1 and (p_now at time zone 'UTC')::date+3
   order by a.id for update of a skip locked loop
  v_start:=private.appointment_reminder_start(v_row.date,v_row.start_minute,v_row.timezone);
  if v_start is null or v_start<=p_now or v_start-make_interval(hours=>(v_clinic.preferences->>'reminderTime')::integer)>p_now then continue;end if;
  if not exists(select 1 from public.clinic_team where clinic_id=v_row.clinic_id and user_id=v_row.dentist_id and can_attend)
   or not (exists(select 1 from public.clinics where id=v_row.clinic_id and owner_id=v_row.dentist_id)
    or exists(select 1 from public.clinic_memberships m join public.clinic_roles r on r.clinic_id=m.clinic_id and r.id=m.role_id where m.clinic_id=v_row.clinic_id and m.user_id=v_row.dentist_id and 'agenda'=any(r.permissions)))
   or coalesce((select account_notifications->'citas' from public.profiles where id=v_row.dentist_id),'true'::jsonb)<>'true'::jsonb then continue;end if;
  insert into public.clinic_inbox(clinic_id,recipient_id,kind,source_id,source_revision,appointment_id,scheduled_for)
   values(v_row.clinic_id,v_row.dentist_id,'appointment_reminder',v_row.id,v_row.revision,v_row.id,v_start) on conflict do nothing;
  get diagnostics v_added=row_count;v_total:=v_total+v_added;
  end loop;
 end loop;
 return v_total;
end;$$;
revoke all on function private.generate_appointment_reminders(uuid,timestamptz) from public,anon,authenticated,service_role;
commit;
