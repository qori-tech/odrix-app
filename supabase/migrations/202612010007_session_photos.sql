begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('nego-session-photos','nego-session-photos',false,20971520,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
do $$begin
  if not exists(select 1 from storage.buckets where id='nego-session-photos' and not public and file_size_limit=20971520
    and allowed_mime_types @> array['image/jpeg','image/png','image/webp'] and allowed_mime_types <@ array['image/jpeg','image/png','image/webp']) then
    raise exception 'The existing nego-session-photos bucket has incompatible settings; review it first.';
  end if;
end;$$;

create table public.session_photos(
  id uuid primary key default gen_random_uuid(),clinic_id uuid not null,patient_id uuid not null,session_id uuid not null,
  original_name text not null check(char_length(btrim(original_name)) between 1 and 255),
  mime text not null check(mime in('image/jpeg','image/png','image/webp')),
  file_size bigint not null check(file_size between 1 and 20971520),
  request_key text not null check(char_length(request_key) between 8 and 100),
  state text not null default 'pending' check(state in('pending','ready')),
  created_by uuid references auth.users(id) on delete set null,created_at timestamptz not null default clock_timestamp(),ready_at timestamptz,
  object_path text generated always as(clinic_id::text||'/'||patient_id::text||'/'||session_id::text||'/'||id::text||
    case mime when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end) stored,
  foreign key(clinic_id,patient_id,session_id) references public.clinical_sessions(clinic_id,patient_id,id) on delete restrict,
  unique(object_path),unique(clinic_id,patient_id,session_id,request_key),
  check((state='pending' and ready_at is null) or(state='ready' and ready_at is not null))
);
create index session_photos_patient_idx on public.session_photos(clinic_id,patient_id,created_at,id);
alter table public.session_photos enable row level security;
revoke all on public.session_photos from public,anon,authenticated;
grant select on public.session_photos to authenticated;
create policy session_photos_metadata_read on public.session_photos for select to authenticated
  using(private.has_clinic_permission(clinic_id,'pacientes') and private.has_clinic_permission(clinic_id,'tratamientos') and(state='ready' or created_by=(select auth.uid())));

create function private.can_read_session_photo(object_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and exists(select 1 from public.session_photos p where p.object_path=object_name
    and(p.state='ready' or p.created_by=auth.uid()) and private.has_clinic_permission(p.clinic_id,'pacientes') and private.has_clinic_permission(p.clinic_id,'tratamientos'));
$$;
create function private.can_upload_session_photo(object_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and exists(select 1 from public.session_photos p where p.object_path=object_name and p.state='pending' and p.created_by=auth.uid()
    and private.has_clinic_permission(p.clinic_id,'pacientes') and private.has_clinic_permission(p.clinic_id,'tratamientos'));
$$;
revoke all on function private.can_read_session_photo(text),private.can_upload_session_photo(text) from public,anon;
grant execute on function private.can_read_session_photo(text),private.can_upload_session_photo(text) to authenticated;

-- Dedicated restrictive policies also protect this bucket if the project has
-- unrelated broad permissive Storage policies. Other buckets are unaffected.
create policy session_photos_download on storage.objects for select to authenticated using(bucket_id='nego-session-photos' and private.can_read_session_photo(name));
create policy session_photos_upload on storage.objects for insert to authenticated with check(bucket_id='nego-session-photos' and private.can_upload_session_photo(name));
create policy session_photos_discard_object on storage.objects for delete to authenticated using(bucket_id='nego-session-photos' and private.can_upload_session_photo(name));
create policy session_photos_guard_read on storage.objects as restrictive for select to authenticated using(bucket_id<>'nego-session-photos' or private.can_read_session_photo(name));
create policy session_photos_guard_insert on storage.objects as restrictive for insert to authenticated with check(bucket_id<>'nego-session-photos' or private.can_upload_session_photo(name));
create policy session_photos_guard_delete on storage.objects as restrictive for delete to authenticated using(bucket_id<>'nego-session-photos' or private.can_upload_session_photo(name));
create policy session_photos_guard_update on storage.objects as restrictive for update to authenticated using(bucket_id<>'nego-session-photos') with check(bucket_id<>'nego-session-photos');
create policy session_photos_guard_anon on storage.objects as restrictive for all to anon using(bucket_id<>'nego-session-photos') with check(bucket_id<>'nego-session-photos');

create function public.get_session_photos(p_clinic_id uuid,p_patient_id uuid) returns setof public.session_photos
language plpgsql stable security invoker set search_path='' as $$
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then
    raise exception 'Clinical photo access denied' using errcode='42501';end if;
  if not exists(select 1 from public.patients where clinic_id=p_clinic_id and id=p_patient_id) then raise exception 'Patient unavailable' using errcode='42501';end if;
  return query select * from public.session_photos where clinic_id=p_clinic_id and patient_id=p_patient_id;
end;$$;
create function public.reserve_session_photo(p_clinic_id uuid,p_patient_id uuid,p_session_id uuid,p_name text,p_mime text,p_size bigint,p_request_key text)
returns setof public.session_photos language plpgsql security definer set search_path='' as $$
declare saved public.session_photos;
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then
    raise exception 'Clinical photo access denied' using errcode='42501';end if;
  if not exists(select 1 from public.clinical_sessions where clinic_id=p_clinic_id and patient_id=p_patient_id and id=p_session_id) then
    raise exception 'Session unavailable' using errcode='42501';end if;
  insert into public.session_photos(clinic_id,patient_id,session_id,original_name,mime,file_size,request_key,created_by)
    values(p_clinic_id,p_patient_id,p_session_id,btrim(p_name),p_mime,p_size,p_request_key,auth.uid())
    on conflict(clinic_id,patient_id,session_id,request_key) do nothing returning * into saved;
  if not found then select * into saved from public.session_photos where clinic_id=p_clinic_id and patient_id=p_patient_id and session_id=p_session_id and request_key=p_request_key;end if;
  if saved.created_by is distinct from auth.uid() then raise exception 'Photo reservation belongs to another account' using errcode='42501';end if;
  return next saved;
end;$$;
create function public.finalize_session_photo(p_photo_id uuid) returns setof public.session_photos
language plpgsql security definer set search_path='' as $$
declare saved public.session_photos;
begin
  select * into saved from public.session_photos where id=p_photo_id for update;
  if not found or saved.created_by is distinct from auth.uid() or auth.uid() is null
    or not private.has_clinic_permission(saved.clinic_id,'pacientes') or not private.has_clinic_permission(saved.clinic_id,'tratamientos') then
    raise exception 'Photo finalization denied' using errcode='42501';end if;
  if saved.state='ready' then return next saved;return;end if;
  if not exists(select 1 from storage.objects o where o.bucket_id='nego-session-photos' and o.name=saved.object_path
    and o.metadata->>'mimetype'=saved.mime and(o.metadata->>'size')::bigint=saved.file_size) then
    raise exception 'Photo upload missing or does not match reservation' using errcode='22023';end if;
  update public.session_photos set state='ready',ready_at=clock_timestamp() where id=p_photo_id returning * into saved;
  return next saved;
end;$$;
create function public.discard_session_photo(p_photo_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare saved public.session_photos;
begin
  select * into saved from public.session_photos where id=p_photo_id for update;
  if not found or saved.created_by is distinct from auth.uid() or auth.uid() is null or saved.state<>'pending'
    or not private.has_clinic_permission(saved.clinic_id,'pacientes') or not private.has_clinic_permission(saved.clinic_id,'tratamientos') then
    raise exception 'Photo discard denied' using errcode='42501';end if;
  if exists(select 1 from storage.objects where bucket_id='nego-session-photos' and name=saved.object_path) then
    raise exception 'Remove pending Storage object before reservation' using errcode='22023';end if;
  delete from public.session_photos where id=p_photo_id;
end;$$;
revoke all on function public.get_session_photos(uuid,uuid),public.reserve_session_photo(uuid,uuid,uuid,text,text,bigint,text),public.finalize_session_photo(uuid),public.discard_session_photo(uuid) from public,anon;
grant execute on function public.get_session_photos(uuid,uuid),public.reserve_session_photo(uuid,uuid,uuid,text,text,bigint,text),public.finalize_session_photo(uuid),public.discard_session_photo(uuid) to authenticated;
commit;
