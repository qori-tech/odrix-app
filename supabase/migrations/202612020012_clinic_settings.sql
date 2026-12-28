begin;
create function private.valid_brand_path(value text) returns boolean language sql immutable set search_path='' as $$
 select value ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{32}\.(png|jpg|webp)$';
$$;
create function private.can_read_brand(object_name text) returns boolean language sql stable security definer set search_path='' as $$
 select case when private.valid_brand_path(object_name) then auth.uid() is not null and private.is_clinic_member(split_part(object_name,'/',1)::uuid) else false end;
$$;
create function private.can_upload_brand(object_name text) returns boolean language sql stable security definer set search_path='' as $$
 select case when private.valid_brand_path(object_name) then auth.uid() is not null and split_part(object_name,'/',2)=auth.uid()::text and private.has_clinic_permission(split_part(object_name,'/',1)::uuid,'configuracion') else false end;
$$;
revoke all on function private.valid_brand_path(text),private.can_read_brand(text),private.can_upload_brand(text) from public,anon;
grant execute on function private.valid_brand_path(text),private.can_read_brand(text),private.can_upload_brand(text) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('nego-clinic-branding','nego-clinic-branding',false,5242880,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
do $$begin
 if not exists(select 1 from storage.buckets where id='nego-clinic-branding' and not public and file_size_limit=5242880 and allowed_mime_types @> array['image/jpeg','image/png','image/webp'] and allowed_mime_types <@ array['image/jpeg','image/png','image/webp']) then raise exception 'Existing branding bucket has incompatible settings';end if;
end;$$;
create policy clinic_brand_read on storage.objects for select to authenticated using(bucket_id='nego-clinic-branding' and private.can_read_brand(name));
create policy clinic_brand_insert on storage.objects for insert to authenticated with check(bucket_id='nego-clinic-branding' and private.can_upload_brand(name));
create policy clinic_brand_guard_read on storage.objects as restrictive for select to authenticated using(bucket_id<>'nego-clinic-branding' or private.can_read_brand(name));
create policy clinic_brand_guard_insert on storage.objects as restrictive for insert to authenticated with check(bucket_id<>'nego-clinic-branding' or private.can_upload_brand(name));
create policy clinic_brand_guard_update on storage.objects as restrictive for update to authenticated using(bucket_id<>'nego-clinic-branding') with check(bucket_id<>'nego-clinic-branding');
create policy clinic_brand_guard_delete on storage.objects as restrictive for delete to authenticated using(bucket_id<>'nego-clinic-branding');
create policy clinic_brand_guard_anon on storage.objects as restrictive for all to anon using(bucket_id<>'nego-clinic-branding') with check(bucket_id<>'nego-clinic-branding');

alter table public.clinics
 add column schedule jsonb not null default '[{"day":"Lunes","open":false,"from":"09:00","to":"18:00"},{"day":"Martes","open":false,"from":"09:00","to":"18:00"},{"day":"Miércoles","open":false,"from":"09:00","to":"18:00"},{"day":"Jueves","open":false,"from":"09:00","to":"18:00"},{"day":"Viernes","open":false,"from":"09:00","to":"18:00"},{"day":"Sábado","open":false,"from":"09:00","to":"18:00"},{"day":"Domingo","open":false,"from":"09:00","to":"18:00"}]',
 add column duration integer not null default 30 check(duration in(15,30,45,60)),add column buffer integer not null default 0 check(buffer in(0,5,10,15)),
 add column logo_path text check(logo_path is null or private.valid_brand_path(logo_path)),add column cover_path text check(cover_path is null or private.valid_brand_path(cover_path)),
 add column config_revision integer not null default 1 check(config_revision>=1),add column config_updated_at timestamptz not null default clock_timestamp(),
 add column config_updated_by uuid default auth.uid() references auth.users(id) on delete set null;
revoke update(name,phone,address,timezone) on public.clinics from authenticated;
create table public.clinic_settings_versions(clinic_id uuid not null references public.clinics(id) on delete cascade,revision integer not null,snapshot jsonb not null,recorded_by uuid references auth.users(id) on delete set null,recorded_at timestamptz not null,primary key(clinic_id,revision));
alter table public.clinic_settings_versions enable row level security;
revoke all on public.clinic_settings_versions from public,anon,authenticated;
grant select on public.clinic_settings_versions to authenticated;
create policy clinic_settings_versions_read on public.clinic_settings_versions for select to authenticated using(private.has_clinic_permission(clinic_id,'configuracion'));
insert into public.clinic_settings_versions select id,config_revision,to_jsonb(c)-'owner_id'-'config_updated_by',config_updated_by,config_updated_at from public.clinics c;
create function private.record_clinic_settings_version() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
  if(to_jsonb(new)-'config_updated_by')=(to_jsonb(old)-'config_updated_by') then return new;end if;
  if new.config_revision<>old.config_revision+1 then raise exception 'Invalid configuration revision' using errcode='22023';end if;
 end if;
 insert into public.clinic_settings_versions values(new.id,new.config_revision,to_jsonb(new)-'owner_id'-'config_updated_by',new.config_updated_by,new.config_updated_at);
 return new;
end;$$;
revoke all on function private.record_clinic_settings_version() from public,anon,authenticated;
create trigger clinic_settings_version_after_write after insert or update on public.clinics for each row execute function private.record_clinic_settings_version();

create function public.get_clinic_settings(p_clinic_id uuid) returns setof public.clinics language plpgsql stable security invoker set search_path='' as $$
begin
 if auth.uid() is null or not private.is_clinic_member(p_clinic_id) then raise exception 'Clinic settings access denied' using errcode='42501';end if;
 return query select * from public.clinics where id=p_clinic_id;
end;$$;
create function public.save_clinic_settings(p_clinic_id uuid,p_name text,p_phone text,p_address text,p_schedule jsonb,p_duration integer,p_buffer integer,p_logo text,p_cover text,p_expected_revision integer)
 returns setof public.clinics language plpgsql security definer set search_path='' as $$
declare saved public.clinics;entry jsonb;normalized jsonb:='[]';days text[]:=array['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];i integer;asset text;expected_mime text;
begin
 if auth.uid() is null or not private.has_clinic_permission(p_clinic_id,'configuracion') then raise exception 'Clinic configuration write denied' using errcode='42501';end if;
 if p_name is null or char_length(btrim(p_name)) not between 3 and 120 or p_phone is null or char_length(btrim(p_phone))>50 or p_address is null or char_length(btrim(p_address))>500
   or p_duration is null or p_duration not in(15,30,45,60) or p_buffer is null or p_buffer not in(0,5,10,15) then raise exception 'Invalid configuration data' using errcode='22023';end if;
 if p_schedule is null or jsonb_typeof(p_schedule)<>'array' then raise exception 'Invalid schedule' using errcode='22023';end if;
 if jsonb_array_length(p_schedule)<>7 then raise exception 'Seven schedule days required' using errcode='22023';end if;
 for i in 0..6 loop
  entry:=p_schedule->i;
  if entry->>'day' is distinct from days[i+1] or jsonb_typeof(entry->'open') is distinct from 'boolean'
   or jsonb_typeof(entry->'from') is distinct from 'string' or not(entry->>'from' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
   or jsonb_typeof(entry->'to') is distinct from 'string' or not(entry->>'to' ~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$') then raise exception 'Invalid schedule day/time' using errcode='22023';end if;
  if(entry->>'open')::boolean and entry->>'from'>=entry->>'to' then raise exception 'Closing must follow opening' using errcode='22023';end if;
  normalized:=normalized||jsonb_build_array(jsonb_build_object('day',days[i+1],'open',(entry->>'open')::boolean,'from',entry->>'from','to',entry->>'to'));
 end loop;
 foreach asset in array array[p_logo,p_cover] loop
  if asset is not null then
   expected_mime:=case split_part(asset,'.',2) when 'png' then 'image/png' when 'jpg' then 'image/jpeg' when 'webp' then 'image/webp' end;
   if not private.can_read_brand(asset) or split_part(asset,'/',1)<>p_clinic_id::text or not exists(select 1 from storage.objects where bucket_id='nego-clinic-branding' and name=asset and metadata->>'mimetype'=expected_mime and(metadata->>'size')::bigint between 1 and 5242880) then raise exception 'Brand image unavailable' using errcode='22023';end if;
  end if;
 end loop;
 select * into saved from public.clinics where id=p_clinic_id for update;
 if not found then raise exception 'Clinic unavailable' using errcode='42501';end if;
 if saved.config_revision is distinct from p_expected_revision then
  if saved.name=btrim(p_name) and saved.phone=btrim(p_phone) and saved.address=btrim(p_address) and saved.schedule=normalized and saved.duration=p_duration and saved.buffer=p_buffer and saved.logo_path is not distinct from p_logo and saved.cover_path is not distinct from p_cover then return next saved;return;end if;
  raise exception 'Clinic settings changed; reload' using errcode='40001';
 end if;
 update public.clinics set name=btrim(p_name),phone=btrim(p_phone),address=btrim(p_address),schedule=normalized,duration=p_duration,buffer=p_buffer,logo_path=p_logo,cover_path=p_cover,config_revision=saved.config_revision+1,config_updated_at=clock_timestamp(),config_updated_by=auth.uid() where id=p_clinic_id returning * into saved;
 return next saved;
end;$$;
revoke all on function public.get_clinic_settings(uuid),public.save_clinic_settings(uuid,text,text,text,jsonb,integer,integer,text,text,integer) from public,anon;
grant execute on function public.get_clinic_settings(uuid),public.save_clinic_settings(uuid,text,text,text,jsonb,integer,integer,text,text,integer) to authenticated;
commit;
