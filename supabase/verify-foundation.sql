-- Read-only structural checks. Run after the migration in Supabase SQL Editor.
-- Does not create users, clinics, or patient records.
do $$
declare table_name text;
begin
  foreach table_name in array array['profiles','clinics','clinic_roles','clinic_memberships'] loop
    if not exists (
      select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname = table_name and c.relrowsecurity
    ) then raise exception 'Missing table or RLS disabled: %', table_name; end if;
    if has_table_privilege('anon', 'public.' || table_name, 'SELECT') then
      raise exception 'Anonymous SELECT granted: %', table_name;
    end if;
    if not exists(select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = table_name) then
      raise exception 'Missing policies: %', table_name;
    end if;
  end loop;
  if has_function_privilege('anon', 'public.create_clinic(text,text)', 'EXECUTE') then
    raise exception 'Anonymous clinic creation allowed';
  end if;
  if not has_function_privilege('authenticated', 'public.create_clinic(text,text)', 'EXECUTE') then
    raise exception 'Authenticated clinic creation unavailable';
  end if;
  if has_column_privilege('authenticated', 'public.clinics', 'owner_id', 'UPDATE')
    or has_column_privilege('authenticated', 'public.clinic_memberships', 'user_id', 'UPDATE')
    or has_column_privilege('authenticated', 'public.clinic_roles', 'clinic_id', 'UPDATE') then
    raise exception 'Sensitive ownership columns are writable';
  end if;
end;
$$;

select 'Foundation structural checks passed; still test isolation with authenticated accounts.' as result;
