// Recebe as notificações do Mercado Pago, confirma o pagamento na API e atualiza o pedido.
// A fonte da verdade é sempre GET /v1/payments/{id} com o nosso token: o corpo da notificação
// só diz QUAL pagamento consultar. Pedidos pagos disparam (uma única vez) os e-mails de confirmação.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SITE = 'https://petdevolta.app';
const FROM = 'Pet de Volta <nao-responda@petdevolta.app>';
const REPLY_TO = 'contato@petdevolta.app';
const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const kitLabel = (n: number) => (n === 1 ? 'sua Tag Pet de Volta' : n === 2 ? 'seu Kit Dupla (2 tags)' : n === 3 ? 'seu Kit Família (3 tags)' : `seu kit com ${n} tags`);
const namesOf = (o: any) => (Array.isArray(o.pet_names) ? o.pet_names.filter(Boolean) : o.engraving_name ? [o.engraving_name] : []);

// Mesmo catálogo e mesma sincronização da função "subscription" (manter os dois iguais).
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

async function syncPreapproval(db: any, token: string, preapprovalId: string) {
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

const enc = new TextEncoder();
async function hmacHex(secret: string, msg: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function emailShell(title: string, eyebrow: string, preheader: string, body: string, footer: string) {
  const P = '#3D34B5', PD = '#15123F', D = '#2DD4A8', BG = '#F5F4FB', TX = '#1F2433', TS = '#5B6275', BD = '#E4E3EF';
  const ft = "'Poppins', 'Segoe UI', Arial, sans-serif", fx = "'Inter', 'Segoe UI', Arial, sans-serif";
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(title)}</title>
<style>body{margin:0;padding:0;background:${BG}}a{color:${P}}@media (max-width:620px){.container{width:100%!important}.px{padding-left:24px!important;padding-right:24px!important}}</style></head>
<body style="margin:0; padding:0; background:${BG};">
<div style="display:none; max-height:0; overflow:hidden; opacity:0;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BG};"><tr><td align="center" style="padding:32px 12px;">
<table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px; max-width:600px;">
<tr><td align="center" style="padding:0 0 20px;"><a href="${SITE}" style="text-decoration:none;"><img src="${SITE}/logo-mark.png" width="48" height="48" alt="" style="display:inline-block; vertical-align:middle; border:0;"><span style="display:inline-block; vertical-align:middle; margin-left:10px; font-family:${ft}; font-weight:800; font-size:22px; color:${P};">Pet de Volta</span></a></td></tr>
<tr><td style="background:#FFFFFF; border:1px solid ${BD}; border-radius:16px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td class="px" style="background:${P}; background-image:linear-gradient(135deg, ${P} 0%, ${PD} 100%); border-radius:16px 16px 0 0; padding:36px 40px;"><div style="font-family:${fx}; font-size:13px; font-weight:600; letter-spacing:1px; text-transform:uppercase; color:${D};">${esc(eyebrow)}</div><div style="font-family:${ft}; font-weight:800; font-size:28px; line-height:1.15; color:#FFFFFF; margin-top:8px;">${esc(title)}</div></td></tr>
<tr><td class="px" style="padding:32px 40px 36px; font-family:${fx}; font-size:16px; line-height:1.6; color:${TX};">${body}</td></tr></table></td></tr>
<tr><td align="center" class="px" style="padding:24px 40px 0; font-family:${fx}; font-size:12px; line-height:1.6; color:${TS};"><div style="font-family:${ft}; font-weight:700; font-size:13px; color:${P};">Seu pet nunca anda sozinho.</div><div style="margin-top:6px;">${footer}</div><div style="margin-top:6px;">Pet de Volta · Belo Horizonte, MG · <a href="mailto:${REPLY_TO}" style="color:${TS};">${REPLY_TO}</a></div></td></tr>
</table></td></tr></table></body></html>`;
}

function box(lines: string[]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px; background:#F5F4FB; border-radius:16px;"><tr><td style="padding:18px 20px; font-size:15px; line-height:1.7;">${lines.join('<br>')}</td></tr></table>`;
}

async function sendEmails(order: any, paymentId: string) {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) return 'RESEND_API_KEY ausente';
  const s = order.shipping ?? {};
  const endereco = `${s.street}, ${s.number}${s.complement ? ` - ${s.complement}` : ''} · ${s.district} · ${s.city}/${s.uf} · CEP ${String(s.cep).replace(/(\d{5})(\d{3})/, '$1-$2')}`;
  const first = String(order.buyer_name).split(' ')[0];
  const pedido = String(order.id).slice(0, 8).toUpperCase();

  const buyer = emailShell(
    'Pedido confirmado!',
    `Pedido ${pedido}`,
    'Recebemos seu pagamento. Agora é gravar e enviar.',
    `<p style="margin:0 0 16px;">Oi, ${esc(first)}! Recebemos o pagamento de <strong>${esc(kitLabel(order.quantity ?? 1))}</strong>. Agora ${(order.quantity ?? 1) > 1 ? 'as tags vão' : 'ela vai'} ser gravada${(order.quantity ?? 1) > 1 ? 's' : ''} a laser e enviada${(order.quantity ?? 1) > 1 ? 's' : ''} para:</p>` +
      box([esc(endereco)]) +
      `<p style="margin:0 0 16px;">Quando chegar, escaneie cada QR Code com a câmera do celular para ativar e cadastrar seu pet. ${order.plus_opt_in ? 'Os <strong>3 meses grátis do Plus</strong> já estão garantidos para a casa toda.' : 'Os <strong>3 meses do Plus</strong> começam a contar na ativação.'}</p>` +
      (order.plus_opt_in && order.preapproval_status !== 'authorized'
        ? `<p style="margin:0 0 16px;">Você escolheu continuar com o Plus depois dos 3 meses grátis. Falta só autorizar o cartão: <a href="${SITE}/comprar/obrigado?pedido=${order.id}" style="font-weight:600;">concluir a autorização</a>. Nada é cobrado agora.</p>`
        : '') +
      `<p style="margin:0; font-size:13px; color:#5B6275;">Valor pago: ${brl(order.amount_cents)} · Frete grátis · Pagamento ${esc(paymentId)}</p>`,
    'Você recebeu este e-mail porque fez uma compra em petdevolta.app.',
  );
  const admin = emailShell(
    'Nova venda: Tag Pet de Volta',
    `Pedido ${pedido}`,
    `${order.buyer_name} comprou ${order.quantity ?? 1} tag(s).`,
    box([
      `<strong>Cliente:</strong> ${esc(order.buyer_name)}`,
      `<strong>E-mail:</strong> ${esc(order.buyer_email)}`,
      `<strong>WhatsApp:</strong> ${esc(order.buyer_whatsapp)}`,
      `<strong>Tags:</strong> ${order.quantity ?? 1}`,
      order.plus_opt_in ? `<strong>Plus depois do grátis:</strong> escolheu continuar (${esc(order.plus_offer ?? 'mensal')})` : '',
      namesOf(order).length ? `<strong>Gravar:</strong> ${esc(namesOf(order).join(', '))}` : '',
      `<strong>Entrega:</strong> ${esc(endereco)}`,
      `<strong>Valor:</strong> ${brl(order.amount_cents)} · pagamento ${esc(paymentId)}`,
    ].filter(Boolean)) + `<p style="margin:0;"><a href="${SITE}/admin" style="font-weight:600;">Abrir o admin</a></p>`,
    'Aviso interno de venda.',
  );

  const send = (to: string, subject: string, html: string, key: string) =>
    fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject, html }),
    });

  const adminTo = Deno.env.get('ADMIN_EMAIL') || 'contato.pedrobentonegocios@gmail.com';
  const [a, b] = await Promise.all([
    send(order.buyer_email, `Pedido confirmado: ${(order.quantity ?? 1) > 1 ? `${order.quantity} tags` : "sua tag"} Pet de Volta (${pedido})`, buyer, `order-buyer-${order.id}`),
    send(adminTo, `Nova venda: ${order.buyer_name} (${pedido})`, admin, `order-admin-${order.id}`),
  ]);
  return a.ok && b.ok ? null : `resend ${a.status}/${b.status}`;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok');

  const url = new URL(req.url);
  let body: any = {};
  try { body = await req.json(); } catch { /* algumas notificações vêm só na query */ }

  const type = url.searchParams.get('type') ?? url.searchParams.get('topic') ?? body?.type ?? body?.topic;
  let dataId = url.searchParams.get('data.id') ?? url.searchParams.get('id') ?? body?.data?.id ?? '';
  dataId = String(dataId);
  if (/^[a-z0-9]+$/i.test(dataId)) dataId = dataId.toLowerCase();

  // Assinatura (x-signature) — exigida assim que o segredo estiver configurado.
  const secret = Deno.env.get('MP_WEBHOOK_SECRET');
  if (secret) {
    const sig = req.headers.get('x-signature') ?? '';
    const requestId = req.headers.get('x-request-id') ?? '';
    const parts = Object.fromEntries(sig.split(',').map((p) => p.split('=').map((x) => x.trim())));
    if (!parts.ts || !parts.v1 || !dataId) return new Response('bad signature', { status: 401 });
    const manifest = `id:${dataId};request-id:${requestId};ts:${parts.ts};`;
    if (!safeEqual(await hmacHex(secret, manifest), parts.v1)) return new Response('bad signature', { status: 401 });
  }

  const token = Deno.env.get('MP_ACCESS_TOKEN');
  if (!token) return new Response('MP_ACCESS_TOKEN ausente', { status: 500 });

  // Assinatura do Plus: a notificação só diz qual assinatura reler na API.
  if (type === 'subscription_preapproval' || type === 'subscription_authorized_payment') {
    if (!/^[0-9a-z-]{6,64}$/i.test(dataId)) return new Response('ignored');
    let preapprovalId = dataId;
    if (type === 'subscription_authorized_payment') {
      const ar = await fetch(`https://api.mercadopago.com/authorized_payments/${dataId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (ar.status === 404) return new Response('invoice not found');
      if (!ar.ok) return new Response(`mp ${ar.status}`, { status: 502 });
      preapprovalId = String((await ar.json())?.preapproval_id ?? '');
      if (!preapprovalId) return new Response('no preapproval');
    }
    const sdb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const res: any = await syncPreapproval(sdb, token, preapprovalId);
    if (!res.ok && typeof res.status === 'number' && res.status >= 500) return new Response('retry', { status: 502 });
    return Response.json(res);
  }

  if (type !== 'payment' || !/^\d+$/.test(dataId)) return new Response('ignored');

  const r = await fetch(`https://api.mercadopago.com/v1/payments/${dataId}`, { headers: { Authorization: `Bearer ${token}` } });
  if (r.status === 404) return new Response('payment not found');
  if (!r.ok) return new Response(`mp ${r.status}`, { status: 502 }); // o MP tenta de novo
  const pay = await r.json();

  const orderId = String(pay.external_reference ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return new Response('no order');

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: order } = await db.from('orders').select('*').eq('id', orderId).maybeSingle();
  if (!order) return new Response('order not found');

  const amountOk = Math.round(Number(pay.transaction_amount) * 100) === order.amount_cents && pay.currency_id === 'BRL';
  const st = String(pay.status);
  const update: Record<string, unknown> = { payment_id: String(pay.id), mp_status: st, mp_status_detail: pay.status_detail ?? null };

  // Não rebaixa um pedido que já andou (produção/envio).
  const advanced = ['em_producao', 'enviado', 'entregue'].includes(order.status);
  if (st === 'approved' && amountOk) {
    if (!advanced) update.status = 'pago';
    update.paid_at = order.paid_at ?? pay.date_approved ?? new Date().toISOString();
  } else if (st === 'approved' && !amountOk) {
    update.mp_status = 'approved_valor_divergente';
  } else if (['rejected', 'cancelled', 'refunded', 'charged_back'].includes(st) && !advanced) {
    update.status = 'cancelado';
  }

  await db.from('orders').update(update).eq('id', orderId);

  if (update.status === 'pago' || (st === 'approved' && amountOk && advanced)) {
    const { data: claimed } = await db
      .from('orders').update({ paid_notified_at: new Date().toISOString() })
      .eq('id', orderId).is('paid_notified_at', null).select('*').maybeSingle();
    if (claimed) {
      const err = await sendEmails(claimed, String(pay.id));
      if (err) {
        await db.from('orders').update({ paid_notified_at: null }).eq('id', orderId);
        console.error('emails', err);
      }
    }
  }

  return Response.json({ ok: true, status: update.status ?? order.status });
});
