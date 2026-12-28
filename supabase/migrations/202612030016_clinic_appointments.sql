begin;
create table public.clinic_appointments(
 id uuid primary key,clinic_id uuid not null references public.clinics(id) on delete cascade,patient_id uuid not null,dentist_id uuid not null,
 patient_name text not null,dentist_name text not null,date date not null check(date between date '1900-01-01' and date '2199-12-31'),
 start_minute integer not null check(start_minute between 0 and 1439),duration integer not null check(duration in(15,30,45,60,90,120)),
 status text not null check(status in('pendiente','confirmada','completada','cancelada')),treatment text not null check(char_length(treatment) between 1 and 160),notes text not null default '' check(char_length(notes)<=2000),
 service_id uuid references public.clinic_services(id) on delete restrict,service_price_cents bigint,service_currency text,
 cancellation_reason text not null default '',timezone text not null,revision integer not null default 1 check(revision>0),
 created_at timestamptz not null default clock_timestamp(),updated_at timestamptz not null default clock_timestamp(),updated_by uuid references auth.users(id) on delete set null,
 foreign key(clinic_id,patient_id) references public.patients(clinic_id,id) on delete restrict,
 foreign key(clinic_id,dentist_id) references public.clinic_memberships(clinic_id,user_id) on delete restrict,
 check(start_minute+duration<=1440),unique(clinic_id,id)
);
create index clinic_appointments_calendar_idx on public.clinic_appointments(clinic_id,date,id);
alter table public.clinic_appointments enable row level security;revoke all on public.clinic_appointments from public,anon,authenticated;grant select on public.clinic_appointments to authenticated;
create policy clinic_appointments_read on public.clinic_appointments for select to authenticated using(private.has_clinic_permission(clinic_id,'agenda'));
create table public.clinic_appointment_versions(clinic_id uuid not null,appointment_id uuid not null,revision integer not null,snapshot jsonb not null,recorded_by uuid references auth.users(id) on delete set null,recorded_at timestamptz not null default clock_timestamp(),primary key(appointment_id,revision),foreign key(clinic_id,appointment_id) references public.clinic_appointments(clinic_id,id) on delete cascade);
alter table public.clinic_appointment_versions enable row level security;revoke all on public.clinic_appointment_versions from public,anon,authenticated;grant select on public.clinic_appointment_versions to authenticated;
create policy clinic_appointment_versions_read on public.clinic_appointment_versions for select to authenticated using(private.has_clinic_permission(clinic_id,'agenda'));
create function public.list_clinic_appointments(p_clinic_id uuid) returns setof public.clinic_appointments language plpgsql stable security invoker set search_path='' as $$
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'agenda') then raise exception 'Agenda access denied' using errcode='42501';end if;
 return query select * from public.clinic_appointments where clinic_id=p_clinic_id order by date,id;
end;$$;
create function public.get_agenda_patients(p_clinic_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'agenda') then raise exception 'Agenda access denied' using errcode='42501';end if;
 return(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name) order by p.name,p.id),'[]') from public.patients p where p.clinic_id=p_clinic_id);
end;$$;
create function public.save_clinic_appointment(p_clinic_id uuid,p_id uuid,p_patient_id uuid,p_dentist_id uuid,p_date date,p_time text,p_duration integer,p_status text,p_treatment text,p_notes text,p_service_id uuid,p_expected_revision integer)
 returns public.clinic_appointments language plpgsql security definer set search_path='' as $$
