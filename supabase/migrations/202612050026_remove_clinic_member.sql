begin;
do $$begin if to_regclass('public.clinic_team_invitations') is null then raise exception 'Apply migration 025 before 026';end if;end;$$;
create or replace function public.list_clinic_team(p_clinic_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not private.is_clinic_member(p_clinic_id) then raise exception 'Team access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('user_id',m.user_id,'clinic_id',m.clinic_id,'name',coalesce(t.name,nullif(btrim(p.full_name),''),'Miembro '||left(m.user_id::text,8)),
 'membership_created_at',m.created_at,'access_revision',m.access_revision,'specialty',coalesce(t.specialty,'Sin especialidad'),'email',coalesce(t.email,u.email,''),'phone',coalesce(t.phone,''),'availability',coalesce(t.availability,'ausente'),'can_attend',coalesce(t.can_attend,false),'revision',coalesce(t.revision,0),'role_id',m.role_id,'is_owner',m.user_id=c.owner_id) order by coalesce(t.name,p.full_name),m.user_id),'[]') into result
 from public.clinic_memberships m join public.clinics c on c.id=m.clinic_id join auth.users u on u.id=m.user_id left join public.clinic_team t on t.clinic_id=m.clinic_id and t.user_id=m.user_id left join public.profiles p on p.id=m.user_id where m.clinic_id=p_clinic_id;
 return result;
end;$$;

-- An appointment records historical professional identity, not current access.
-- New/rescheduled appointments still require an attending clinic_team member in save_clinic_appointment.
alter table public.clinic_appointments drop constraint clinic_appointments_clinic_id_dentist_id_fkey;
alter table public.clinic_appointments add constraint clinic_appointments_dentist_account_fkey foreign key(dentist_id) references auth.users(id) on delete restrict;
alter table public.clinic_access_events drop constraint clinic_access_events_action_check;
alter table public.clinic_access_events add constraint clinic_access_events_action_check check(action in('role_created','role_updated','role_assigned','member_removed'));

create function public.remove_clinic_member(p_clinic_id uuid,p_user_id uuid,p_membership_created_at timestamptz,p_expected_access_revision integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare membership public.clinic_memberships;directory public.clinic_team;target_email text;
begin
 if auth.uid() is null or not private.is_clinic_owner(p_clinic_id) or p_user_id is null or p_user_id=auth.uid() then raise exception 'Only owner may remove another member' using errcode='42501';end if;
 perform 1 from public.clinics where id=p_clinic_id for update;
 if exists(select 1 from public.clinics where id=p_clinic_id and owner_id=p_user_id) then raise exception 'Owner is protected' using errcode='42501';end if;
 if p_membership_created_at is null or p_expected_access_revision is null or p_expected_access_revision<1 then raise exception 'Reload membership before removal' using errcode='22023';end if;
 select * into membership from public.clinic_memberships where clinic_id=p_clinic_id and user_id=p_user_id for update;
 if not found then return p_user_id;end if;
 if membership.created_at<>p_membership_created_at or membership.access_revision<>p_expected_access_revision then raise exception 'Membership changed; reload' using errcode='40001';end if;
 select * into directory from public.clinic_team where clinic_id=p_clinic_id and user_id=p_user_id;
 select email into target_email from auth.users where id=p_user_id;
 -- Invalidate unaccepted invitations that could otherwise immediately restore access.
 update public.clinic_team_invitations set status='revoked' where clinic_id=p_clinic_id and email=lower(target_email) and status='pending';
 insert into public.clinic_access_events(clinic_id,action,target_id,snapshot,recorded_by)
 values(p_clinic_id,'member_removed',p_user_id,jsonb_build_object('membership',to_jsonb(membership),'team',to_jsonb(directory)),auth.uid());
 delete from public.clinic_memberships where clinic_id=p_clinic_id and user_id=p_user_id;
 -- Team directory/request rows cascade. Patients, sessions, payments and appointments remain intact.
 return p_user_id;
end;$$;
revoke all on function public.remove_clinic_member(uuid,uuid,timestamptz,integer) from public,anon;
grant execute on function public.remove_clinic_member(uuid,uuid,timestamptz,integer) to authenticated;
commit;
