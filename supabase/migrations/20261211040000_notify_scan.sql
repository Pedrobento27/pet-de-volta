-- Aviso de escaneamento (Plus): cada escaneamento chama a função notify-scan, que decide se avisa.
alter table public.scans add column if not exists emailed_at timestamptz;
create index if not exists scans_tag_emailed_idx on public.scans (tag_id, emailed_at desc) where emailed_at is not null;

create or replace function public.notify_scan() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.pet_id is not null then
    perform net.http_post(
      url := 'https://cqzoxapghqtjxnchzqyk.supabase.co/functions/v1/notify-scan',
      body := jsonb_build_object('id', new.id),
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 5000);
  end if;
  return new;
end $$;
revoke all on function public.notify_scan() from public, anon, authenticated;

drop trigger if exists trg_notify_scan on public.scans;
create trigger trg_notify_scan after insert on public.scans for each row execute function public.notify_scan();
