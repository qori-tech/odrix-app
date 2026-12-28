-- Foundation only: no demonstration patients are copied to the database.
begin;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 160),
  phone text not null default '' check (char_length(phone) <= 40),
  created_at timestamptz not null default now()
);

create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 2 and 160),
  phone text not null default '' check (char_length(phone) <= 40),
  address text not null default '' check (char_length(address) <= 500),
  timezone text not null default 'America/Caracas',
  created_at timestamptz not null default now()
);
create index clinics_owner_idx on public.clinics(owner_id);

create table public.clinic_roles (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 3 and 80),
  permissions text[] not null default '{}'
    check (permissions <@ array['agenda','pacientes','tratamientos','equipo','pagos','bot','configuracion']::text[]),
  unique (clinic_id, id)
);
create unique index clinic_roles_name_idx on public.clinic_roles(clinic_id, lower(btrim(name)));

create table public.clinic_memberships (
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (clinic_id, user_id),
  foreign key (clinic_id, role_id) references public.clinic_roles(clinic_id, id) on delete restrict
);
create index clinic_memberships_user_idx on public.clinic_memberships(user_id, clinic_id);
create index clinic_memberships_role_idx on public.clinic_memberships(clinic_id, role_id);

-- Definer helpers avoid recursive membership policies. No user metadata is trusted.
create function private.is_clinic_owner(target_clinic uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.clinics c where c.id = target_clinic and c.owner_id = (select auth.uid()));
$$;
create function private.is_clinic_member(target_clinic uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.clinic_memberships m where m.clinic_id = target_clinic and m.user_id = (select auth.uid()))
    or private.is_clinic_owner(target_clinic);
$$;
create function private.has_clinic_permission(target_clinic uuid, permission_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_clinic_owner(target_clinic) or exists (
    select 1 from public.clinic_memberships m
    join public.clinic_roles r on r.clinic_id = m.clinic_id and r.id = m.role_id
    where m.clinic_id = target_clinic and m.user_id = (select auth.uid()) and permission_key = any(r.permissions)
  );
$$;
revoke all on function private.is_clinic_owner(uuid), private.is_clinic_member(uuid), private.has_clinic_permission(uuid,text) from public, anon;
grant execute on function private.is_clinic_owner(uuid), private.is_clinic_member(uuid), private.has_clinic_permission(uuid,text) to authenticated;

alter table public.profiles enable row level security;
alter table public.clinics enable row level security;
alter table public.clinic_roles enable row level security;
alter table public.clinic_memberships enable row level security;

revoke all on public.profiles, public.clinics, public.clinic_roles, public.clinic_memberships from public, anon, authenticated;
grant select on public.profiles, public.clinics, public.clinic_roles, public.clinic_memberships to authenticated;
grant insert (id, full_name, phone), update (full_name, phone) on public.profiles to authenticated;
grant update (name, phone, address, timezone) on public.clinics to authenticated;
grant insert (clinic_id, name, permissions), update (name, permissions), delete on public.clinic_roles to authenticated;
grant insert (clinic_id, user_id, role_id), update (role_id), delete on public.clinic_memberships to authenticated;

create policy profiles_read_self on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_insert_self on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_update_self on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy clinics_read_member on public.clinics for select to authenticated using (private.is_clinic_member(id));
create policy clinics_update_settings on public.clinics for update to authenticated
  using (private.has_clinic_permission(id, 'configuracion')) with check (private.has_clinic_permission(id, 'configuracion'));
create policy roles_read_member on public.clinic_roles for select to authenticated using (private.is_clinic_member(clinic_id));
create policy roles_insert_owner on public.clinic_roles for insert to authenticated with check (private.is_clinic_owner(clinic_id));
create policy roles_update_owner on public.clinic_roles for update to authenticated
  using (private.is_clinic_owner(clinic_id)) with check (private.is_clinic_owner(clinic_id));
create policy roles_delete_owner on public.clinic_roles for delete to authenticated using (private.is_clinic_owner(clinic_id));
create policy memberships_read_member on public.clinic_memberships for select to authenticated using (private.is_clinic_member(clinic_id));
-- Owner membership cannot be altered or removed through the client.
create policy memberships_insert_owner on public.clinic_memberships for insert to authenticated with check (
  private.is_clinic_owner(clinic_id) and user_id <> (select auth.uid())
);
create policy memberships_update_owner on public.clinic_memberships for update to authenticated
  using (private.is_clinic_owner(clinic_id) and user_id <> (select auth.uid()))
  with check (private.is_clinic_owner(clinic_id) and user_id <> (select auth.uid()));
create policy memberships_delete_owner on public.clinic_memberships for delete to authenticated
  using (private.is_clinic_owner(clinic_id) and user_id <> (select auth.uid()));

-- Single transaction creates the clinic, default roles and its owner membership.
-- Caller cannot choose owner_id, elevate another user, or supply role permissions.
create function public.create_clinic(clinic_name text, clinic_timezone text default 'America/Caracas')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  new_clinic uuid;
  admin_role uuid;
begin
  if caller is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
    raise exception 'Sign in with a registered account' using errcode = '42501';
  end if;
  if clinic_name is null or char_length(btrim(clinic_name)) not between 2 and 160 then
    raise exception 'Invalid clinic name' using errcode = '22023';
  end if;
  if clinic_timezone is null or not exists(select 1 from pg_catalog.pg_timezone_names where name = clinic_timezone) then
    raise exception 'Invalid timezone' using errcode = '22023';
  end if;
  -- Serialize repeated submissions for this owner; return their existing clinic.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(caller::text, 0));
  select id into new_clinic from public.clinics where owner_id = caller order by created_at, id limit 1;
  if new_clinic is not null then return new_clinic; end if;
  insert into public.profiles(id) values(caller) on conflict(id) do nothing;
  insert into public.clinics(owner_id, name, timezone) values(caller, btrim(clinic_name), clinic_timezone) returning id into new_clinic;
  insert into public.clinic_roles(clinic_id, name, permissions)
    values(new_clinic, 'Administrador', array['agenda','pacientes','tratamientos','equipo','pagos','bot','configuracion']) returning id into admin_role;
  insert into public.clinic_roles(clinic_id, name, permissions) values
    (new_clinic, 'Odontólogo', array['agenda','pacientes','tratamientos']),
    (new_clinic, 'Recepción', array['agenda','pacientes','pagos']),
    (new_clinic, 'Asistente', array['agenda']);
  insert into public.clinic_memberships(clinic_id, user_id, role_id) values(new_clinic, caller, admin_role);
  return new_clinic;
end;
$$;
revoke all on function public.create_clinic(text,text) from public, anon;
grant execute on function public.create_clinic(text,text) to authenticated;

commit;
