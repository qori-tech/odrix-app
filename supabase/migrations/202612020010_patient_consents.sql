begin;
create table public.patient_consents(
 id uuid primary key default gen_random_uuid(),clinic_id uuid not null,patient_id uuid not null,plan_id uuid,
 title text not null check(char_length(btrim(title)) between 1 and 500),decision text not null check(decision in('Pendiente','Aceptado','Rechazado')),date date not null,
 signer text not null default '' check(char_length(signer)<=200),relationship text not null check(relationship in('Paciente','Representante legal')),
 note text not null default '' check(char_length(note)<=8000),document_id uuid,request_key text not null check(char_length(request_key) between 8 and 100),revision integer not null default 1 check(revision>=1),
 created_by uuid references auth.users(id) on delete set null,updated_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default clock_timestamp(),updated_at timestamptz not null default clock_timestamp(),
 foreign key(clinic_id,patient_id) references public.patients(clinic_id,id) on delete restrict,
 foreign key(clinic_id,patient_id,plan_id) references public.treatment_plans(clinic_id,patient_id,id) on delete restrict,
 foreign key(clinic_id,patient_id,document_id) references public.patient_documents(clinic_id,patient_id,id) on delete restrict,
 unique(clinic_id,patient_id,id),unique(clinic_id,patient_id,request_key),check(decision='Pendiente' or char_length(btrim(signer))>0)
);
create index patient_consents_patient_idx on public.patient_consents(clinic_id,patient_id,date desc,created_at desc,id);
create table public.patient_consent_versions(
 clinic_id uuid not null,patient_id uuid not null,consent_id uuid not null,revision integer not null,
 title text not null,plan_id uuid,decision text not null,date date not null,signer text not null,relationship text not null,note text not null,document_id uuid,
 recorded_by uuid references auth.users(id) on delete set null,recorded_at timestamptz not null,
 primary key(consent_id,revision),foreign key(clinic_id,patient_id,consent_id) references public.patient_consents(clinic_id,patient_id,id) on delete restrict,
 foreign key(clinic_id,patient_id,plan_id) references public.treatment_plans(clinic_id,patient_id,id) on delete restrict,
 foreign key(clinic_id,patient_id,document_id) references public.patient_documents(clinic_id,patient_id,id) on delete restrict
);
create index patient_consent_versions_patient_idx on public.patient_consent_versions(clinic_id,patient_id,consent_id,revision desc);
alter table public.patient_consents enable row level security;
alter table public.patient_consent_versions enable row level security;
revoke all on public.patient_consents,public.patient_consent_versions from public,anon,authenticated;
grant select on public.patient_consents,public.patient_consent_versions to authenticated;
create policy patient_consents_read on public.patient_consents for select to authenticated using(private.has_clinic_permission(clinic_id,'pacientes') and private.has_clinic_permission(clinic_id,'tratamientos'));
create policy patient_consent_versions_read on public.patient_consent_versions for select to authenticated using(private.has_clinic_permission(clinic_id,'pacientes') and private.has_clinic_permission(clinic_id,'tratamientos'));
create function private.record_patient_consent_version() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
   -- Auth account deletion may clear author FKs without changing the clinical record.
   if (to_jsonb(new)-'created_by'-'updated_by')=(to_jsonb(old)-'created_by'-'updated_by') then return new;end if;
   if new.revision<>old.revision+1 or new.clinic_id<>old.clinic_id or new.patient_id<>old.patient_id then raise exception 'Invalid consent revision' using errcode='22023';end if;
 end if;
 insert into public.patient_consent_versions(clinic_id,patient_id,consent_id,revision,title,plan_id,decision,date,signer,relationship,note,document_id,recorded_by,recorded_at)
 values(new.clinic_id,new.patient_id,new.id,new.revision,new.title,new.plan_id,new.decision,new.date,new.signer,new.relationship,new.note,new.document_id,new.updated_by,new.updated_at);
 return new;
end;$$;
revoke all on function private.record_patient_consent_version() from public,anon,authenticated;
create trigger patient_consent_version_after_write after insert or update on public.patient_consents for each row execute function private.record_patient_consent_version();

