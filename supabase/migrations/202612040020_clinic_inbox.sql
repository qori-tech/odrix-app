begin;
do $$begin
 if to_regclass('public.clinic_notification_settings') is null or to_regprocedure('private.default_clinic_notifications()') is null
  or not exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='account_notifications') then raise exception 'Apply account migration 018 and notification settings migration 019 first';end if;
end;$$;
create function private.can_read_clinic_inbox(p_clinic uuid,p_recipient uuid,p_kind text,p_source uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid()=p_recipient and private.is_clinic_member(p_clinic) and case
  when p_kind='patient_created' then private.has_clinic_permission(p_clinic,'pacientes') and exists(select 1 from public.patients where clinic_id=p_clinic and id=p_source)
  when p_kind in('appointment_created','appointment_cancelled') then private.has_clinic_permission(p_clinic,'agenda') and exists(select 1 from public.clinic_appointments where clinic_id=p_clinic and id=p_source)
  else false end;
$$;
revoke all on function private.can_read_clinic_inbox(uuid,uuid,text,uuid) from public,anon;
grant execute on function private.can_read_clinic_inbox(uuid,uuid,text,uuid) to authenticated;
create table public.clinic_inbox(
 id uuid primary key default gen_random_uuid(),clinic_id uuid not null references public.clinics(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in('appointment_created','appointment_cancelled','patient_created')),
 source_id uuid not null,source_revision integer not null check(source_revision>0),
 appointment_id uuid,patient_id uuid,created_at timestamptz not null default clock_timestamp(),read_at timestamptz,
 foreign key(clinic_id,appointment_id) references public.clinic_appointments(clinic_id,id) on delete cascade,
 foreign key(clinic_id,patient_id) references public.patients(clinic_id,id) on delete cascade,
 check((kind='patient_created' and patient_id is not null and patient_id=source_id and appointment_id is null and source_revision=1)
  or(kind in('appointment_created','appointment_cancelled') and appointment_id is not null and appointment_id=source_id and patient_id is null)),
 unique(clinic_id,recipient_id,kind,source_id,source_revision)
);
create index clinic_inbox_recent_idx on public.clinic_inbox(clinic_id,recipient_id,(read_at is null) desc,created_at desc,id desc);
create index clinic_inbox_unread_idx on public.clinic_inbox(clinic_id,recipient_id) where read_at is null;
alter table public.clinic_inbox enable row level security;
revoke all on public.clinic_inbox from public,anon,authenticated;
grant select on public.clinic_inbox to authenticated;
create policy clinic_inbox_read on public.clinic_inbox for select to authenticated using(private.can_read_clinic_inbox(clinic_id,recipient_id,kind,source_id));

create function private.emit_clinic_inbox() returns trigger language plpgsql security definer set search_path='' as $$
declare v_kind text;v_key text;v_permission text;v_personal text;v_revision integer;v_clinic uuid;v_source uuid;v_preferences jsonb;
begin
 if tg_table_name='patients' then
  v_kind:='patient_created';v_key:='paciente';v_permission:='pacientes';v_personal:='pacientes';v_revision:=1;
 elsif tg_op='INSERT' then
  if new.status not in('pendiente','confirmada') then return new;end if;
  v_kind:='appointment_created';v_key:='nueva';v_permission:='agenda';v_personal:='agenda';v_revision:=new.revision;
 else
  if new.status<>'cancelada' or old.status='cancelada' then return new;end if;
  v_kind:='appointment_cancelled';v_key:='cancelada';v_permission:='agenda';v_personal:='agenda';v_revision:=new.revision;
 end if;
 v_clinic:=new.clinic_id;v_source:=new.id;
 select preferences into v_preferences from public.clinic_notification_settings where clinic_id=v_clinic;
 if not found then v_preferences:=private.default_clinic_notifications();end if;
 if v_preferences->'internal'->v_key is distinct from 'true'::jsonb then return new;end if;
 with recipients as (
  select owner_id as user_id from public.clinics where id=v_clinic
  union select user_id from public.clinic_memberships where clinic_id=v_clinic
 )
 insert into public.clinic_inbox(clinic_id,recipient_id,kind,source_id,source_revision,appointment_id,patient_id)
 select v_clinic,r.user_id,v_kind,v_source,v_revision,
  case when v_kind<>'patient_created' then v_source end,case when v_kind='patient_created' then v_source end
 from recipients r left join public.profiles p on p.id=r.user_id
 where (exists(select 1 from public.clinics c where c.id=v_clinic and c.owner_id=r.user_id)
  or exists(select 1 from public.clinic_memberships m join public.clinic_roles role on role.clinic_id=m.clinic_id and role.id=m.role_id where m.clinic_id=v_clinic and m.user_id=r.user_id and v_permission=any(role.permissions)))
 and coalesce(p.account_notifications->v_personal,case when v_personal='pacientes' then 'false'::jsonb else 'true'::jsonb end)='true'::jsonb
 on conflict(clinic_id,recipient_id,kind,source_id,source_revision) do nothing;
 return new;
end;$$;
revoke all on function private.emit_clinic_inbox() from public,anon,authenticated;
create trigger clinic_inbox_patient_insert after insert on public.patients for each row execute function private.emit_clinic_inbox();
create trigger clinic_inbox_appointment_write after insert or update of status on public.clinic_appointments for each row execute function private.emit_clinic_inbox();

create function public.get_clinic_inbox(p_clinic_id uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare v_result jsonb;
begin
 if auth.uid() is null or not private.is_clinic_member(p_clinic_id) then raise exception 'Inbox access denied' using errcode='42501';end if;
 -- Explicit ownership/permission checks also protect calls from the definer mark RPC.
 with latest as (select * from public.clinic_inbox where clinic_id=p_clinic_id and recipient_id=auth.uid() and private.can_read_clinic_inbox(clinic_id,recipient_id,kind,source_id) order by (read_at is null) desc,created_at desc,id desc limit 50)
 select jsonb_build_object('unread',(select count(*) from public.clinic_inbox where clinic_id=p_clinic_id and recipient_id=auth.uid() and read_at is null and private.can_read_clinic_inbox(clinic_id,recipient_id,kind,source_id)),
  'items',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'created_at',n.created_at,'read_at',n.read_at,
   'name',case when n.kind='patient_created' then p.name else a.patient_name end,
   'date',a.date,'start_minute',a.start_minute) order by (n.read_at is null) desc,n.created_at desc,n.id desc)
   from latest n left join public.patients p on p.clinic_id=n.clinic_id and p.id=n.patient_id
   left join public.clinic_appointments a on a.clinic_id=n.clinic_id and a.id=n.appointment_id),'[]'::jsonb)) into v_result;
 return v_result;
