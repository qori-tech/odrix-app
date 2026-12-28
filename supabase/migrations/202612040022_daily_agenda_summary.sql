begin;
do $$begin
 if to_regprocedure('private.generate_appointment_reminders(uuid,timestamp with time zone)') is null then raise exception 'Apply migration 021 first';end if;
end;$$;
alter table public.clinic_inbox add column summary_date date,add column summary_total integer,add column summary_pending integer,add column summary_confirmed integer,add column summary_completed integer;
alter table public.clinic_inbox drop constraint clinic_inbox_kind_check,drop constraint clinic_inbox_check;
alter table public.clinic_inbox add constraint clinic_inbox_kind_check check(kind in('appointment_created','appointment_cancelled','patient_created','appointment_reminder','daily_summary')),
 add constraint clinic_inbox_check check((kind='patient_created' and patient_id is not null and patient_id=source_id and appointment_id is null and source_revision=1)
  or(kind in('appointment_created','appointment_cancelled','appointment_reminder') and appointment_id is not null and appointment_id=source_id and patient_id is null)
  or(kind='daily_summary' and source_id=clinic_id and appointment_id is null and patient_id is null)),
 add constraint clinic_inbox_summary_check check((kind='daily_summary' and summary_date is not null and summary_date between date '1900-01-01' and date '2199-12-31'
  and source_revision=summary_date-date '1900-01-01'+1
  and summary_total is not null and summary_pending is not null and summary_confirmed is not null and summary_completed is not null
  and summary_total>0 and summary_pending>=0 and summary_confirmed>=0 and summary_completed>=0
  and summary_total::bigint=summary_pending::bigint+summary_confirmed::bigint+summary_completed::bigint)
  or(kind<>'daily_summary' and summary_date is null and summary_total is null and summary_pending is null and summary_confirmed is null and summary_completed is null));

create or replace function private.can_read_clinic_inbox(p_clinic uuid,p_recipient uuid,p_kind text,p_source uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid()=p_recipient and private.is_clinic_member(p_clinic) and case
  when p_kind='patient_created' then private.has_clinic_permission(p_clinic,'pacientes') and exists(select 1 from public.patients where clinic_id=p_clinic and id=p_source)
  when p_kind in('appointment_created','appointment_cancelled') then private.has_clinic_permission(p_clinic,'agenda') and exists(select 1 from public.clinic_appointments where clinic_id=p_clinic and id=p_source)
  when p_kind='appointment_reminder' then private.has_clinic_permission(p_clinic,'agenda') and exists(select 1 from public.clinic_appointments a join public.clinic_team t on t.clinic_id=a.clinic_id and t.user_id=a.dentist_id where a.clinic_id=p_clinic and a.id=p_source and a.dentist_id=p_recipient and a.status in('pendiente','confirmada') and t.can_attend)
  when p_kind='daily_summary' then p_source=p_clinic and private.has_clinic_permission(p_clinic,'agenda')
  else false end;
$$;

create or replace function public.get_clinic_inbox(p_clinic_id uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare v_result jsonb;
begin
 if auth.uid() is null or not private.is_clinic_member(p_clinic_id) then raise exception 'Inbox access denied' using errcode='42501';end if;
 -- Keep explicit reader checks: mark_clinic_inbox_read calls this as a definer.
 with latest as (select * from public.clinic_inbox where clinic_id=p_clinic_id and recipient_id=auth.uid() and private.can_read_clinic_inbox(clinic_id,recipient_id,kind,source_id) order by (read_at is null) desc,created_at desc,id desc limit 50)
 select jsonb_build_object('unread',(select count(*) from public.clinic_inbox where clinic_id=p_clinic_id and recipient_id=auth.uid() and read_at is null and private.can_read_clinic_inbox(clinic_id,recipient_id,kind,source_id)),
  'items',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'created_at',n.created_at,'read_at',n.read_at,
   'name',case when n.kind='daily_summary' then c.name when n.kind='patient_created' then p.name else a.patient_name end,
   'date',case when n.kind='daily_summary' then n.summary_date else a.date end,'start_minute',a.start_minute,
   'summary',case when n.kind='daily_summary' then jsonb_build_object('total',n.summary_total,'pending',n.summary_pending,'confirmed',n.summary_confirmed,'completed',n.summary_completed) end)
   order by (n.read_at is null) desc,n.created_at desc,n.id desc)
   from latest n join public.clinics c on c.id=n.clinic_id
   left join public.patients p on p.clinic_id=n.clinic_id and p.id=n.patient_id
   left join public.clinic_appointments a on a.clinic_id=n.clinic_id and a.id=n.appointment_id),'[]'::jsonb)) into v_result;
 return v_result;