create function public.get_patient_consents(p_clinic_id uuid,p_patient_id uuid) returns setof public.patient_consents language plpgsql stable security invoker set search_path='' as $$
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then raise exception 'Clinical consent access denied' using errcode='42501';end if;
 if not exists(select 1 from public.patients where clinic_id=p_clinic_id and id=p_patient_id) then raise exception 'Patient unavailable' using errcode='42501';end if;
 return query select * from public.patient_consents where clinic_id=p_clinic_id and patient_id=p_patient_id;
end;$$;
create function public.get_patient_consent_versions(p_clinic_id uuid,p_patient_id uuid,p_consent_id uuid) returns setof public.patient_consent_versions language plpgsql stable security invoker set search_path='' as $$
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then raise exception 'Clinical consent access denied' using errcode='42501';end if;
 if not exists(select 1 from public.patient_consents where clinic_id=p_clinic_id and patient_id=p_patient_id and id=p_consent_id) then raise exception 'Consent unavailable' using errcode='42501';end if;
 return query select * from public.patient_consent_versions where clinic_id=p_clinic_id and patient_id=p_patient_id and consent_id=p_consent_id;
end;$$;
create function public.save_patient_consent(p_clinic_id uuid,p_patient_id uuid,p_plan_id uuid,p_title text,p_decision text,p_date date,p_signer text,p_relationship text,p_note text,p_document_id uuid,p_request_key text,
 p_consent_id uuid default null,p_expected_revision integer default null) returns setof public.patient_consents language plpgsql security definer set search_path='' as $$
declare saved public.patient_consents;attachment public.patient_documents;
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then raise exception 'Clinical consent access denied' using errcode='42501';end if;
 if not exists(select 1 from public.patients where clinic_id=p_clinic_id and id=p_patient_id) then raise exception 'Patient unavailable' using errcode='42501';end if;
 if p_document_id is not null then
   select * into attachment from public.patient_documents where id=p_document_id and clinic_id=p_clinic_id and patient_id=p_patient_id for key share;
   if not found or attachment.state<>'ready' or attachment.category<>'Consentimiento' or(attachment.plan_id is not null and attachment.plan_id is distinct from p_plan_id) then raise exception 'Document unavailable or incompatible' using errcode='22023';end if;
 end if;
 if p_consent_id is null then
   insert into public.patient_consents(clinic_id,patient_id,plan_id,title,decision,date,signer,relationship,note,document_id,request_key,created_by,updated_by)
    values(p_clinic_id,p_patient_id,p_plan_id,btrim(p_title),p_decision,p_date,btrim(p_signer),p_relationship,btrim(p_note),p_document_id,p_request_key,auth.uid(),auth.uid())
    on conflict(clinic_id,patient_id,request_key) do nothing returning * into saved;
   if not found then select * into saved from public.patient_consents where clinic_id=p_clinic_id and patient_id=p_patient_id and request_key=p_request_key;end if;
 else
   select * into saved from public.patient_consents where id=p_consent_id and clinic_id=p_clinic_id and patient_id=p_patient_id for update;
   if not found then raise exception 'Consent unavailable' using errcode='42501';end if;
   if saved.revision is distinct from p_expected_revision then
    if saved.title=btrim(p_title) and saved.plan_id is not distinct from p_plan_id and saved.decision=p_decision and saved.date=p_date and saved.signer=btrim(p_signer) and saved.relationship=p_relationship and saved.note=btrim(p_note) and saved.document_id is not distinct from p_document_id then return next saved;return;end if;
    raise exception 'Consent changed; reload' using errcode='40001';
   end if;
   update public.patient_consents set plan_id=p_plan_id,title=btrim(p_title),decision=p_decision,date=p_date,signer=btrim(p_signer),relationship=p_relationship,note=btrim(p_note),document_id=p_document_id,
    revision=saved.revision+1,updated_by=auth.uid(),updated_at=clock_timestamp() where id=saved.id returning * into saved;
 end if;
 return next saved;
end;$$;
revoke all on function public.get_patient_consents(uuid,uuid),public.get_patient_consent_versions(uuid,uuid,uuid),public.save_patient_consent(uuid,uuid,uuid,text,text,date,text,text,text,uuid,text,uuid,integer) from public,anon;
grant execute on function public.get_patient_consents(uuid,uuid),public.get_patient_consent_versions(uuid,uuid,uuid),public.save_patient_consent(uuid,uuid,uuid,text,text,date,text,text,text,uuid,text,uuid,integer) to authenticated;
commit;
