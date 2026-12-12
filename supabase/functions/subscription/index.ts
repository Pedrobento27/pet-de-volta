// Assinatura do Plus (Mercado Pago, preapproval sem plano com status "pending").
// Ações do tutor logado: create { offer, pets }, status, cancel | pause | reactivate.
// Ações da compra (sem login, pelo id do pedido): order-start { orderId, payerEmail }, order-sync { orderId }.
// Preço, frequência e referência são definidos aqui; do navegador vem só a oferta e o e-mail do Mercado Pago.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SITE = 'https://petdevolta.app';
const ALLOWED_ORIGINS = new Set([SITE, 'https://www.petdevolta.app', 'https://pet-de-volta.vercel.app', 'http://localhost:3000']);

// Plus por faixa de pets (1, 2, 3, 4+): mensal R$ 5,90 / 7,90 / 9,90 / 11,90 · anual (10 meses) R$ 58,90 / 78,90 / 98,90 / 118,90.
const PLUS_PRICES = {
  mensal: { frequency: 1, amounts: [5.9, 7.9, 9.9, 11.9] },
  anual: { frequency: 12, amounts: [58.9, 78.9, 98.9, 118.9] },
} as const;
// Tabelas anteriores: assinaturas já criadas com elas continuam válidas.
const OLD_AMOUNTS = { mensal: [[3.9, 5.9, 7.9, 9.9], [6.9]], anual: [[38.9, 58.9, 78.9, 98.9], [59.9]] } as const;
type Offer = keyof typeof PLUS_PRICES;
const petsLabel = (n: number) => (n >= 4 ? '4 ou mais pets' : n === 1 ? '1 pet' : `${n} pets`);
function plusTerms(offer: Offer, pets: number) {
  const p = PLUS_PRICES[offer];
  return { reason: `Pet de Volta Plus — ${offer} · ${petsLabel(pets)}`, amount: p.amounts[pets - 1], frequency: p.frequency };
}
function amountAccepted(offer: Offer, pets: number, amount: number) {
  if (PLUS_PRICES[offer].amounts[pets - 1] === amount) return true;
  return OLD_AMOUNTS[offer].some((table) => (table.length === 1 ? table[0] : table[pets - 1]) === amount);
}
// Referências: plus:{user}:{oferta}:{pets}:{ts} (assinatura pelo painel) ou plusorder:{pedido}:{oferta}:{pets}:{ts} (na compra).
function parseRef(ref: string) {
  const m = /^(plus|plusorder):([0-9a-f-]{36}):(mensal|anual):(?:([1-4]):)?\d+$/.exec(ref);
  if (!m) return null;
  return { kind: m[1] === 'plus' ? 'user' : 'order', id: m[2], offer: m[3] as Offer, pets: m[4] ? Number(m[4]) : 1 } as const;
}

// Primeira cobrança da assinatura feita na compra: 3 meses + 10 dias de entrega depois do pagamento.
function firstChargeAfterPurchase(paidAt: string | null) {
  const d = new Date(paidAt ?? Date.now());
  d.setUTCMonth(d.getUTCMonth() + 3);
  d.setUTCDate(d.getUTCDate() + 10);
  const min = Date.now() + 2 * 86_400_000;
  return new Date(Math.max(d.getTime(), min));
}

const LIFECYCLE: Record<string, string> = { cancel: 'cancelled', pause: 'paused', reactivate: 'authorized' };
const PAID = ['pago', 'em_producao', 'enviado', 'entregue'];

function cors(origin: string | null) {
  return {
    'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.has(origin) ? origin : SITE,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
    Vary: 'Origin',
  };
}

