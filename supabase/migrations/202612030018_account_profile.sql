begin;
create function private.valid_account_avatar(p_name text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{32}\.(png|jpg|webp)$',false);
$$;
create function private.owns_account_avatar(p_name text) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and private.valid_account_avatar(p_name) and split_part(p_name,'/',1)=auth.uid()::text;
$$;
revoke all on function private.valid_account_avatar(text),private.owns_account_avatar(text) from public,anon;
grant execute on function private.valid_account_avatar(text),private.owns_account_avatar(text) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('nego-account-avatars','nego-account-avatars',false,5242880,array['image/png','image/jpeg','image/webp']) on conflict(id) do nothing;
do $$begin if not exists(select 1 from storage.buckets where id='nego-account-avatars' and not public and file_size_limit=5242880 and allowed_mime_types @> array['image/png','image/jpeg','image/webp'] and allowed_mime_types <@ array['image/png','image/jpeg','image/webp']) then raise exception 'Incompatible account avatar bucket';end if;end;$$;
create policy account_avatar_read on storage.objects for select to authenticated using(bucket_id='nego-account-avatars' and private.owns_account_avatar(name));
create policy account_avatar_insert on storage.objects for insert to authenticated with check(bucket_id='nego-account-avatars' and private.owns_account_avatar(name));
create policy account_avatar_guard_read on storage.objects as restrictive for select to authenticated using(bucket_id<>'nego-account-avatars' or private.owns_account_avatar(name));
create policy account_avatar_guard_insert on storage.objects as restrictive for insert to authenticated with check(bucket_id<>'nego-account-avatars' or private.owns_account_avatar(name));
create policy account_avatar_guard_update on storage.objects as restrictive for update to authenticated using(bucket_id<>'nego-account-avatars') with check(bucket_id<>'nego-account-avatars');
create policy account_avatar_guard_delete on storage.objects as restrictive for delete to authenticated using(bucket_id<>'nego-account-avatars');
create policy account_avatar_guard_anon on storage.objects as restrictive for all to anon using(bucket_id<>'nego-account-avatars') with check(bucket_id<>'nego-account-avatars');
alter table public.profiles add column account_theme text not null default 'light' check(account_theme in('light','dark','system')),
 add column account_notifications jsonb not null default '{"citas":true,"agenda":true,"pacientes":false,"equipo":true}',
 add column avatar_path text check(avatar_path is null or private.valid_account_avatar(avatar_path)),
 add column account_revision integer not null default 1 check(account_revision>0),add column account_updated_at timestamptz not null default clock_timestamp();
revoke insert(id,full_name,phone),update(full_name,phone) on public.profiles from authenticated;
create function public.get_my_account() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid();v_auth auth.users;v_profile public.profiles;v_name text;
begin
 if v_user is null then raise exception 'Account authentication required' using errcode='42501';end if;
 select * into v_auth from auth.users where id=v_user;
 if not found then raise exception 'Account unavailable' using errcode='42501';end if;
 select * into v_profile from public.profiles where id=v_user;
 v_name:=left(coalesce(nullif(btrim(v_profile.full_name),''),nullif(btrim(v_auth.raw_user_meta_data->>'full_name'),''),nullif(btrim(v_auth.raw_user_meta_data->>'name'),''),nullif(split_part(v_auth.email,'@',1),''),'Mi cuenta'),160);
 return jsonb_build_object('id',v_user,'full_name',v_name,'email',coalesce(v_auth.email,''),'phone',coalesce(v_profile.phone,v_auth.phone,''),'account_theme',coalesce(v_profile.account_theme,'light'),'account_notifications',coalesce(v_profile.account_notifications,'{"citas":true,"agenda":true,"pacientes":false,"equipo":true}'::jsonb),'avatar_path',v_profile.avatar_path,'account_revision',coalesce(v_profile.account_revision,0));
end;$$;
create function public.save_my_account(p_name text,p_phone text,p_theme text,p_notifications jsonb,p_avatar text,p_expected_revision integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid();v_saved public.profiles;v_name text;v_key text;v_mime text;
begin
 if v_user is null or not exists(select 1 from auth.users where id=v_user) then raise exception 'Account authentication required' using errcode='42501';end if;
 v_name:=btrim(regexp_replace(p_name,'\s+',' ','g'));
 if v_name is null or char_length(v_name) not between 3 and 160 or p_phone is null or char_length(btrim(p_phone))>40 or p_theme is null or p_theme not in('light','dark','system') or p_expected_revision is null or p_expected_revision<0 then raise exception 'Invalid account fields' using errcode='22023';end if;
 if btrim(p_phone)<>'' and (btrim(p_phone) !~ '^[+0-9 ().-]+$' or char_length(regexp_replace(p_phone,'[^0-9]','','g')) not between 7 and 15) then raise exception 'Invalid account phone' using errcode='22023';end if;
 if p_notifications is null or jsonb_typeof(p_notifications)<>'object' or p_notifications-'citas'-'agenda'-'pacientes'-'equipo'<>'{}'::jsonb then raise exception 'Invalid personal preferences' using errcode='22023';end if;
 foreach v_key in array array['citas','agenda','pacientes','equipo'] loop if jsonb_typeof(p_notifications->v_key) is distinct from 'boolean' then raise exception 'Four boolean preferences required' using errcode='22023';end if;end loop;
 if p_avatar is not null then
  v_mime:=case split_part(p_avatar,'.',2) when 'png' then 'image/png' when 'jpg' then 'image/jpeg' when 'webp' then 'image/webp' end;
  if not private.owns_account_avatar(p_avatar) or not exists(select 1 from storage.objects where bucket_id='nego-account-avatars' and name=p_avatar and metadata->>'mimetype'=v_mime and (metadata->>'size')::bigint between 1 and 5242880) then raise exception 'Private avatar unavailable' using errcode='22023';end if;
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('account:'||v_user::text,0));
 select * into v_saved from public.profiles where id=v_user for update;
 if not found then
  if p_expected_revision<>0 then raise exception 'Account changed; reload' using errcode='40001';end if;
  insert into public.profiles(id,full_name,phone,account_theme,account_notifications,avatar_path) values(v_user,v_name,btrim(p_phone),p_theme,p_notifications,p_avatar) on conflict(id) do nothing returning * into v_saved;
  if found then return public.get_my_account();end if;
  select * into v_saved from public.profiles where id=v_user for update;
 end if;
 if v_saved.full_name=v_name and v_saved.phone=btrim(p_phone) and v_saved.account_theme=p_theme and v_saved.account_notifications=p_notifications and v_saved.avatar_path is not distinct from p_avatar then return public.get_my_account();end if;
 if v_saved.account_revision<>p_expected_revision then raise exception 'Account changed; reload' using errcode='40001';end if;
 update public.profiles set full_name=v_name,phone=btrim(p_phone),account_theme=p_theme,account_notifications=p_notifications,avatar_path=p_avatar,account_revision=account_revision+1,account_updated_at=clock_timestamp() where id=v_user;
 return public.get_my_account();
end;$$;
revoke all on function public.get_my_account(),public.save_my_account(text,text,text,jsonb,text,integer) from public,anon;
grant execute on function public.get_my_account(),public.save_my_account(text,text,text,jsonb,text,integer) to authenticated;
commit;
