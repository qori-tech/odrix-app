begin;
alter table public.clinic_roles add column description text not null default '' check(char_length(description)<=160),add column revision integer not null default 1 check(revision>0);
alter table public.clinic_memberships add column access_revision integer not null default 1 check(access_revision>0);
-- Access changes must go through the audited RPCs. create_clinic remains a definer transaction.
revoke insert(clinic_id,name,permissions),update(name,permissions),delete on public.clinic_roles from authenticated;
revoke insert(clinic_id,user_id,role_id),update(role_id),delete on public.clinic_memberships from authenticated;
create table public.clinic_access_events(
 id uuid primary key default gen_random_uuid(),clinic_id uuid not null references public.clinics(id) on delete cascade,
 action text not null check(action in('role_created','role_updated','role_assigned')),
 target_id uuid not null,snapshot jsonb not null,recorded_by uuid references auth.users(id) on delete set null,recorded_at timestamptz not null default clock_timestamp()
);
alter table public.clinic_access_events enable row level security;
revoke all on public.clinic_access_events from public,anon,authenticated;
grant select on public.clinic_access_events to authenticated;
create policy clinic_access_events_read on public.clinic_access_events for select to authenticated using(private.is_clinic_owner(clinic_id));
create function public.get_clinic_roles(p_clinic_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare owner_user uuid;result jsonb;
begin
 if auth.uid() is null or not private.is_clinic_member(p_clinic_id) then raise exception 'Role access denied' using errcode='42501';end if;
 select owner_id into owner_user from public.clinics where id=p_clinic_id;
 select jsonb_build_object(
 'roles',coalesce((select jsonb_agg(to_jsonb(r)||jsonb_build_object('protected',exists(select 1 from public.clinic_memberships m where m.clinic_id=p_clinic_id and m.user_id=owner_user and m.role_id=r.id)) order by r.name,r.id) from public.clinic_roles r where r.clinic_id=p_clinic_id),'[]'),
 'members',coalesce((select jsonb_agg(jsonb_build_object('id',m.user_id,'name',coalesce(nullif(btrim(p.full_name),''),case when m.user_id=owner_user then 'Propietario' else 'Miembro '||left(m.user_id::text,8) end),'role_id',m.role_id,'revision',m.access_revision,'is_owner',m.user_id=owner_user) order by m.created_at,m.user_id) from public.clinic_memberships m left join public.profiles p on p.id=m.user_id where m.clinic_id=p_clinic_id),'[]')) into result;
 return result;
end;$$;
create function public.save_clinic_role(p_clinic_id uuid,p_id uuid,p_name text,p_description text,p_permissions text[],p_expected_revision integer)
 returns public.clinic_roles language plpgsql security definer set search_path='' as $$
declare saved public.clinic_roles;clean_name text;clean_permissions text[];event_name text;
begin
 if auth.uid() is null or not private.is_clinic_owner(p_clinic_id) then raise exception 'Only owner may manage roles' using errcode='42501';end if;
 clean_name:=btrim(regexp_replace(p_name,'\s+',' ','g'));
 if p_id is null or clean_name is null or char_length(clean_name) not between 3 and 60 or p_description is null or char_length(btrim(p_description))>160 or p_expected_revision is null or p_expected_revision<0
 or p_permissions is null or array_position(p_permissions,null) is not null or not(p_permissions <@ array['agenda','pacientes','tratamientos','equipo','pagos','bot','configuracion']::text[]) then raise exception 'Invalid role' using errcode='22023';end if;
 select coalesce(array_agg(distinct permission order by permission),'{}') into clean_permissions from unnest(p_permissions) permission;
 perform 1 from public.clinics where id=p_clinic_id for update;
 select * into saved from public.clinic_roles where id=p_id for update;
 if found then
  if saved.clinic_id<>p_clinic_id or exists(select 1 from public.clinic_memberships m where m.clinic_id=p_clinic_id and m.user_id=auth.uid() and m.role_id=p_id) then raise exception 'Protected role' using errcode='42501';end if;
  if saved.revision<>p_expected_revision then
   if saved.name=clean_name and saved.description=btrim(p_description) and saved.permissions @> clean_permissions and saved.permissions <@ clean_permissions then return saved;end if;
   raise exception 'Role changed; reload' using errcode='40001';
  end if;
  if saved.name=clean_name and saved.description=btrim(p_description) and saved.permissions @> clean_permissions and saved.permissions <@ clean_permissions then return saved;end if;
 else
  if p_expected_revision<>0 then raise exception 'Role unavailable' using errcode='40001';end if;
 end if;
 if exists(select 1 from public.clinic_roles r where r.clinic_id=p_clinic_id and r.id<>p_id and private.service_name_key(regexp_replace(r.name,'\s+',' ','g'))=private.service_name_key(clean_name)) then raise exception 'Duplicate role name' using errcode='23505';end if;
 if saved.id is null then
  insert into public.clinic_roles(id,clinic_id,name,description,permissions) values(p_id,p_clinic_id,clean_name,btrim(p_description),clean_permissions) returning * into saved;event_name:='role_created';
 else
  update public.clinic_roles set name=clean_name,description=btrim(p_description),permissions=clean_permissions,revision=revision+1 where id=p_id returning * into saved;event_name:='role_updated';
 end if;
 insert into public.clinic_access_events(clinic_id,action,target_id,snapshot,recorded_by) values(p_clinic_id,event_name,p_id,to_jsonb(saved),auth.uid());return saved;
end;$$;
create function public.assign_clinic_role(p_clinic_id uuid,p_user_id uuid,p_role_id uuid,p_expected_revision integer)
 returns public.clinic_memberships language plpgsql security definer set search_path='' as $$
declare saved public.clinic_memberships;
begin
 if auth.uid() is null or not private.is_clinic_owner(p_clinic_id) or p_user_id=auth.uid() then raise exception 'Protected membership' using errcode='42501';end if;
 perform 1 from public.clinics where id=p_clinic_id for update;
 if not exists(select 1 from public.clinic_roles where clinic_id=p_clinic_id and id=p_role_id) then raise exception 'Invalid clinic role' using errcode='22023';end if;
 select * into saved from public.clinic_memberships where clinic_id=p_clinic_id and user_id=p_user_id for update;
 if not found then raise exception 'Member unavailable' using errcode='42501';end if;
 if p_expected_revision is null or p_expected_revision<1 then raise exception 'Invalid access revision' using errcode='22023';end if;
 if saved.role_id=p_role_id then return saved;end if;
 if saved.access_revision<>p_expected_revision then raise exception 'Membership changed; reload' using errcode='40001';end if;
 update public.clinic_memberships set role_id=p_role_id,access_revision=access_revision+1 where clinic_id=p_clinic_id and user_id=p_user_id returning * into saved;
 insert into public.clinic_access_events(clinic_id,action,target_id,snapshot,recorded_by) values(p_clinic_id,'role_assigned',p_user_id,to_jsonb(saved),auth.uid());return saved;
end;$$;
revoke all on function public.get_clinic_roles(uuid),public.save_clinic_role(uuid,uuid,text,text,text[],integer),public.assign_clinic_role(uuid,uuid,uuid,integer) from public,anon;
grant execute on function public.get_clinic_roles(uuid),public.save_clinic_role(uuid,uuid,text,text,text[],integer),public.assign_clinic_role(uuid,uuid,uuid,integer) to authenticated;
commit;
