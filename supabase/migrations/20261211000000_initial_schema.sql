-- Pet de Volta — estrutura inicial do banco (aplicada em 11/12/2026 no projeto Supabase "pet-de-volta", sa-east-1)

-- ===== Tipos =====
create type public.app_role as enum ('admin', 'partner', 'tutor');
create type public.partner_type as enum ('pet_shop', 'clinica', 'ong', 'outro');
create type public.tag_status as enum ('gerada', 'vendida', 'ativada', 'bloqueada');
create type public.pet_species as enum ('cao', 'gato', 'outro');
create type public.order_status as enum ('pendente', 'pago', 'em_producao', 'enviado', 'entregue', 'cancelado');
create type public.sub_plan as enum ('basico', 'trial', 'mensal', 'anual');
create type public.sub_status as enum ('trial', 'ativa', 'pausada', 'cancelada', 'expirada');

-- ===== Tabelas =====
create table public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type public.partner_type not null default 'pet_shop',
  cnpj text,
  city text default 'Belo Horizonte',
  referral_code text not null unique,
  commission_rate numeric(5,4) not null default 0.15 check (commission_rate >= 0 and commission_rate <= 1),
  owner_user_id uuid references auth.users(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  whatsapp text,
  role public.app_role not null default 'tutor',
  partner_id uuid references public.partners(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tag_batches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  quantity int not null check (quantity > 0 and quantity <= 1000),
  partner_id uuid references public.partners(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  species public.pet_species not null default 'cao',
  breed text,
  color text,
  photo_url text,
  health_notes text check (health_notes is null or char_length(health_notes) <= 500),
  lost_mode boolean not null default false,
  lost_since timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  status public.tag_status not null default 'gerada',
  batch_id uuid references public.tag_batches(id) on delete set null,
  partner_id uuid references public.partners(id) on delete set null,
  owner_id uuid references public.profiles(id) on delete set null,
  pet_id uuid unique references public.pets(id) on delete set null,
  activated_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_user_id uuid references auth.users(id) on delete set null,
  buyer_name text not null,
  buyer_email text not null,
  buyer_whatsapp text,
  engraving_name text check (engraving_name is null or char_length(engraving_name) <= 20),
  quantity int not null default 1 check (quantity between 1 and 10),
  amount_cents int not null check (amount_cents >= 0),
  status public.order_status not null default 'pendente',
  payment_provider text default 'mercadopago',
  payment_id text,
  partner_id uuid references public.partners(id) on delete set null,
  shipping jsonb,
  tracking_code text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table public.order_tags (
  order_id uuid not null references public.orders(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (order_id, tag_id)
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  plan public.sub_plan not null default 'trial',
  status public.sub_status not null default 'trial',
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  provider_subscription_id text unique,
  partner_id uuid references public.partners(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.scans (
  id uuid primary key default gen_random_uuid(),
  tag_id uuid not null references public.tags(id) on delete cascade,
  pet_id uuid references public.pets(id) on delete set null,
  scanned_at timestamptz not null default now(),
  approx_location text,
  lat double precision,
  lng double precision,
  accuracy double precision,
  user_agent text,
  ip_hash text,
  notified boolean not null default false
);

create table public.finder_messages (
  id uuid primary key default gen_random_uuid(),
  scan_id uuid references public.scans(id) on delete set null,
  tag_id uuid not null references public.tags(id) on delete cascade,
  pet_id uuid references public.pets(id) on delete set null,
  finder_name text not null check (char_length(finder_name) between 2 and 80),
  finder_phone text not null check (char_length(finder_phone) between 8 and 20),
  message text check (message is null or char_length(message) <= 500),
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now()
);

-- ===== Índices =====
create index on public.pets (owner_id);
create index on public.tags (owner_id);
create index on public.tags (batch_id);
create index on public.tags (partner_id);
create index on public.orders (buyer_user_id);
create index on public.orders (status);
create index on public.scans (tag_id, scanned_at desc);
create index on public.scans (ip_hash, scanned_at desc);
create index on public.finder_messages (pet_id, created_at desc);

-- ===== Funções auxiliares =====
create or replace function public.has_role(_role public.app_role)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = _role);
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end $$;

create trigger trg_profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger trg_pets_touch before update on public.pets for each row execute function public.touch_updated_at();
create trigger trg_subs_touch before update on public.subscriptions for each row execute function public.touch_updated_at();

-- Cria perfil ao cadastrar usuário
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, whatsapp)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'whatsapp')
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Impede que usuário comum mude o próprio papel ou parceiro
create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (new.role is distinct from old.role or new.partner_id is distinct from old.partner_id)
     and auth.uid() is not null
     and not public.has_role('admin') then
    raise exception 'Alteração de papel não permitida';
  end if;
  return new;
end $$;

create trigger trg_profiles_guard before update on public.profiles
for each row execute function public.guard_profile_role();

-- Gera código de tag: PDV-XXXX-XX, sem caracteres ambíguos (0, O, 1, I, L)
create or replace function public.generate_tag_code()
returns text language plpgsql set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  result text := 'PDV-';
  i int;
begin
  for i in 1..4 loop
    result := result || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  result := result || '-';
  for i in 1..2 loop
    result := result || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return result;
end $$;

-- Cria lote de tags (somente admin)
create or replace function public.create_tag_batch(_name text, _quantity int, _partner_id uuid default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  batch_id uuid;
  created int := 0;
begin
  if not public.has_role('admin') then
    raise exception 'Somente administradores podem criar lotes';
  end if;
  if _quantity < 1 or _quantity > 1000 then
    raise exception 'Quantidade deve ficar entre 1 e 1000';
  end if;
  insert into public.tag_batches (name, quantity, partner_id, created_by)
  values (_name, _quantity, _partner_id, auth.uid()) returning id into batch_id;
  while created < _quantity loop
    begin
      insert into public.tags (code, batch_id, partner_id)
      values (public.generate_tag_code(), batch_id, _partner_id);
      created := created + 1;
    exception when unique_violation then
      -- código repetido: tenta de novo
    end;
  end loop;
  return batch_id;
end $$;

-- Ativa a tag para o usuário logado e inicia 90 dias de Plus grátis
create or replace function public.activate_tag(_code text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  t public.tags%rowtype;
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
  return t.id;
end $$;

-- Vincula pet do usuário a uma tag dele
create or replace function public.link_pet_to_tag(_tag_id uuid, _pet_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.tags where id = _tag_id and owner_id = auth.uid()) then
    raise exception 'Tag não pertence a você';
  end if;
  if not exists (select 1 from public.pets where id = _pet_id and owner_id = auth.uid()) then
    raise exception 'Pet não pertence a você';
  end if;
  update public.tags set pet_id = null where pet_id = _pet_id and id <> _tag_id;
  update public.tags set pet_id = _pet_id where id = _tag_id;
end $$;

-- Dados públicos do pet (sem telefone, e-mail ou endereço do tutor)
create or replace function public.get_public_pet(_code text)
returns table (
  tag_code text, tag_status public.tag_status, pet_name text, species public.pet_species,
  breed text, color text, photo_url text, health_notes text, lost_mode boolean,
  tutor_first_name text, has_whatsapp boolean
)
language sql stable security definer set search_path = ''
as $$
  select t.code, t.status, p.name, p.species, p.breed, p.color, p.photo_url, p.health_notes, p.lost_mode,
         split_part(coalesce(pr.full_name, ''), ' ', 1), (pr.whatsapp is not null and pr.whatsapp <> '')
    from public.tags t
    left join public.pets p on p.id = t.pet_id
    left join public.profiles pr on pr.id = t.owner_id
   where t.code = upper(trim(_code));
$$;

-- ===== RLS =====
alter table public.partners enable row level security;
alter table public.profiles enable row level security;
alter table public.tag_batches enable row level security;
alter table public.pets enable row level security;
alter table public.tags enable row level security;
alter table public.orders enable row level security;
alter table public.order_tags enable row level security;
alter table public.subscriptions enable row level security;
alter table public.scans enable row level security;
alter table public.finder_messages enable row level security;

-- profiles
create policy "perfil: ver o próprio" on public.profiles for select to authenticated using (id = (select auth.uid()) or public.has_role('admin'));
create policy "perfil: editar o próprio" on public.profiles for update to authenticated using (id = (select auth.uid()) or public.has_role('admin')) with check (id = (select auth.uid()) or public.has_role('admin'));

-- pets
create policy "pets: dono vê" on public.pets for select to authenticated using (owner_id = (select auth.uid()) or public.has_role('admin'));
create policy "pets: dono cria" on public.pets for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "pets: dono edita" on public.pets for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "pets: dono apaga" on public.pets for delete to authenticated using (owner_id = (select auth.uid()));

-- tags
create policy "tags: dono, parceiro ou admin vê" on public.tags for select to authenticated using (
  owner_id = (select auth.uid())
  or public.has_role('admin')
  or (partner_id is not null and partner_id = (select p.partner_id from public.profiles p where p.id = (select auth.uid())))
);
create policy "tags: admin edita" on public.tags for update to authenticated using (public.has_role('admin')) with check (public.has_role('admin'));

-- tag_batches
create policy "lotes: admin" on public.tag_batches for select to authenticated using (public.has_role('admin'));

-- partners
create policy "parceiros: dono ou admin vê" on public.partners for select to authenticated using (owner_user_id = (select auth.uid()) or public.has_role('admin'));
create policy "parceiros: admin gerencia" on public.partners for all to authenticated using (public.has_role('admin')) with check (public.has_role('admin'));

-- orders
create policy "pedidos: comprador ou admin vê" on public.orders for select to authenticated using (buyer_user_id = (select auth.uid()) or public.has_role('admin'));
create policy "pedidos: admin edita" on public.orders for update to authenticated using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "pedido_tags: admin vê" on public.order_tags for select to authenticated using (public.has_role('admin'));

-- subscriptions
create policy "assinatura: dono ou admin vê" on public.subscriptions for select to authenticated using (user_id = (select auth.uid()) or public.has_role('admin'));

-- scans e mensagens: dono do pet vê
create policy "scans: dono do pet vê" on public.scans for select to authenticated using (
  public.has_role('admin') or exists (select 1 from public.tags t where t.id = scans.tag_id and t.owner_id = (select auth.uid()))
);
create policy "mensagens: dono do pet vê" on public.finder_messages for select to authenticated using (
  public.has_role('admin') or exists (select 1 from public.tags t where t.id = finder_messages.tag_id and t.owner_id = (select auth.uid()))
);

-- ===== Permissões de funções =====
revoke execute on function public.has_role(public.app_role) from public, anon;
grant execute on function public.has_role(public.app_role) to authenticated;
revoke execute on function public.create_tag_batch(text, int, uuid) from public, anon;
grant execute on function public.create_tag_batch(text, int, uuid) to authenticated;
revoke execute on function public.activate_tag(text) from public, anon;
grant execute on function public.activate_tag(text) to authenticated;
revoke execute on function public.link_pet_to_tag(uuid, uuid) from public, anon;
grant execute on function public.link_pet_to_tag(uuid, uuid) to authenticated;
revoke execute on function public.get_public_pet(text) from public, anon, authenticated;
revoke execute on function public.generate_tag_code() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.guard_profile_role() from public, anon, authenticated;
