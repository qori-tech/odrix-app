-- After migration 022 and successful test-daily-summary.sql.
-- Enable pg_cron in Supabase -> Integrations -> Cron first.
-- Activates real INTERNAL daily summaries only. No email or WhatsApp.
begin;
do $$begin
 if not exists(select 1 from pg_extension where extname='pg_cron') then raise exception 'Enable pg_cron in Supabase Integrations -> Cron first';end if;
 if to_regprocedure('private.generate_daily_agenda_summary(uuid,timestamp with time zone)') is null then raise exception 'Apply migration 022 first';end if;
end;$$;
select cron.schedule('nego-daily-agenda-summary','*/5 * * * *','select private.generate_daily_agenda_summary();');
select cron.alter_job(job_id:=jobid,active:=true) from cron.job where jobname='nego-daily-agenda-summary' and username=current_user;
commit;