end;$$;
create function public.mark_clinic_inbox_read(p_clinic_id uuid,p_ids uuid[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_ids uuid[];v_visible integer;
begin
 if auth.uid() is null or not private.is_clinic_member(p_clinic_id) then raise exception 'Inbox access denied' using errcode='42501';end if;
 if p_ids is null or cardinality(p_ids) not between 1 and 50 or array_position(p_ids,null) is not null then raise exception 'Invalid inbox IDs' using errcode='22023';end if;
 perform 1 from public.clinics where id=p_clinic_id for update;
 select array_agg(distinct chosen.id) into v_ids from unnest(p_ids) as chosen(id);
 select count(*) into v_visible from public.clinic_inbox where clinic_id=p_clinic_id and id=any(v_ids) and private.can_read_clinic_inbox(clinic_id,recipient_id,kind,source_id);
 if v_visible<>cardinality(v_ids) then raise exception 'Inbox items unavailable' using errcode='42501';end if;
 update public.clinic_inbox set read_at=clock_timestamp() where clinic_id=p_clinic_id and recipient_id=auth.uid() and id=any(v_ids) and read_at is null;
 return public.get_clinic_inbox(p_clinic_id);
end;$$;
revoke all on function public.get_clinic_inbox(uuid),public.mark_clinic_inbox_read(uuid,uuid[]) from public,anon;
grant execute on function public.get_clinic_inbox(uuid),public.mark_clinic_inbox_read(uuid,uuid[]) to authenticated;
commit;