// Aplica no banco o estado de uma assinatura lida da API do Mercado Pago (fonte da verdade).
async function applyToUser(db: any, userId: string, pa: any, offer: Offer, pets: number, amount: number) {
  const { data: sub } = await db.from('subscriptions').select('*').eq('user_id', userId).maybeSingle();
  // Só aplica a assinatura ligada ao tutor (ou uma nova pendente que ele acabou de criar).
  if (sub?.provider_subscription_id && sub.provider_subscription_id !== pa.id && sub.mp_status === 'authorized' && pa.status !== 'authorized') {
    return { ok: true, ignored: 'outra assinatura vigente' };
  }
  const next = pa.next_payment_date ? new Date(pa.next_payment_date).toISOString() : null;
  const trialEnd = sub?.trial_ends_at ? new Date(sub.trial_ends_at).getTime() : 0;
  const periodEnd = next ? new Date(Math.max(new Date(next).getTime(), trialEnd)).toISOString() : sub?.current_period_end ?? null;

  const update: Record<string, unknown> = {
    provider_subscription_id: pa.id,
    mp_status: pa.status,
    mp_external_reference: pa.external_reference,
    payer_email: pa.payer_email ?? sub?.payer_email ?? null,
    next_payment_at: next,
  };
  if (pa.status === 'authorized') {
    Object.assign(update, { status: 'ativa', plan: offer, pets, amount_cents: Math.round(amount * 100), pending_plan: null, pending_pets: null, current_period_end: periodEnd });
  } else if (pa.status === 'paused') {
    Object.assign(update, { status: 'pausada' });
  } else if (pa.status === 'cancelled' || pa.status === 'canceled') {
    Object.assign(update, { status: 'cancelada', pending_plan: null, pending_pets: null });
  } else {
    update.pending_plan = offer; // pending: aguardando o tutor concluir no Mercado Pago
    update.pending_pets = pets;
  }
  if (sub) await db.from('subscriptions').update(update).eq('user_id', userId);
  else await db.from('subscriptions').insert({ user_id: userId, plan: 'basico', status: 'expirada', ...update });
  return { ok: true, status: pa.status };
}

export async function syncPreapproval(db: any, token: string, preapprovalId: string) {
  const r = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(preapprovalId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) return { ok: false, status: r.status };
  const pa = await r.json();
  const ref = parseRef(String(pa.external_reference ?? ''));
  if (!ref) return { ok: false, reason: 'external_reference' };
  const ar = pa.auto_recurring ?? {};
  const amount = Number(ar.transaction_amount);
  if (!amountAccepted(ref.offer, ref.pets, amount) || ar.currency_id !== 'BRL' || Number(ar.frequency) !== PLUS_PRICES[ref.offer].frequency) {
    return { ok: false, reason: 'termos divergentes' };
  }

  if (ref.kind === 'user') return applyToUser(db, ref.id, pa, ref.offer, ref.pets, amount);

  // Assinatura feita na compra: guarda no pedido e liga à conta quando ela existir.
  const { data: order } = await db.from('orders').select('id, buyer_user_id, buyer_email, plus_linked_user, preapproval_id').eq('id', ref.id).maybeSingle();
  if (!order) return { ok: false, reason: 'pedido' };
  if (order.preapproval_id && order.preapproval_id !== pa.id && pa.status !== 'authorized') return { ok: true, ignored: 'outra assinatura do pedido' };
  await db.from('orders').update({ preapproval_id: pa.id, preapproval_status: pa.status }).eq('id', order.id);

  let userId: string | null = order.plus_linked_user ?? order.buyer_user_id ?? null;
  if (!userId && order.buyer_email) {
    const { data: prof } = await db.from('profiles').select('id').ilike('email', order.buyer_email).limit(1).maybeSingle();
    userId = prof?.id ?? null;
  }
  if (!userId) return { ok: true, status: pa.status, linked: false };
  if (pa.status === 'authorized' && !order.plus_linked_user) {
    await db.rpc('link_order_plus', { _order_id: order.id, _user: userId });
    return { ok: true, status: pa.status, linked: true };
  }
  return applyToUser(db, userId, pa, ref.offer, ref.pets, amount);
}

async function getInitPoint(token: string, id: string) {
  const r = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const pa = await r.json();
  return pa.status === 'pending' && pa.init_point ? String(pa.init_point) : null;
}

