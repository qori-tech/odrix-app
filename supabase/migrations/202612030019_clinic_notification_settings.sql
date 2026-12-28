begin;
create function private.default_clinic_notifications() returns jsonb language sql immutable set search_path='' as $$
 select '{"reminderTime":"24","channels":{"email":true,"whatsapp":true,"staff":false},"internal":{"nueva":true,"cancelada":true,"paciente":false,"resumen":true},"confirmations":{"pedir":true,"whatsapp":true,"pendiente":true},"deadline":"24"}'::jsonb;
$$;
create function private.valid_clinic_notifications(p_value jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare v_group text;v_key text;v_keys text[];
begin
 if jsonb_typeof(p_value) is distinct from 'object' then return false;end if;
 if p_value-array['reminderTime','channels','internal','confirmations','deadline']<>'{}'::jsonb
  or jsonb_typeof(p_value->'reminderTime') is distinct from 'string' or p_value->>'reminderTime' not in('48','24','4','1')
  or jsonb_typeof(p_value->'deadline') is distinct from 'string' or p_value->>'deadline' not in('48','24','12','6') then return false;end if;
 foreach v_group in array array['channels','internal','confirmations'] loop
  if jsonb_typeof(p_value->v_group) is distinct from 'object' then return false;end if;
  v_keys:=case v_group when 'channels' then array['email','whatsapp','staff'] when 'internal' then array['nueva','cancelada','paciente','resumen'] else array['pedir','whatsapp','pendiente'] end;
  if (p_value->v_group)-v_keys<>'{}'::jsonb then return false;end if;
  foreach v_key in array v_keys loop if jsonb_typeof(p_value->v_group->v_key) is distinct from 'boolean' then return false;end if;end loop;
 end loop;
 if (p_value->'confirmations'->>'pedir')::boolean then
  if not (p_value->'channels'->>'email')::boolean and not (p_value->'channels'->>'whatsapp')::boolean then return false;end if;
  if (p_value->'confirmations'->>'whatsapp')::boolean and not (p_value->'channels'->>'whatsapp')::boolean then return false;end if;
  if (p_value->>'deadline')::integer>(p_value->>'reminderTime')::integer then return false;end if;
 end if;
 return true;
end;$$;
revoke all on function private.default_clinic_notifications(),private.valid_clinic_notifications(jsonb) from public,anon;
grant execute on function private.default_clinic_notifications(),private.valid_clinic_notifications(jsonb) to authenticated;

create table public.clinic_notification_settings(
 clinic_id uuid primary key references public.clinics(id) on delete cascade,
 preferences jsonb not null check(private.valid_clinic_notifications(preferences)),
 revision integer not null check(revision>0),updated_by uuid references auth.users(id) on delete set null,
 updated_at timestamptz not null default clock_timestamp()
);
alter table public.clinic_notification_settings enable row level security;
revoke all on public.clinic_notification_settings from public,anon,authenticated;
grant select on public.clinic_notification_settings to authenticated;
create policy notification_settings_read on public.clinic_notification_settings for select to authenticated using(private.has_clinic_permission(clinic_id,'configuracion'));
create table public.clinic_notification_versions(
 clinic_id uuid not null references public.clinics(id) on delete cascade,revision integer not null,
 snapshot jsonb not null,recorded_by uuid references auth.users(id) on delete set null,
 recorded_at timestamptz not null default clock_timestamp(),primary key(clinic_id,revision)
);
alter table public.clinic_notification_versions enable row level security;
revoke all on public.clinic_notification_versions from public,anon,authenticated;
grant select on public.clinic_notification_versions to authenticated;
create policy notification_versions_read on public.clinic_notification_versions for select to authenticated using(private.has_clinic_permission(clinic_id,'configuracion'));

create function public.get_clinic_notification_settings(p_clinic_id uuid) returns setof public.clinic_notification_settings language plpgsql stable security invoker set search_path='' as $$
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'configuracion') then raise exception 'Notification settings access denied' using errcode='42501';end if;
 return query select * from public.clinic_notification_settings where clinic_id=p_clinic_id;
 if not found then return query select p_clinic_id,private.default_clinic_notifications(),0,null::uuid,null::timestamptz;end if;
end;$$;
create function public.save_clinic_notification_settings(p_clinic_id uuid,p_preferences jsonb,p_expected_revision integer) returns setof public.clinic_notification_settings language plpgsql security definer set search_path='' as $$
declare v_saved public.clinic_notification_settings;
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'configuracion') then raise exception 'Notification settings write denied' using errcode='42501';end if;
 if not private.valid_clinic_notifications(p_preferences) or p_expected_revision is null or p_expected_revision<0 then raise exception 'Invalid notification preferences' using errcode='22023';end if;
 -- Serialize creation, retries and concurrent configuration/role changes.
 perform 1 from public.clinics where id=p_clinic_id for update;
 if not found or not private.has_clinic_permission(p_clinic_id,'configuracion') then raise exception 'Clinic unavailable' using errcode='42501';end if;
 select * into v_saved from public.clinic_notification_settings where clinic_id=p_clinic_id for update;
 if found then
  if v_saved.preferences=p_preferences then return next v_saved;return;end if;
  if v_saved.revision<>p_expected_revision then raise exception 'Notification preferences changed; reload' using errcode='40001';end if;
  update public.clinic_notification_settings set preferences=p_preferences,revision=revision+1,updated_by=auth.uid(),updated_at=clock_timestamp() where clinic_id=p_clinic_id returning * into v_saved;
 else
  if p_expected_revision<>0 then raise exception 'Notification preferences unavailable; reload' using errcode='40001';end if;
  insert into public.clinic_notification_settings(clinic_id,preferences,revision,updated_by) values(p_clinic_id,p_preferences,1,auth.uid()) returning * into v_saved;
 end if;
 insert into public.clinic_notification_versions(clinic_id,revision,snapshot,recorded_by) values(p_clinic_id,v_saved.revision,v_saved.preferences,auth.uid());
 return next v_saved;
end;$$;
revoke all on function public.get_clinic_notification_settings(uuid),public.save_clinic_notification_settings(uuid,jsonb,integer) from public,anon;
grant execute on function public.get_clinic_notification_settings(uuid),public.save_clinic_notification_settings(uuid,jsonb,integer) to authenticated;
commit;
