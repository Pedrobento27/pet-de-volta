-- E-mail "Sua tag foi enviada": dispara quando o pedido passa para "enviado".
alter table public.orders add column if not exists shipped_notified_at timestamptz;

create or replace function public.notify_order_shipped() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'enviado' and old.status is distinct from 'enviado' and new.shipped_notified_at is null then
    perform net.http_post(
      url := 'https://cqzoxapghqtjxnchzqyk.supabase.co/functions/v1/notify-shipped',
      body := jsonb_build_object('id', new.id),
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 5000);
  end if;
  return new;
end $$;
revoke all on function public.notify_order_shipped() from public, anon, authenticated;

drop trigger if exists trg_notify_order_shipped on public.orders;
create trigger trg_notify_order_shipped after update of status on public.orders
  for each row execute function public.notify_order_shipped();
