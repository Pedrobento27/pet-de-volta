-- Plus: carteirinha de saúde, segundo tutor e assinatura pré-aprovada na compra.

-- Plus ativo para o usuário logado (para o painel e as regras de acesso).
create or replace function public.my_plus_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.plus_active(auth.uid());
$$;
revoke all on function public.my_plus_active() from public, anon;
grant execute on function public.my_plus_active() to authenticated;

-- ===== Carteirinha de saúde =====
create table public.health_records (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets(id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('vacina', 'vermifugo', 'antipulgas', 'consulta', 'exame', 'medicamento', 'outro')),
  title text not null check (char_length(title) between 1 and 80),
  applied_on date,
  next_due date,
  notes text check (notes is null or char_length(notes) <= 300),
  reminded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index health_records_pet_idx on public.health_records (pet_id);
create index health_records_due_idx on public.health_records (next_due) where reminded_at is null;
create trigger health_records_touch before update on public.health_records
  for each row execute function public.touch_updated_at();
alter table public.health_records enable row level security;

-- Todos veem e apagam o que é seu; criar e editar exige o Plus ativo (quem sai do Plus não perde nada, só não edita).
create policy "saude: dono vê" on public.health_records for select to authenticated
  using (owner_id = (select auth.uid()) or public.has_role('admin'));
create policy "saude: dono apaga" on public.health_records for delete to authenticated
  using (owner_id = (select auth.uid()));
create policy "saude: dono com Plus cria" on public.health_records for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.pets p where p.id = pet_id and p.owner_id = (select auth.uid()))
    and (select public.my_plus_active())
  );
create policy "saude: dono com Plus edita" on public.health_records for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.pets p where p.id = pet_id and p.owner_id = (select auth.uid()))
    and (select public.my_plus_active())
  );

