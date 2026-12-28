-- Run after migration 021 and the successful rollback test.
-- Enable pg_cron in Supabase -> Integrations -> Cron before executing this file.
-- This activates INTERNAL inbox reminders only; it sends no email or WhatsApp.
begin;
do $$begin
 if not exists(select 1 from pg_extension where extname='pg_cron') then raise exception 'Enable pg_cron in Supabase Integrations -> Cron first';end if;
 if to_regprocedure('private.generate_appointment_reminders(uuid,timestamp with time zone)') is null then raise exception 'Apply migration 021 first';end if;
end;$$;
select cron.schedule('nego-internal-appointment-reminders','* * * * *','select private.generate_appointment_reminders();');
select cron.alter_job(job_id:=jobid,active:=true) from cron.job where jobname='nego-internal-appointment-reminders' and username=current_user;
commit;