declare saved public.clinic_appointments;cfg public.clinics;catalog public.clinic_services;start_value integer;day_settings jsonb;slot_changed boolean;patient_label text;dentist_label text;title_value text;price_value bigint;currency_value text;
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'agenda') then raise exception 'Agenda write denied' using errcode='42501';end if;
 if p_id is null or p_date is null or p_date not between date '1900-01-01' and date '2199-12-31' or p_time is null or p_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or p_duration is null or p_duration not in(15,30,45,60,90,120) or p_status is null or p_status not in('pendiente','confirmada','completada') or p_notes is null or char_length(btrim(p_notes))>2000 or p_treatment is null or char_length(btrim(p_treatment)) not between 1 and 160 or p_expected_revision is null or p_expected_revision<0 then raise exception 'Invalid appointment data' using errcode='22023';end if;
 start_value:=split_part(p_time,':',1)::integer*60+split_part(p_time,':',2)::integer;
 if start_value+p_duration>1440 then raise exception 'Appointment crosses midnight' using errcode='22023';end if;
 -- Serializes appointments, team, catalog and settings writes within the clinic.
 select * into cfg from public.clinics where id=p_clinic_id for update;
 select * into saved from public.clinic_appointments where id=p_id for update;
 if found and saved.clinic_id<>p_clinic_id then raise exception 'Appointment unavailable' using errcode='42501';end if;
 select name into patient_label from public.patients where clinic_id=p_clinic_id and id=p_patient_id;
 if not found then raise exception 'Invalid clinic patient' using errcode='22023';end if;
 slot_changed:=saved.id is null or saved.patient_id is distinct from p_patient_id or saved.dentist_id is distinct from p_dentist_id or saved.date is distinct from p_date or saved.start_minute is distinct from start_value or saved.duration is distinct from p_duration;
 select name into dentist_label from public.clinic_team where clinic_id=p_clinic_id and user_id=p_dentist_id and (can_attend or not slot_changed);
 if not found then raise exception 'Professional cannot attend' using errcode='22023';end if;
 title_value:=btrim(p_treatment);
 if p_service_id is not null then
  if saved.id is not null and saved.service_id=p_service_id then title_value:=saved.treatment;price_value:=saved.service_price_cents;currency_value:=saved.service_currency;
  else
   select * into catalog from public.clinic_services where clinic_id=p_clinic_id and id=p_service_id and active;
   if not found or char_length(catalog.name)>160 then raise exception 'Active clinic service required' using errcode='22023';end if;
   title_value:=catalog.name;price_value:=catalog.price_cents;currency_value:=catalog.currency;
  end if;
 end if;
 if saved.id is not null then
  if saved.patient_id=p_patient_id and saved.dentist_id=p_dentist_id and saved.date=p_date and saved.start_minute=start_value and saved.duration=p_duration and saved.status=p_status and saved.treatment=title_value and saved.notes=btrim(p_notes) and saved.service_id is not distinct from p_service_id then return saved;end if;
  if saved.revision<>p_expected_revision then raise exception 'Appointment changed; reload' using errcode='40001';end if;
  if saved.status in('cancelada','completada') then raise exception 'Finalized appointment is immutable' using errcode='22023';end if;
 else
  if p_expected_revision<>0 then raise exception 'Appointment unavailable' using errcode='40001';end if;
  if p_status='completada' then raise exception 'Create an active appointment first' using errcode='22023';end if;
 end if;
 if slot_changed then
  day_settings:=cfg.schedule->(extract(isodow from p_date)::integer-1);
  if not coalesce((day_settings->>'open')::boolean,false) or start_value<(split_part(day_settings->>'from',':',1)::integer*60+split_part(day_settings->>'from',':',2)::integer) or start_value+p_duration>(split_part(day_settings->>'to',':',1)::integer*60+split_part(day_settings->>'to',':',2)::integer) then raise exception 'Appointment outside clinic hours' using errcode='P0016';end if;
  if exists(select 1 from public.clinic_appointments a where a.clinic_id=p_clinic_id and a.id<>p_id and a.date=p_date and a.status<>'cancelada' and
   ((a.dentist_id=p_dentist_id and start_value<a.start_minute+a.duration+cfg.buffer and a.start_minute<start_value+p_duration+cfg.buffer) or (a.patient_id=p_patient_id and start_value<a.start_minute+a.duration and a.start_minute<start_value+p_duration))) then raise exception 'Appointment overlap' using errcode='23P01';end if;
 end if;
 if saved.id is null then
  insert into public.clinic_appointments(id,clinic_id,patient_id,dentist_id,patient_name,dentist_name,date,start_minute,duration,status,treatment,notes,service_id,service_price_cents,service_currency,timezone,updated_by) values(p_id,p_clinic_id,p_patient_id,p_dentist_id,patient_label,dentist_label,p_date,start_value,p_duration,p_status,title_value,btrim(p_notes),p_service_id,price_value,currency_value,cfg.timezone,auth.uid()) returning * into saved;
 else
  update public.clinic_appointments set patient_id=p_patient_id,dentist_id=p_dentist_id,patient_name=case when patient_id=p_patient_id then patient_name else patient_label end,dentist_name=case when dentist_id=p_dentist_id then dentist_name else dentist_label end,date=p_date,start_minute=start_value,duration=p_duration,status=p_status,treatment=title_value,notes=btrim(p_notes),service_id=p_service_id,service_price_cents=price_value,service_currency=currency_value,revision=revision+1,updated_at=clock_timestamp(),updated_by=auth.uid() where id=p_id returning * into saved;
 end if;
 insert into public.clinic_appointment_versions(clinic_id,appointment_id,revision,snapshot,recorded_by) values(p_clinic_id,p_id,saved.revision,to_jsonb(saved),auth.uid());return saved;
end;$$;
create function public.cancel_clinic_appointment(p_clinic_id uuid,p_id uuid,p_reason text,p_expected_revision integer)
 returns public.clinic_appointments language plpgsql security definer set search_path='' as $$
declare saved public.clinic_appointments;
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'agenda') then raise exception 'Agenda write denied' using errcode='42501';end if;
 if p_reason is null or char_length(btrim(p_reason)) not between 3 and 1000 or p_expected_revision is null or p_expected_revision<1 then raise exception 'Invalid cancellation' using errcode='22023';end if;
 perform 1 from public.clinics where id=p_clinic_id for update;
 select * into saved from public.clinic_appointments where clinic_id=p_clinic_id and id=p_id for update;
 if not found then raise exception 'Appointment unavailable' using errcode='42501';end if;
 if saved.status='cancelada' and saved.cancellation_reason=btrim(p_reason) then return saved;end if;
 if saved.revision<>p_expected_revision then raise exception 'Appointment changed; reload' using errcode='40001';end if;
 if saved.status in('cancelada','completada') then raise exception 'Finalized appointment is immutable' using errcode='22023';end if;
 update public.clinic_appointments set status='cancelada',cancellation_reason=btrim(p_reason),revision=revision+1,updated_at=clock_timestamp(),updated_by=auth.uid() where id=p_id returning * into saved;
 insert into public.clinic_appointment_versions(clinic_id,appointment_id,revision,snapshot,recorded_by) values(p_clinic_id,p_id,saved.revision,to_jsonb(saved),auth.uid());return saved;
end;$$;
revoke all on function public.list_clinic_appointments(uuid),public.get_agenda_patients(uuid),public.save_clinic_appointment(uuid,uuid,uuid,uuid,date,text,integer,text,text,text,uuid,integer),public.cancel_clinic_appointment(uuid,uuid,text,integer) from public,anon;
grant execute on function public.list_clinic_appointments(uuid),public.get_agenda_patients(uuid),public.save_clinic_appointment(uuid,uuid,uuid,uuid,date,text,integer,text,text,text,uuid,integer),public.cancel_clinic_appointment(uuid,uuid,text,integer) to authenticated;
commit;