-- ===== Segundo tutor =====
create table public.co_tutors (
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  email text check (email is null or (char_length(email) <= 120 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$')),
  whatsapp text check (whatsapp is null or whatsapp ~ '^\d{10,13}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger co_tutors_touch before update on public.co_tutors
  for each row execute function public.touch_updated_at();
alter table public.co_tutors enable row level security;
create policy "segundo tutor: dono vê" on public.co_tutors for select to authenticated
  using (owner_id = (select auth.uid()) or public.has_role('admin'));
create policy "segundo tutor: dono apaga" on public.co_tutors for delete to authenticated
  using (owner_id = (select auth.uid()));
create policy "segundo tutor: dono com Plus cria" on public.co_tutors for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select public.my_plus_active()));
create policy "segundo tutor: dono com Plus edita" on public.co_tutors for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and (select public.my_plus_active()));

-- Página pública: primeiro nome do segundo tutor e se tem WhatsApp (só com o Plus ativo; nunca o número).
create or replace function public.get_co_tutor(_code text)
returns table (first_name text, has_whatsapp boolean)
language sql stable security definer set search_path = '' as $$
  select split_part(c.full_name, ' ', 1), (c.whatsapp is not null)
    from public.tags t
    join public.co_tutors c on c.owner_id = t.owner_id
   where t.code = upper(trim(_code)) and t.status = 'ativada' and public.plus_active(t.owner_id);
$$;
revoke all on function public.get_co_tutor(text) from public;
grant execute on function public.get_co_tutor(text) to anon, authenticated;

-- Número só para montar o link do WhatsApp na hora do clique (como o do tutor principal).
create or replace function public.get_co_contact_whatsapp(_code text)
returns text language sql stable security definer set search_path = '' as $$
  select c.whatsapp
    from public.tags t
    join public.co_tutors c on c.owner_id = t.owner_id
   where t.code = upper(trim(_code)) and t.status = 'ativada' and c.whatsapp is not null
     and public.plus_active(t.owner_id);
$$;
revoke all on function public.get_co_contact_whatsapp(text) from public;
grant execute on function public.get_co_contact_whatsapp(text) to anon, authenticated;

-- ===== Assinatura pré-aprovada na compra =====
alter table public.orders
  add column if not exists plus_opt_in boolean not null default false,
  add column if not exists plus_offer text check (plus_offer in ('mensal', 'anual')),
  add column if not exists plus_pets smallint check (plus_pets between 1 and 4),
  add column if not exists plus_start_at timestamptz,
  add column if not exists preapproval_id text,
  add column if not exists preapproval_status text,
  add column if not exists plus_linked_user uuid references public.profiles(id) on delete set null,
  add column if not exists plus_reminded_at timestamptz;

-- Liga a assinatura pré-aprovada de um pedido à conta do tutor (na ativação ou quando o aviso chega).
create or replace function public.link_order_plus(_order_id uuid, _user uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  o public.orders%rowtype;
begin
  select * into o from public.orders where id = _order_id for update;
  if not found or o.preapproval_id is null or o.preapproval_status <> 'authorized' then
    return false;
  end if;
  if o.plus_linked_user is not null and o.plus_linked_user <> _user then
    return false;
  end if;
  insert into public.subscriptions (user_id, plan, status, trial_ends_at, current_period_end,
                                    provider_subscription_id, mp_status, mp_external_reference, pets,
                                    payer_email, next_payment_at)
  values (_user, o.plus_offer::public.sub_plan, 'ativa', o.plus_start_at, o.plus_start_at,
          o.preapproval_id, 'authorized', null, coalesce(o.plus_pets, 1), o.buyer_email, o.plus_start_at)
  on conflict (user_id) do update
    set plan = excluded.plan, status = 'ativa',
        trial_ends_at = greatest(coalesce(public.subscriptions.trial_ends_at, excluded.trial_ends_at), excluded.trial_ends_at),
        current_period_end = greatest(coalesce(public.subscriptions.current_period_end, excluded.current_period_end), excluded.current_period_end),
        provider_subscription_id = excluded.provider_subscription_id, mp_status = 'authorized',
        pets = excluded.pets, payer_email = coalesce(public.subscriptions.payer_email, excluded.payer_email),
        next_payment_at = excluded.next_payment_at, pending_plan = null, pending_pets = null
    where public.subscriptions.mp_status is distinct from 'authorized'
       or public.subscriptions.provider_subscription_id = excluded.provider_subscription_id;
  update public.orders set plus_linked_user = _user where id = _order_id;
  return true;
end $$;
revoke all on function public.link_order_plus(uuid, uuid) from public, anon, authenticated;

-- Ativação: cria os 3 meses grátis e, se houver compra com assinatura pré-aprovada no mesmo e-mail, liga ela à conta.
create or replace function public.activate_tag(_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  t public.tags%rowtype;
  o record;
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null then
    raise exception 'Faça login para ativar a tag';
  end if;
  select * into t from public.tags where code = upper(trim(_code)) for update;
  if not found then
    raise exception 'Tag não encontrada';
  end if;
  if t.status = 'bloqueada' then
    raise exception 'Esta tag está bloqueada';
  end if;
  if t.owner_id is not null and t.owner_id <> auth.uid() then
    raise exception 'Esta tag já foi ativada por outra pessoa';
  end if;
  update public.tags
     set owner_id = auth.uid(), status = 'ativada', activated_at = coalesce(activated_at, now())
   where id = t.id;
  insert into public.subscriptions (user_id, plan, status, trial_ends_at, partner_id)
  values (auth.uid(), 'trial', 'trial', now() + interval '90 days', t.partner_id)
  on conflict (user_id) do nothing;

  for o in
    select id from public.orders
     where preapproval_status = 'authorized' and plus_linked_user is null
       and (buyer_user_id = auth.uid() or (me <> '' and lower(buyer_email) = me))
     order by paid_at desc nulls last
     limit 1
  loop
    perform public.link_order_plus(o.id, auth.uid());
  end loop;
  return t.id;
end $$;

-- Status do pedido para a página "obrigado" (sem dados pessoais além do primeiro nome).
drop function if exists public.get_order_status(uuid);
create function public.get_order_status(_id uuid)
returns table (status public.order_status, mp_status text, buyer_first_name text, amount_cents int,
               quantity int, plus_opt_in boolean, plus_offer text, plus_pets smallint,
               plus_start_at timestamptz, preapproval_status text)
language sql stable security definer set search_path = '' as $$
  select o.status, o.mp_status, split_part(o.buyer_name, ' ', 1), o.amount_cents,
         o.quantity, o.plus_opt_in, o.plus_offer, o.plus_pets, o.plus_start_at, o.preapproval_status
    from public.orders o where o.id = _id;
$$;
revoke all on function public.get_order_status(uuid) from public;
grant execute on function public.get_order_status(uuid) to anon, authenticated;

-- Lembrete da próxima dose: todo dia às 9h30 (Brasília).
select cron.schedule(
  'health-reminders',
  '30 12 * * *',
  $cron$
  select net.http_post(
    url := 'https://cqzoxapghqtjxnchzqyk.supabase.co/functions/v1/health-reminder',
    body := '{}'::jsonb,
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 60000
  );
  $cron$
);
