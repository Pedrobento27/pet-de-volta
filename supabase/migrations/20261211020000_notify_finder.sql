-- Aviso por e-mail ao tutor quando alguém deixa o contato na página da tag.
create extension if not exists pg_net with schema extensions;

alter table public.finder_messages
  add column if not exists notified_at timestamptz,
  add column if not exists notify_error text;

create or replace function public.notify_finder_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://cqzoxapghqtjxnchzqyk.supabase.co/functions/v1/notify-finder',
    body := jsonb_build_object('id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 5000
  );
  return new;
end $$;

revoke all on function public.notify_finder_message() from public, anon, authenticated;

drop trigger if exists trg_notify_finder_message on public.finder_messages;
create trigger trg_notify_finder_message
  after insert on public.finder_messages
  for each row execute function public.notify_finder_message();
