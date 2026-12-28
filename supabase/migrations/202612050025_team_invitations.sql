begin;
create table public.clinic_team_invitations (
 id uuid primary key default gen_random_uuid(), clinic_id uuid not null references public.clinics(id) on delete cascade,
 request_id uuid not null, email text not null, role_id uuid not null, name text not null, specialty text not null,
 phone text not null, availability text not null, can_attend boolean not null,
 invited_by uuid not null references auth.users(id), created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '7 days',
 status text not null default 'pending' check(status in ('pending','accepted','revoked')),
 delivery text not null default 'sending' check(delivery in ('sending','sent','failed','existing_account')),
 dispatched_at timestamptz not null default now(), accepted_by uuid references auth.users(id),
 unique(clinic_id,request_id), foreign key(clinic_id,role_id) references public.clinic_roles(clinic_id,id) on delete cascade
);
create unique index one_pending_clinic_invitation on public.clinic_team_invitations(clinic_id,email) where status='pending';
alter table public.clinic_team_invitations enable row level security;
revoke all on public.clinic_team_invitations from public,anon,authenticated;
grant select on public.clinic_team_invitations to authenticated;
create policy owner_read_invitations on public.clinic_team_invitations for select to authenticated using(private.is_clinic_owner(clinic_id));

create function public.prepare_team_invitation(p_clinic_id uuid,p_request_id uuid,p_email text,p_role_id uuid,p_name text,p_specialty text,p_phone text,p_availability text,p_can_attend boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.clinic_team_invitations; clean_email text:=lower(btrim(p_email));
begin
 if auth.uid() is null or not private.is_clinic_owner(p_clinic_id) then raise exception 'Owner required' using errcode='42501';end if;
 perform private.validate_team_data(p_name,p_specialty,p_phone,p_availability,p_can_attend);
 if p_request_id is null or clean_email is null or char_length(clean_email)>254 or clean_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Invalid invitation' using errcode='22023';end if;
 perform 1 from public.clinics where id=p_clinic_id for update;
 if not exists(select 1 from public.clinic_roles where clinic_id=p_clinic_id and id=p_role_id) then raise exception 'Invalid role' using errcode='22023';end if;
 select * into v from public.clinic_team_invitations where clinic_id=p_clinic_id and request_id=p_request_id for update;
 if found then
  if (v.email,v.role_id,v.name,v.specialty,v.phone,v.availability,v.can_attend) is distinct from (clean_email,p_role_id,btrim(regexp_replace(p_name,'\s+',' ','g')),btrim(p_specialty),btrim(p_phone),p_availability,p_can_attend) then raise exception 'Invitation changed' using errcode='40001';end if;
  if v.status<>'pending' or v.expires_at<=now() then raise exception 'Invitation no longer pending' using errcode='22023';end if;
  if v.delivery='sent' or (v.delivery='sending' and v.dispatched_at>now()-interval '2 minutes') then return to_jsonb(v)||jsonb_build_object('should_send',false);end if;
  update public.clinic_team_invitations set delivery='sending',dispatched_at=now() where id=v.id returning * into v;
 else
  if (select count(*) from public.clinic_team_invitations where clinic_id=p_clinic_id and created_at>now()-interval '1 day')>=30 then raise exception 'Invitation daily limit' using errcode='P0025';end if;
  update public.clinic_team_invitations set status='revoked' where clinic_id=p_clinic_id and email=clean_email and status='pending' and expires_at<=now();
  insert into public.clinic_team_invitations(clinic_id,request_id,email,role_id,name,specialty,phone,availability,can_attend,invited_by)
  values(p_clinic_id,p_request_id,clean_email,p_role_id,btrim(regexp_replace(p_name,'\s+',' ','g')),btrim(p_specialty),btrim(p_phone),p_availability,p_can_attend,auth.uid()) returning * into v;
 end if;
 return to_jsonb(v)||jsonb_build_object('should_send',true);
end;$$;

create function public.finish_team_invitation_delivery(p_id uuid,p_dispatched_at timestamptz,p_delivery text) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_delivery not in ('sent','failed','existing_account') then raise exception 'Invalid delivery' using errcode='22023';end if;
 update public.clinic_team_invitations set delivery=p_delivery where id=p_id and dispatched_at=p_dispatched_at and delivery='sending';
end;$$;
revoke all on function public.finish_team_invitation_delivery(uuid,timestamptz,text) from public,anon,authenticated;
grant execute on function public.finish_team_invitation_delivery(uuid,timestamptz,text) to service_role;

create function public.revoke_team_invitation(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.clinic_team_invitations i where i.id=p_id and private.is_clinic_owner(i.clinic_id)) then raise exception 'Owner required' using errcode='42501';end if;
 update public.clinic_team_invitations set status='revoked' where id=p_id and status='pending';
end;$$;

create function public.get_my_team_invitation(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 select jsonb_build_object('id',i.id,'clinic',c.name,'role',r.name,'email',i.email,'status',i.status,'expired',i.expires_at<=now()) into result
 from public.clinic_team_invitations i join public.clinics c on c.id=i.clinic_id join public.clinic_roles r on r.clinic_id=i.clinic_id and r.id=i.role_id
 join auth.users u on u.id=auth.uid() and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false) and lower(u.email)=i.email
 where i.id=p_id;
 if result is null then raise exception 'Invitation unavailable for account' using errcode='42501';end if;
 return result;
end;$$;

create function public.accept_team_invitation(p_id uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare v public.clinic_team_invitations; caller uuid:=auth.uid();
begin
 -- Same clinic lock order as owner operations. Revocation is rechecked under the row lock.
 perform 1 from public.clinics c join public.clinic_team_invitations i on i.clinic_id=c.id where i.id=p_id for update of c;
 select * into v from public.clinic_team_invitations where id=p_id for update;
 if not found or caller is null or not exists(select 1 from auth.users u where u.id=caller and lower(u.email)=v.email and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)) then raise exception 'Invitation account mismatch' using errcode='42501';end if;
 if v.status='accepted' and v.accepted_by=caller then return v.clinic_id;end if;
 if v.status<>'pending' or v.expires_at<=now() or not exists(select 1 from public.clinics c where c.id=v.clinic_id and c.owner_id=v.invited_by) then raise exception 'Invitation expired or revoked' using errcode='22023';end if;
 if not exists(select 1 from public.clinic_memberships where clinic_id=v.clinic_id and user_id=caller) then
  insert into public.clinic_memberships(clinic_id,user_id,role_id) values(v.clinic_id,caller,v.role_id);
  insert into public.clinic_team(clinic_id,user_id,name,specialty,email,phone,availability,can_attend,updated_by) values(v.clinic_id,caller,v.name,v.specialty,v.email,v.phone,v.availability,v.can_attend,caller);
  insert into public.clinic_team_events(clinic_id,user_id,action,snapshot,recorded_by) values(v.clinic_id,caller,'member_added',jsonb_build_object('invitation_id',v.id,'role_id',v.role_id),caller);
 end if;
 update public.clinic_team_invitations set status='accepted',accepted_by=caller where id=p_id;
 return v.clinic_id;
end;$$;
revoke all on function public.prepare_team_invitation(uuid,uuid,text,uuid,text,text,text,text,boolean),public.revoke_team_invitation(uuid),public.get_my_team_invitation(uuid),public.accept_team_invitation(uuid) from public,anon;
grant execute on function public.prepare_team_invitation(uuid,uuid,text,uuid,text,text,text,text,boolean),public.revoke_team_invitation(uuid),public.get_my_team_invitation(uuid),public.accept_team_invitation(uuid) to authenticated;
commit;
