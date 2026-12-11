-- Checkout Pro (Mercado Pago): campos do pagamento e consulta pública do status.
alter table public.orders
  add column if not exists mp_preference_id text,
  add column if not exists mp_status text,
  add column if not exists mp_status_detail text,
  add column if not exists paid_notified_at timestamptz;

create unique index if not exists orders_payment_id_key on public.orders (payment_id) where payment_id is not null;

-- Página de retorno: o id do pedido é um UUID impossível de adivinhar; devolve só o necessário.
create or replace function public.get_order_status(_id uuid)
returns table (status public.order_status, mp_status text, buyer_first_name text, amount_cents int)
language sql stable security definer set search_path = '' as $$
  select o.status, o.mp_status, split_part(o.buyer_name, ' ', 1), o.amount_cents
  from public.orders o where o.id = _id;
$$;
revoke all on function public.get_order_status(uuid) from public;
grant execute on function public.get_order_status(uuid) to anon, authenticated;
