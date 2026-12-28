begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('nego-patient-documents','nego-patient-documents',false,20971520,array['application/pdf','image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
do $$begin
  if not exists(select 1 from storage.buckets where id='nego-patient-documents' and not public and file_size_limit=20971520
    and allowed_mime_types @> array['application/pdf','image/jpeg','image/png','image/webp'] and allowed_mime_types <@ array['application/pdf','image/jpeg','image/png','image/webp']) then
    raise exception 'The existing nego-patient-documents bucket has incompatible settings; review it first.';
  end if;
end;$$;
create table public.patient_documents(
  id uuid primary key default gen_random_uuid(),clinic_id uuid not null,patient_id uuid not null,plan_id uuid,
  original_name text not null check(char_length(btrim(original_name)) between 1 and 255),
  mime text not null check(mime in('application/pdf','image/jpeg','image/png','image/webp')),file_size bigint not null check(file_size between 1 and 20971520),
  category text not null check(category in('Radiografía','Fotografía','Consentimiento','Otro')),date date not null,note text not null default '' check(char_length(note)<=4000),
  request_key text not null check(char_length(request_key) between 8 and 100),state text not null default 'pending' check(state in('pending','ready')),
  created_by uuid references auth.users(id) on delete set null,created_at timestamptz not null default clock_timestamp(),ready_at timestamptz,
  object_path text generated always as(clinic_id::text||'/'||patient_id::text||'/'||id::text||case mime when 'application/pdf' then '.pdf' when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end) stored,
  foreign key(clinic_id,patient_id) references public.patients(clinic_id,id) on delete restrict,
  foreign key(clinic_id,patient_id,plan_id) references public.treatment_plans(clinic_id,patient_id,id) on delete restrict,
  unique(clinic_id,patient_id,id),unique(object_path),unique(clinic_id,patient_id,request_key),
  check((state='pending' and ready_at is null) or(state='ready' and ready_at is not null))
);
create index patient_documents_patient_idx on public.patient_documents(clinic_id,patient_id,date desc,created_at desc,id);
alter table public.patient_documents enable row level security;
revoke all on public.patient_documents from public,anon,authenticated;
grant select on public.patient_documents to authenticated;
create policy patient_documents_metadata_read on public.patient_documents for select to authenticated
  using(private.has_clinic_permission(clinic_id,'pacientes') and private.has_clinic_permission(clinic_id,'tratamientos') and(state='ready' or created_by=(select auth.uid())));
create function private.can_read_patient_document(object_name text) returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and exists(select 1 from public.patient_documents d where d.object_path=object_name and(d.state='ready' or d.created_by=auth.uid())
    and private.has_clinic_permission(d.clinic_id,'pacientes') and private.has_clinic_permission(d.clinic_id,'tratamientos'));
$$;
create function private.can_upload_patient_document(object_name text) returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and exists(select 1 from public.patient_documents d where d.object_path=object_name and d.state='pending' and d.created_by=auth.uid()
    and private.has_clinic_permission(d.clinic_id,'pacientes') and private.has_clinic_permission(d.clinic_id,'tratamientos'));
$$;
revoke all on function private.can_read_patient_document(text),private.can_upload_patient_document(text) from public,anon;
grant execute on function private.can_read_patient_document(text),private.can_upload_patient_document(text) to authenticated;
create policy patient_documents_download on storage.objects for select to authenticated using(bucket_id='nego-patient-documents' and private.can_read_patient_document(name));
create policy patient_documents_upload on storage.objects for insert to authenticated with check(bucket_id='nego-patient-documents' and private.can_upload_patient_document(name));
create policy patient_documents_discard_object on storage.objects for delete to authenticated using(bucket_id='nego-patient-documents' and private.can_upload_patient_document(name));
-- These restrictive guards preserve private access even if unrelated broad policies exist.
create policy patient_documents_guard_read on storage.objects as restrictive for select to authenticated using(bucket_id<>'nego-patient-documents' or private.can_read_patient_document(name));
create policy patient_documents_guard_insert on storage.objects as restrictive for insert to authenticated with check(bucket_id<>'nego-patient-documents' or private.can_upload_patient_document(name));
create policy patient_documents_guard_delete on storage.objects as restrictive for delete to authenticated using(bucket_id<>'nego-patient-documents' or private.can_upload_patient_document(name));
create policy patient_documents_guard_update on storage.objects as restrictive for update to authenticated using(bucket_id<>'nego-patient-documents') with check(bucket_id<>'nego-patient-documents');
create policy patient_documents_guard_anon on storage.objects as restrictive for all to anon using(bucket_id<>'nego-patient-documents') with check(bucket_id<>'nego-patient-documents');

create function public.get_patient_documents(p_clinic_id uuid,p_patient_id uuid) returns setof public.patient_documents
language plpgsql stable security invoker set search_path='' as $$
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then raise exception 'Clinical document access denied' using errcode='42501';end if;
  if not exists(select 1 from public.patients where clinic_id=p_clinic_id and id=p_patient_id) then raise exception 'Patient unavailable' using errcode='42501';end if;
  return query select * from public.patient_documents where clinic_id=p_clinic_id and patient_id=p_patient_id;
end;$$;
create function public.reserve_patient_document(p_clinic_id uuid,p_patient_id uuid,p_plan_id uuid,p_name text,p_mime text,p_size bigint,p_category text,p_date date,p_note text,p_request_key text)
returns setof public.patient_documents language plpgsql security definer set search_path='' as $$
declare saved public.patient_documents;
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then raise exception 'Clinical document access denied' using errcode='42501';end if;
  if not exists(select 1 from public.patients where clinic_id=p_clinic_id and id=p_patient_id) then raise exception 'Patient unavailable' using errcode='42501';end if;
  insert into public.patient_documents(clinic_id,patient_id,plan_id,original_name,mime,file_size,category,date,note,request_key,created_by)
    values(p_clinic_id,p_patient_id,p_plan_id,btrim(p_name),p_mime,p_size,p_category,p_date,btrim(p_note),p_request_key,auth.uid())
    on conflict(clinic_id,patient_id,request_key) do nothing returning * into saved;
  if not found then select * into saved from public.patient_documents where clinic_id=p_clinic_id and patient_id=p_patient_id and request_key=p_request_key;end if;
  if saved.created_by is distinct from auth.uid() then raise exception 'Document reservation belongs to another account' using errcode='42501';end if;
  return next saved;
end;$$;
create function public.finalize_patient_document(p_document_id uuid) returns setof public.patient_documents language plpgsql security definer set search_path='' as $$
declare saved public.patient_documents;
begin
  select * into saved from public.patient_documents where id=p_document_id for update;
  if not found or saved.created_by is distinct from auth.uid() or auth.uid() is null or not private.has_clinic_permission(saved.clinic_id,'pacientes') or not private.has_clinic_permission(saved.clinic_id,'tratamientos') then raise exception 'Document finalization denied' using errcode='42501';end if;
  if saved.state='ready' then return next saved;return;end if;
  if not exists(select 1 from storage.objects o where o.bucket_id='nego-patient-documents' and o.name=saved.object_path and o.metadata->>'mimetype'=saved.mime and(o.metadata->>'size')::bigint=saved.file_size) then raise exception 'Document upload missing or mismatched' using errcode='22023';end if;
  update public.patient_documents set state='ready',ready_at=clock_timestamp() where id=p_document_id returning * into saved;
  return next saved;
end;$$;
create function public.discard_patient_document(p_document_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare saved public.patient_documents;
begin
  select * into saved from public.patient_documents where id=p_document_id for update;
  if not found or saved.created_by is distinct from auth.uid() or auth.uid() is null or saved.state<>'pending' or not private.has_clinic_permission(saved.clinic_id,'pacientes') or not private.has_clinic_permission(saved.clinic_id,'tratamientos') then raise exception 'Document discard denied' using errcode='42501';end if;
  if exists(select 1 from storage.objects where bucket_id='nego-patient-documents' and name=saved.object_path) then raise exception 'Remove pending Storage object first' using errcode='22023';end if;
  delete from public.patient_documents where id=p_document_id;
end;$$;
revoke all on function public.get_patient_documents(uuid,uuid),public.reserve_patient_document(uuid,uuid,uuid,text,text,bigint,text,date,text,text),public.finalize_patient_document(uuid),public.discard_patient_document(uuid) from public,anon;
grant execute on function public.get_patient_documents(uuid,uuid),public.reserve_patient_document(uuid,uuid,uuid,text,text,bigint,text,date,text,text),public.finalize_patient_document(uuid),public.discard_patient_document(uuid) to authenticated;
commit;
