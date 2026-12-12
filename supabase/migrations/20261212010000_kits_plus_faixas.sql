-- Kits de tags (um nome por pet) e Plus com preço por faixa de pets (1, 2, 3, 4+).
alter table public.orders
  add column if not exists pet_names text[]
    check (pet_names is null or cardinality(pet_names) <= 10);

alter table public.subscriptions
  add column if not exists pets smallint not null default 1 check (pets between 1 and 4),
  add column if not exists pending_pets smallint check (pending_pets between 1 and 4),
  add column if not exists amount_cents int check (amount_cents >= 0);

-- Números do painel do admin em uma única chamada (só admin). Dias no fuso de São Paulo.
create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tz constant text := 'America/Sao_Paulo';
  month_start timestamptz := date_trunc('month', now() at time zone tz) at time zone tz;
  result jsonb;
begin
  if not public.has_role('admin') then
    raise exception 'Somente administradores';
  end if;

  with
  paid as (
    select * from public.orders where status in ('pago', 'em_producao', 'enviado', 'entregue')
  ),
  days as (
    select generate_series((now() at time zone tz)::date - 29, (now() at time zone tz)::date, interval '1 day')::date as d
  ),
  sales_series as (
    select d.d, count(p.id) as n, coalesce(sum(p.amount_cents), 0) as cents
    from days d left join paid p on (p.paid_at at time zone tz)::date = d.d
    group by d.d order by d.d
  ),
  scan_series as (
    select d.d, count(s.id) as n
    from days d left join public.scans s on (s.scanned_at at time zone tz)::date = d.d
    group by d.d order by d.d
  ),
  plus as (
    select
      count(*) filter (where mp_status = 'authorized') as assinantes,
      count(*) filter (where mp_status = 'authorized' and plan = 'mensal') as mensal,
      count(*) filter (where mp_status = 'authorized' and plan = 'anual') as anual,
      count(*) filter (where trial_ends_at > now() and coalesce(mp_status, '') <> 'authorized') as em_teste,
      count(*) filter (where trial_ends_at > now() and trial_ends_at <= now() + interval '7 days' and coalesce(mp_status, '') <> 'authorized') as teste_vencendo_7d,
      count(*) filter (where mp_status in ('cancelled', 'canceled')) as cancelados,
      coalesce(sum(case when plan = 'anual' then coalesce(amount_cents, 5990) / 12.0 else coalesce(amount_cents, 690) end)
        filter (where mp_status = 'authorized'), 0) as mrr
    from public.subscriptions
  )
  select jsonb_build_object(
    'pedidos', jsonb_build_object(
      'para_gravar', (select count(*) from public.orders where status = 'pago'),
      'gravando', (select count(*) from public.orders where status = 'em_producao'),
      'a_caminho', (select count(*) from public.orders where status = 'enviado'),
      'vendas_mes', (select count(*) from paid where paid_at >= month_start),
      'receita_mes_cents', (select coalesce(sum(amount_cents), 0) from paid where paid_at >= month_start),
      'vendas_total', (select count(*) from paid),
      'receita_total_cents', (select coalesce(sum(amount_cents), 0) from paid),
      'abandonados_7d', (select count(*) from public.orders where status = 'pendente' and created_at > now() - interval '7 days')
    ),
    'tags', jsonb_build_object(
      'total', (select count(*) from public.tags),
      'estoque', (select count(*) from public.tags where status = 'gerada'),
      'ativadas', (select count(*) from public.tags where status = 'ativada'),
      'ativadas_30d', (select count(*) from public.tags where activated_at > now() - interval '30 days')
    ),
    'plus', (select jsonb_build_object(
      'assinantes', assinantes, 'mensal', mensal, 'anual', anual, 'em_teste', em_teste,
      'teste_vencendo_7d', teste_vencendo_7d, 'cancelados', cancelados,
      'mrr_cents', round(mrr)
    ) from plus),
    'uso', jsonb_build_object(
      'tutores', (select count(*) from public.profiles where role = 'tutor'),
      'pets', (select count(*) from public.pets),
      'scans_7d', (select count(*) from public.scans where scanned_at > now() - interval '7 days'),
      'avisos_7d', (select count(*) from public.finder_messages where created_at > now() - interval '7 days')
    ),
    'serie_vendas', (select jsonb_agg(jsonb_build_object('d', d, 'n', n, 'cents', cents) order by d) from sales_series),
    'serie_scans', (select jsonb_agg(jsonb_build_object('d', d, 'n', n) order by d) from scan_series),
    'perdidos', coalesce((
      select jsonb_agg(jsonb_build_object('pet', p.name, 'desde', p.lost_since, 'tutor', pr.full_name, 'whatsapp', pr.whatsapp, 'code', t.code) order by p.lost_since desc)
      from public.pets p
      left join public.profiles pr on pr.id = p.owner_id
      left join public.tags t on t.pet_id = p.id
      where p.lost_mode
    ), '[]'::jsonb),
    'avisos_recentes', coalesce((
      select jsonb_agg(x order by x->>'quando' desc) from (
        select jsonb_build_object('quando', m.created_at, 'pet', p.name, 'quem', m.finder_name,
                                  'tem_local', m.lat is not null, 'erro_email', m.notify_error) as x
        from public.finder_messages m left join public.pets p on p.id = m.pet_id
        order by m.created_at desc limit 5
      ) s
    ), '[]'::jsonb)
  ) into result;

  return result;
end $$;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;