Deno.serve(async (req) => {
  const headers = cors(req.headers.get('origin'));
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405, headers });
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });

  const token = Deno.env.get('MP_ACCESS_TOKEN');
  if (!token) return reply({ error: 'Assinatura indisponível no momento.' }, 503);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  let b: any = {};
  try { b = JSON.parse((await req.text()).slice(0, 2000) || '{}'); } catch { return reply({ error: 'Dados inválidos.' }, 400); }
  const action = String(b.action ?? '');

  // ===== Assinatura pré-aprovada na compra (sem login) =====
  if (action === 'order-start' || action === 'order-sync') {
    const orderId = String(b.orderId ?? '');
    if (!/^[0-9a-f-]{36}$/i.test(orderId)) return reply({ error: 'Pedido inválido.' }, 400);
    const { data: o } = await db.from('orders')
      .select('id, status, paid_at, buyer_email, plus_opt_in, plus_offer, plus_pets, plus_start_at, preapproval_id, preapproval_status')
      .eq('id', orderId).maybeSingle();
    if (!o || !o.plus_opt_in) return reply({ error: 'Este pedido não tem a assinatura do Plus.' }, 404);

    if (action === 'order-sync') {
      if (o.preapproval_id) await syncPreapproval(db, token, o.preapproval_id);
      const { data: fresh } = await db.from('orders').select('preapproval_status, plus_start_at').eq('id', orderId).maybeSingle();
      return reply({ status: fresh?.preapproval_status ?? null, startAt: fresh?.plus_start_at ?? null });
    }

    if (!PAID.includes(o.status)) return reply({ error: 'O pagamento da tag ainda não foi confirmado.' }, 409);
    if (o.preapproval_status === 'authorized') return reply({ error: 'A assinatura deste pedido já está autorizada.' }, 409);
    if (o.preapproval_id && o.preapproval_status === 'pending') {
      const again = await getInitPoint(token, o.preapproval_id);
      if (again) return reply({ init_point: again });
    }

    const payerEmail = String(b.payerEmail ?? o.buyer_email ?? '').trim().toLowerCase().slice(0, 120);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payerEmail)) return reply({ error: 'Informe o e-mail da sua conta Mercado Pago.' }, 400);
    const offer: Offer = o.plus_offer === 'anual' ? 'anual' : 'mensal';
    const pets = Math.min(Math.max(Number(o.plus_pets ?? 1), 1), 4);
    const t = plusTerms(offer, pets);
    const start = o.plus_start_at ? new Date(o.plus_start_at) : firstChargeAfterPurchase(o.paid_at);
    const ref = `plusorder:${o.id}:${offer}:${pets}:${Date.now()}`;

    const r = await fetch('https://api.mercadopago.com/preapproval', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reason: t.reason,
        external_reference: ref,
        payer_email: payerEmail,
        auto_recurring: { frequency: t.frequency, frequency_type: 'months', transaction_amount: t.amount, currency_id: 'BRL', start_date: start.toISOString() },
        back_url: `${SITE}/comprar/obrigado?pedido=${o.id}&assinatura=1`,
        status: 'pending',
      }),
    });
    const pa = await r.json().catch(() => null);
    if (!r.ok || !pa?.init_point) {
      console.error('order preapproval error', r.status, pa?.message ?? '');
      const msg = String(pa?.message ?? '');
      if (/payer|email/i.test(msg)) return reply({ error: 'O Mercado Pago não aceitou esse e-mail. Use o e-mail da sua conta Mercado Pago.' }, 400);
      return reply({ error: 'Não foi possível abrir a autorização agora. Tente de novo em instantes.' }, 502);
    }
    await db.from('orders').update({ preapproval_id: pa.id, preapproval_status: pa.status, plus_start_at: start.toISOString() }).eq('id', o.id);
    return reply({ init_point: pa.init_point });
  }

  // ===== Ações do tutor logado =====
  const jwt = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const { data: auth } = jwt.split('.').length === 3 ? await db.auth.getUser(jwt) : { data: { user: null } };
  const user = auth?.user;
  if (!user) return reply({ error: 'Entre na sua conta para continuar.' }, 401);

  const { data: sub } = await db.from('subscriptions').select('*').eq('user_id', user.id).maybeSingle();

  if (action === 'status') {
    if (sub?.provider_subscription_id) await syncPreapproval(db, token, sub.provider_subscription_id);
    const { data: fresh } = await db.from('subscriptions')
      .select('plan, pets, amount_cents, status, trial_ends_at, current_period_end, next_payment_at, mp_status, pending_plan, pending_pets')
      .eq('user_id', user.id).maybeSingle();
    return reply({ subscription: fresh });
  }

  if (Object.hasOwn(LIFECYCLE, action)) {
    if (!sub?.provider_subscription_id) return reply({ error: 'Você não tem assinatura para alterar.' }, 400);
    const r = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(sub.provider_subscription_id)}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: LIFECYCLE[action] }),
    });
    if (!r.ok) {
      console.error('lifecycle', action, r.status);
      return reply({ error: 'Não foi possível alterar a assinatura agora. Tente de novo.' }, 502);
    }
    await syncPreapproval(db, token, sub.provider_subscription_id);
    return reply({ ok: true });
  }

  if (action !== 'create') return reply({ error: 'Ação inválida.' }, 400);

  const offer = String(b.offer) as Offer;
  if (!Object.hasOwn(PLUS_PRICES, offer)) return reply({ error: 'Escolha mensal ou anual.' }, 400);
  const pets = Number(b.pets ?? 1);
  if (!Number.isInteger(pets) || pets < 1 || pets > 4) return reply({ error: 'Escolha quantos pets (1 a 4 ou mais).' }, 400);
  if (sub?.mp_status === 'authorized') return reply({ error: 'Você já tem o Plus ativo.' }, 409);
  if (sub?.mp_status === 'paused') return reply({ error: 'Sua assinatura está pausada. Use "Reativar" para voltar.' }, 409);

  const payerEmail = String(b.payerEmail ?? user.email ?? '').trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payerEmail)) return reply({ error: 'Informe o e-mail da sua conta Mercado Pago.' }, 400);

  const o = plusTerms(offer, pets);
  const ref = `plus:${user.id}:${offer}:${pets}:${Date.now()}`;
  // A cobrança começa quando acabam os meses grátis (se ainda houver).
  const trialEnd = sub?.trial_ends_at ? new Date(sub.trial_ends_at) : null;
  const startDate = trialEnd && trialEnd.getTime() > Date.now() + 60_000 ? trialEnd.toISOString() : undefined;

  const r = await fetch('https://api.mercadopago.com/preapproval', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      reason: o.reason,
      external_reference: ref,
      payer_email: payerEmail,
      auto_recurring: {
        frequency: o.frequency,
        frequency_type: 'months',
        transaction_amount: o.amount,
        currency_id: 'BRL',
        ...(startDate ? { start_date: startDate } : {}),
      },
      back_url: `${SITE}/assinar?retorno=1`,
      status: 'pending',
    }),
  });
  const pa = await r.json().catch(() => null);
  if (!r.ok || !pa?.init_point) {
    console.error('preapproval error', r.status, pa?.message ?? '', pa?.cause?.[0]?.code ?? '');
    const msg = String(pa?.message ?? '');
    if (/payer|email/i.test(msg)) return reply({ error: 'O Mercado Pago não aceitou esse e-mail. Use o e-mail da sua conta Mercado Pago.' }, 400);
    return reply({ error: 'Não foi possível abrir a assinatura. Tente de novo em instantes.' }, 502);
  }

  const update = { provider_subscription_id: pa.id, mp_status: pa.status, mp_external_reference: ref, pending_plan: offer, pending_pets: pets, payer_email: payerEmail };
  if (sub) await db.from('subscriptions').update(update).eq('user_id', user.id);
  else await db.from('subscriptions').insert({ user_id: user.id, plan: 'basico', status: 'expirada', ...update });

  return reply({ init_point: pa.init_point });
});
