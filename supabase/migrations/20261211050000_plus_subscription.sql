-- Assinatura do Plus pelo Mercado Pago (preapproval sem plano, status pending + init_point).
alter table public.subscriptions
  add column if not exists mp_status text,
  add column if not exists mp_external_reference text,
  add column if not exists pending_plan public.sub_plan,
  add column if not exists payer_email text,
  add column if not exists next_payment_at timestamptz;

-- Plus vale no teste grátis, na assinatura ativa e até o fim do período já pago (mesmo se cancelada/pausada).
create or replace function public.plus_active(_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select (s.status = 'trial' and s.trial_ends_at > now())
        or (s.status = 'ativa' and (s.current_period_end is null or s.current_period_end > now()))
        or (s.status in ('cancelada', 'pausada') and s.current_period_end > now())
        or (s.trial_ends_at > now())
    from public.subscriptions s where s.user_id = _user
  ), false);
$$;
revoke all on function public.plus_active(uuid) from public, anon, authenticated;
