-- Lembretes do fim dos meses grátis: colunas de controle + execução diária às 9h (12:00 UTC).
alter table public.subscriptions
  add column if not exists reminder_7d_at timestamptz,
  add column if not exists reminder_1d_at timestamptz;

create extension if not exists pg_cron;

select cron.unschedule('trial-reminders') where exists (select 1 from cron.job where jobname = 'trial-reminders');
select cron.schedule(
  'trial-reminders',
  '0 12 * * *',
  $$ select net.http_post(
       url := 'https://cqzoxapghqtjxnchzqyk.supabase.co/functions/v1/trial-reminder',
       body := '{}'::jsonb,
       headers := '{"Content-Type": "application/json"}'::jsonb,
       timeout_milliseconds := 60000) $$
);
