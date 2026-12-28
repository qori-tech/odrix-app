begin;
create table public.patient_reminders (
  id uuid primary key default gen_random_uuid(), clinic_id uuid not null, patient_id uuid not null,
  title text not null check(char_length(btrim(title)) between 1 and 200), date date not null,
  type text not null check(type in('Control','Confirmación','Seguimiento','Otro')),
  note text not null default '' check(char_length(note)<=4000), done boolean not null default false,
  request_key text not null check(char_length(request_key) between 8 and 100),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(), updated_at timestamptz not null default clock_timestamp(), completed_at timestamptz,
  foreign key(clinic_id,patient_id) references public.patients(clinic_id,id) on delete restrict,
  unique(clinic_id,patient_id,request_key),
  check((done and completed_at is not null) or(not done and completed_at is null))
);
create index patient_reminders_patient_idx on public.patient_reminders(clinic_id,patient_id,done,date,id);
alter table public.patient_reminders enable row level security;
revoke all on public.patient_reminders from public,anon,authenticated;
grant select on public.patient_reminders to authenticated;
create policy patient_reminders_read_clinical on public.patient_reminders for select to authenticated
  using(private.has_clinic_permission(clinic_id,'pacientes') and private.has_clinic_permission(clinic_id,'tratamientos'));

create function public.get_patient_reminders(p_clinic_id uuid,p_patient_id uuid) returns setof public.patient_reminders
language plpgsql stable security invoker set search_path='' as $$
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then
    raise exception 'Clinical reminder access denied' using errcode='42501'; end if;
  if not exists(select 1 from public.patients where clinic_id=p_clinic_id and id=p_patient_id) then raise exception 'Patient unavailable' using errcode='42501';end if;
  return query select * from public.patient_reminders where clinic_id=p_clinic_id and patient_id=p_patient_id;
end;$$;

create function public.save_patient_reminder(p_clinic_id uuid,p_patient_id uuid,p_title text,p_date date,p_type text,p_note text,p_done boolean,p_request_key text,
  p_reminder_id uuid default null,p_expected_updated_at timestamptz default null) returns setof public.patient_reminders
language plpgsql security definer set search_path='' as $$
declare saved public.patient_reminders;
begin
  if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'pacientes') or not private.has_clinic_permission(p_clinic_id,'tratamientos') then
    raise exception 'Clinical reminder access denied' using errcode='42501'; end if;
  if not exists(select 1 from public.patients where clinic_id=p_clinic_id and id=p_patient_id) then raise exception 'Patient unavailable' using errcode='42501';end if;
  if p_reminder_id is null then
    insert into public.patient_reminders(clinic_id,patient_id,title,date,type,note,done,request_key,created_by,updated_by,completed_at)
      values(p_clinic_id,p_patient_id,btrim(p_title),p_date,p_type,btrim(p_note),p_done,p_request_key,auth.uid(),auth.uid(),case when p_done then clock_timestamp() end)
      on conflict(clinic_id,patient_id,request_key) do nothing returning * into saved;
    if not found then select * into saved from public.patient_reminders where clinic_id=p_clinic_id and patient_id=p_patient_id and request_key=p_request_key;end if;
  else
    select * into saved from public.patient_reminders where id=p_reminder_id and clinic_id=p_clinic_id and patient_id=p_patient_id for update;
    if not found then raise exception 'Reminder unavailable' using errcode='42501';end if;
    -- An exact retry after a lost response returns the current row without rewriting it.
    if saved.updated_at is distinct from p_expected_updated_at then
      if saved.title=btrim(p_title) and saved.date=p_date and saved.type=p_type and saved.note=btrim(p_note) and saved.done=p_done then return next saved;return;end if;
      raise exception 'Reminder changed; reload' using errcode='40001';
    end if;
    update public.patient_reminders set title=btrim(p_title),date=p_date,type=p_type,note=btrim(p_note),done=p_done,
      updated_at=clock_timestamp(),updated_by=auth.uid(),completed_at=case when p_done then coalesce(saved.completed_at,clock_timestamp()) end
      where id=saved.id returning * into saved;
  end if;
  return next saved;
end;$$;
revoke all on function public.get_patient_reminders(uuid,uuid),public.save_patient_reminder(uuid,uuid,text,date,text,text,boolean,text,uuid,timestamptz) from public,anon;
grant execute on function public.get_patient_reminders(uuid,uuid),public.save_patient_reminder(uuid,uuid,text,date,text,text,boolean,text,uuid,timestamptz) to authenticated;
commit;