end;$$;

-- Snapshot once per recipient and clinic-local day. No automatic Cron activation.
create function private.generate_daily_agenda_summary(p_clinic uuid default null,p_now timestamptz default clock_timestamp()) returns integer language plpgsql security definer set search_path='' as $$
declare v_clinic record;v_date date;v_day jsonb;v_open timestamptz;v_total integer;v_pending integer;v_confirmed integer;v_completed integer;v_added integer;v_result integer:=0;
begin
 if p_now is null or not isfinite(p_now) then raise exception 'Invalid summary clock' using errcode='22023';end if;
 if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('nego-daily-agenda-summary',0)) then return 0;end if;
 -- Same clinic-first locking order as appointment and settings mutations.
 for v_clinic in select c.id,c.owner_id,c.timezone,c.schedule from public.clinics c
  left join public.clinic_notification_settings s on s.clinic_id=c.id
  where (p_clinic is null or c.id=p_clinic) and coalesce(s.preferences,private.default_clinic_notifications())->'internal'->'resumen'='true'::jsonb
  order by c.id for update of c skip locked
 loop
  if not exists(select 1 from pg_catalog.pg_timezone_names where name=v_clinic.timezone) then continue;end if;
  v_date:=(p_now at time zone v_clinic.timezone)::date;
  if v_date not between date '1900-01-01' and date '2199-12-31' then continue;end if;
  v_day:=v_clinic.schedule->(extract(isodow from v_date)::integer-1);
  if v_day->'open' is distinct from 'true'::jsonb then continue;end if;
  v_open:=(v_date+(v_day->>'from')::time) at time zone v_clinic.timezone;
  if p_now<v_open then continue;end if;
  select count(*),count(*) filter(where status='pendiente'),count(*) filter(where status='confirmada'),count(*) filter(where status='completada')
   into v_total,v_pending,v_confirmed,v_completed from public.clinic_appointments where clinic_id=v_clinic.id and date=v_date and status in('pendiente','confirmada','completada');
  if v_total=0 then continue;end if;
  with recipients as(select v_clinic.owner_id as user_id union select user_id from public.clinic_memberships where clinic_id=v_clinic.id)
  insert into public.clinic_inbox(clinic_id,recipient_id,kind,source_id,source_revision,summary_date,summary_total,summary_pending,summary_confirmed,summary_completed)
   select v_clinic.id,r.user_id,'daily_summary',v_clinic.id,v_date-date '1900-01-01'+1,v_date,v_total,v_pending,v_confirmed,v_completed
   from recipients r left join public.profiles p on p.id=r.user_id
   where coalesce(p.account_notifications->'equipo','true'::jsonb)='true'::jsonb
    and(r.user_id=v_clinic.owner_id or exists(select 1 from public.clinic_memberships m join public.clinic_roles role on role.clinic_id=m.clinic_id and role.id=m.role_id where m.clinic_id=v_clinic.id and m.user_id=r.user_id and 'agenda'=any(role.permissions)))
   on conflict(clinic_id,recipient_id,kind,source_id,source_revision) do nothing;
  get diagnostics v_added=row_count;v_result:=v_result+v_added;
 end loop;
 return v_result;
end;$$;
revoke all on function private.generate_daily_agenda_summary(uuid,timestamptz) from public,anon,authenticated,service_role;
commit;
