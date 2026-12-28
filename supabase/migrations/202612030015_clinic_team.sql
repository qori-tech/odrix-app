begin;
create table public.clinic_team(
 clinic_id uuid not null,user_id uuid not null,name text not null check(char_length(name) between 3 and 120),specialty text not null check(char_length(specialty) between 1 and 120),
 email text not null check(char_length(email)<=254),phone text not null default '' check(char_length(phone)<=40),
 availability text not null default 'ausente' check(availability in('disponible','consulta','ausente')),can_attend boolean not null default false,
 revision integer not null default 1 check(revision>0),updated_at timestamptz not null default clock_timestamp(),updated_by uuid references auth.users(id) on delete set null,
 primary key(clinic_id,user_id),foreign key(clinic_id,user_id) references public.clinic_memberships(clinic_id,user_id) on delete cascade
);
alter table public.clinic_team enable row level security;
revoke all on public.clinic_team from public,anon,authenticated;grant select on public.clinic_team to authenticated;
create policy clinic_team_read on public.clinic_team for select to authenticated using(private.is_clinic_member(clinic_id));
insert into public.clinic_team(clinic_id,user_id,name,specialty,email,phone)
 select m.clinic_id,m.user_id,left(coalesce(nullif(btrim(p.full_name),''),'Miembro '||left(m.user_id::text,8)),120),'Sin especialidad',coalesce(u.email,''),coalesce(p.phone,'')
 from public.clinic_memberships m join auth.users u on u.id=m.user_id left join public.profiles p on p.id=m.user_id;
create table public.clinic_team_requests(clinic_id uuid not null,request_id uuid not null,user_id uuid not null,payload jsonb not null,primary key(clinic_id,request_id),foreign key(clinic_id,user_id) references public.clinic_memberships(clinic_id,user_id) on delete cascade);
alter table public.clinic_team_requests enable row level security;revoke all on public.clinic_team_requests from public,anon,authenticated;
create table public.clinic_team_events(id uuid primary key default gen_random_uuid(),clinic_id uuid not null references public.clinics(id) on delete cascade,user_id uuid not null,action text not null check(action in('member_added','member_updated')),snapshot jsonb not null,recorded_by uuid references auth.users(id) on delete set null,recorded_at timestamptz not null default clock_timestamp());
alter table public.clinic_team_events enable row level security;revoke all on public.clinic_team_events from public,anon,authenticated;grant select on public.clinic_team_events to authenticated;
create policy clinic_team_events_read on public.clinic_team_events for select to authenticated using(private.has_clinic_permission(clinic_id,'equipo'));
create function private.validate_team_data(p_name text,p_specialty text,p_phone text,p_availability text,p_can_attend boolean) returns void language plpgsql immutable set search_path='' as $$
begin
 if p_name is null or char_length(btrim(regexp_replace(p_name,'\s+',' ','g'))) not between 3 and 120 or p_specialty is null or char_length(btrim(p_specialty)) not between 1 and 120 or p_phone is null or char_length(btrim(p_phone))>40 or p_availability is null or p_availability not in('disponible','consulta','ausente') or p_can_attend is null then raise exception 'Invalid team data' using errcode='22023';end if;
 if btrim(p_phone)<>'' and (p_phone !~ '^[+0-9 ().-]+$' or char_length(regexp_replace(p_phone,'[^0-9]','','g')) not between 7 and 15) then raise exception 'Invalid team phone' using errcode='22023';end if;
end;$$;
revoke all on function private.validate_team_data(text,text,text,text,boolean) from public,anon,authenticated;
create function public.list_clinic_team(p_clinic_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not private.is_clinic_member(p_clinic_id) then raise exception 'Team access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('user_id',m.user_id,'clinic_id',m.clinic_id,'name',coalesce(t.name,nullif(btrim(p.full_name),''),'Miembro '||left(m.user_id::text,8)),
 'specialty',coalesce(t.specialty,'Sin especialidad'),'email',coalesce(t.email,u.email,''),'phone',coalesce(t.phone,''),'availability',coalesce(t.availability,'ausente'),'can_attend',coalesce(t.can_attend,false),'revision',coalesce(t.revision,0),'role_id',m.role_id,'is_owner',m.user_id=c.owner_id) order by coalesce(t.name,p.full_name),m.user_id),'[]') into result
 from public.clinic_memberships m join public.clinics c on c.id=m.clinic_id join auth.users u on u.id=m.user_id left join public.clinic_team t on t.clinic_id=m.clinic_id and t.user_id=m.user_id left join public.profiles p on p.id=m.user_id where m.clinic_id=p_clinic_id;
 return result;
end;$$;
create function public.add_clinic_member(p_clinic_id uuid,p_request_id uuid,p_email text,p_role_id uuid,p_name text,p_specialty text,p_phone text,p_availability text,p_can_attend boolean)
 returns public.clinic_team language plpgsql security definer set search_path='' as $$
