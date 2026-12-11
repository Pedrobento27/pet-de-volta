// Assinatura do Plus (Mercado Pago, preapproval sem plano com status "pending").
// Ações (sempre do tutor logado): create { offer }, status, cancel | pause | reactivate.
// Preço, frequência e referência são definidos aqui; do navegador vem só a oferta e o e-mail do Mercado Pago.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SITE = 'https://petdevolta.app';
const ALLOWED_ORIGINS = new Set([SITE, 'https://www.petdevolta.app', 'https://pet-de-volta.vercel.app', 'http://localhost:3000']);

export const SUBSCRIPTION_OFFERS = {
  mensal: { reason: 'Pet de Volta Plus — mensal', amount: 6.9, frequency: 1 },
  anual: { reason: 'Pet de Volta Plus — anual', amount: 59.9, frequency: 12 },
} as const;
type Offer = keyof typeof SUBSCRIPTION_OFFERS;

const LIFECYCLE: Record<string, string> = { cancel: 'cancelled', pause: 'paused', reactivate: 'authorized' };

function cors(origin: string | null) {
  return {
    'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.has(origin) ? origin : SITE,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
    Vary: 'Origin',
  };
}

// Aplica no banco o estado de uma assinatura lida da API do Mercado Pago (fonte da verdade).
export async function syncPreapproval(db: any, token: string, preapprovalId: string) {
  const r = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(preapprovalId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) return { ok: false, status: r.status };
  const pa = await r.json();
  const m = /^plus:([0-9a-f-]{36}):(mensal|anual):\d+$/.exec(String(pa.external_reference ?? ''));
  if (!m) return { ok: false, reason: 'external_reference' };
  const [, userId, offer] = m as unknown as [string, string, Offer];
  const o = SUBSCRIPTION_OFFERS[offer];
  const ar = pa.auto_recurring ?? {};
  if (Number(ar.transaction_amount) !== o.amount || ar.currency_id !== 'BRL' || Number(ar.frequency) !== o.frequency) {
    return { ok: false, reason: 'termos divergentes' };
  }

  const { data: sub } = await db.from('subscriptions').select('*').eq('user_id', userId).maybeSingle();
  // Só aplica a assinatura que está ligada ao tutor (ou uma nova pendente que ele acabou de criar).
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
    Object.assign(update, { status: 'ativa', plan: offer, pending_plan: null, current_period_end: periodEnd });
  } else if (pa.status === 'paused') {
    Object.assign(update, { status: 'pausada' });
  } else if (pa.status === 'cancelled' || pa.status === 'canceled') {
    Object.assign(update, { status: 'cancelada', pending_plan: null });
  } else {
    update.pending_plan = offer; // pending: aguardando o tutor concluir no Mercado Pago
  }

  if (sub) await db.from('subscriptions').update(update).eq('user_id', userId);
  else await db.from('subscriptions').insert({ user_id: userId, plan: 'basico', status: 'expirada', ...update });
  return { ok: true, status: pa.status };
}

Deno.serve(async (req) => {
  const headers = cors(req.headers.get('origin'));
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405, headers });
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });

  const token = Deno.env.get('MP_ACCESS_TOKEN');
  if (!token) return reply({ error: 'Assinatura indisponível no momento.' }, 503);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const jwt = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const { data: auth } = jwt.split('.').length === 3 ? await db.auth.getUser(jwt) : { data: { user: null } };
  const user = auth?.user;
  if (!user) return reply({ error: 'Entre na sua conta para continuar.' }, 401);

  let b: any = {};
  try { b = JSON.parse((await req.text()).slice(0, 2000) || '{}'); } catch { return reply({ error: 'Dados inválidos.' }, 400); }
  const action = String(b.action ?? '');
  const { data: sub } = await db.from('subscriptions').select('*').eq('user_id', user.id).maybeSingle();

  if (action === 'status') {
    if (sub?.provider_subscription_id) await syncPreapproval(db, token, sub.provider_subscription_id);
    const { data: fresh } = await db.from('subscriptions')
      .select('plan, status, trial_ends_at, current_period_end, next_payment_at, mp_status, pending_plan')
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
  if (!Object.hasOwn(SUBSCRIPTION_OFFERS, offer)) return reply({ error: 'Escolha mensal ou anual.' }, 400);
  if (sub?.mp_status === 'authorized') return reply({ error: 'Você já tem o Plus ativo.' }, 409);
  if (sub?.mp_status === 'paused') return reply({ error: 'Sua assinatura está pausada. Use "Reativar" para voltar.' }, 409);

  const payerEmail = String(b.payerEmail ?? user.email ?? '').trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payerEmail)) return reply({ error: 'Informe o e-mail da sua conta Mercado Pago.' }, 400);

  const o = SUBSCRIPTION_OFFERS[offer];
  const ref = `plus:${user.id}:${offer}:${Date.now()}`;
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

  const update = { provider_subscription_id: pa.id, mp_status: pa.status, mp_external_reference: ref, pending_plan: offer, payer_email: payerEmail };
  if (sub) await db.from('subscriptions').update(update).eq('user_id', user.id);
  else await db.from('subscriptions').insert({ user_id: user.id, plan: 'basico', status: 'expirada', ...update });

  return reply({ init_point: pa.init_point });
});
