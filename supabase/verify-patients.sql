-- Structural checks only. Does not read or write patient records.
do $$
declare table_name text;
begin
  foreach table_name in array array['patients','patient_intakes'] loop
    if not exists (
      select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname='public' and c.relname=table_name and c.relrowsecurity
    ) then raise exception 'Missing table or RLS: %', table_name; end if;
    if has_table_privilege('anon', 'public.' || table_name, 'SELECT') then
      raise exception 'Anonymous access: %', table_name;
    end if;
    if has_table_privilege('authenticated', 'public.' || table_name, 'INSERT,UPDATE,DELETE') then
      raise exception 'Direct writes must be denied: %', table_name;
    end if;
  end loop;
  if has_function_privilege('anon', 'public.save_patient(uuid,text,text,date,text,text,text,text,uuid,text,uuid,timestamptz,text)', 'EXECUTE') then
    raise exception 'Anonymous RPC access';
  end if;
end;
$$;
select 'Patient structural checks passed; authenticated isolation tests still required.' as result;