declare target uuid;count_users integer;body jsonb;request public.clinic_team_requests;saved public.clinic_team;
begin
 if auth.uid() is null or not private.is_clinic_owner(p_clinic_id) then raise exception 'Only owner may add accounts' using errcode='42501';end if;
 perform private.validate_team_data(p_name,p_specialty,p_phone,p_availability,p_can_attend);
 if p_request_id is null or p_email is null or char_length(btrim(p_email))>254 or btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Invalid registered email' using errcode='22023';end if;
 body:=jsonb_build_object('email',lower(btrim(p_email)),'role_id',p_role_id,'name',btrim(regexp_replace(p_name,'\s+',' ','g')),'specialty',btrim(p_specialty),'phone',btrim(p_phone),'availability',p_availability,'can_attend',p_can_attend);
 perform 1 from public.clinics where id=p_clinic_id for update;
 select * into request from public.clinic_team_requests where clinic_id=p_clinic_id and request_id=p_request_id;
 if found then
  if request.payload<>body then raise exception 'Request already committed; reload team' using errcode='40001';end if;
  select * into saved from public.clinic_team where clinic_id=p_clinic_id and user_id=request.user_id;return saved;
 end if;
 if not exists(select 1 from public.clinic_roles where clinic_id=p_clinic_id and id=p_role_id) then raise exception 'Invalid clinic role' using errcode='22023';end if;
 select count(*) into count_users from auth.users where lower(email)=lower(btrim(p_email)) and email_confirmed_at is not null and not coalesce(is_anonymous,false);
 if count_users<>1 then raise exception 'Registered confirmed account unavailable' using errcode='P0015';end if;
 select id into target from auth.users where lower(email)=lower(btrim(p_email)) and email_confirmed_at is not null and not coalesce(is_anonymous,false);
 if exists(select 1 from public.clinic_memberships where clinic_id=p_clinic_id and user_id=target) or target=auth.uid() then raise exception 'Already a clinic member' using errcode='23505';end if;
 insert into public.clinic_memberships(clinic_id,user_id,role_id) values(p_clinic_id,target,p_role_id);
 insert into public.clinic_team(clinic_id,user_id,name,specialty,email,phone,availability,can_attend,updated_by) values(p_clinic_id,target,body->>'name',btrim(p_specialty),lower(btrim(p_email)),btrim(p_phone),p_availability,p_can_attend,auth.uid()) returning * into saved;
 insert into public.clinic_team_requests values(p_clinic_id,p_request_id,target,body);
 insert into public.clinic_team_events(clinic_id,user_id,action,snapshot,recorded_by) values(p_clinic_id,target,'member_added',to_jsonb(saved)||jsonb_build_object('role_id',p_role_id),auth.uid());return saved;
end;$$;
create function public.save_clinic_member(p_clinic_id uuid,p_user_id uuid,p_name text,p_specialty text,p_phone text,p_availability text,p_can_attend boolean,p_expected_revision integer)
 returns public.clinic_team language plpgsql security definer set search_path='' as $$
declare saved public.clinic_team;clean_name text;
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'equipo') or (exists(select 1 from public.clinics where id=p_clinic_id and owner_id=p_user_id) and not private.is_clinic_owner(p_clinic_id)) then raise exception 'Team write denied' using errcode='42501';end if;
 perform private.validate_team_data(p_name,p_specialty,p_phone,p_availability,p_can_attend);clean_name:=btrim(regexp_replace(p_name,'\s+',' ','g'));
 if p_expected_revision is null or p_expected_revision<0 then raise exception 'Invalid team revision' using errcode='22023';end if;
 perform 1 from public.clinics where id=p_clinic_id for update;
 if not exists(select 1 from public.clinic_memberships where clinic_id=p_clinic_id and user_id=p_user_id) then raise exception 'Member unavailable' using errcode='42501';end if;
 select * into saved from public.clinic_team where clinic_id=p_clinic_id and user_id=p_user_id for update;
 if found then
  if saved.name=clean_name and saved.specialty=btrim(p_specialty) and saved.phone=btrim(p_phone) and saved.availability=p_availability and saved.can_attend=p_can_attend then return saved;end if;
  if saved.revision<>p_expected_revision then raise exception 'Team member changed; reload' using errcode='40001';end if;
  update public.clinic_team set name=clean_name,specialty=btrim(p_specialty),phone=btrim(p_phone),availability=p_availability,can_attend=p_can_attend,revision=revision+1,updated_at=clock_timestamp(),updated_by=auth.uid() where clinic_id=p_clinic_id and user_id=p_user_id returning * into saved;
 else
  if p_expected_revision<>0 then raise exception 'Team member changed; reload' using errcode='40001';end if;
  insert into public.clinic_team(clinic_id,user_id,name,specialty,email,phone,availability,can_attend,updated_by) values(p_clinic_id,p_user_id,clean_name,btrim(p_specialty),coalesce((select email from auth.users where id=p_user_id),''),btrim(p_phone),p_availability,p_can_attend,auth.uid()) returning * into saved;
 end if;
 insert into public.clinic_team_events(clinic_id,user_id,action,snapshot,recorded_by) values(p_clinic_id,p_user_id,'member_updated',to_jsonb(saved),auth.uid());return saved;
end;$$;
revoke all on function public.list_clinic_team(uuid),public.add_clinic_member(uuid,uuid,text,uuid,text,text,text,text,boolean),public.save_clinic_member(uuid,uuid,text,text,text,text,boolean,integer) from public,anon;
grant execute on function public.list_clinic_team(uuid),public.add_clinic_member(uuid,uuid,text,uuid,text,text,text,text,boolean),public.save_clinic_member(uuid,uuid,text,text,text,text,boolean,integer) to authenticated;
commit;
