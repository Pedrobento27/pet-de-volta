// Lembretes do fim dos 3 meses grátis do Plus: 7 dias antes e na véspera.
// Rodada todo dia pelo pg_cron. Idempotente: cada lembrete sai uma vez por tutor (reminder_7d_at / reminder_1d_at);
// chamar de novo não reenvia nada. Quem já assinou recebe, 7 dias antes, o aviso da primeira cobrança.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SITE = 'https://petdevolta.app';
const FROM = 'Pet de Volta <nao-responda@petdevolta.app>';
const REPLY_TO = 'contato@petdevolta.app';
const DAY = 86_400_000;

const esc = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function buildEmail(kind: '7d' | '1d', endsAt: string, petName: string | null) {
  const P = '#3D34B5', PD = '#15123F', D = '#2DD4A8', BT = '#062A20', BG = '#F5F4FB', TX = '#1F2433', TS = '#5B6275', BD = '#E4E3EF';
  const ft = "'Poppins', 'Segoe UI', Arial, sans-serif", fx = "'Inter', 'Segoe UI', Arial, sans-serif";
  const data = new Date(endsAt).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
  const pet = petName ? esc(petName) : 'seu pet';
  const title = kind === '7d' ? 'Seu Plus grátis acaba em 7 dias' : 'Seu Plus grátis acaba amanhã';
  const p = (t: string, e = '') => `<p style="margin:0 0 16px;${e}">${t}</p>`;
  const btn = (h: string, t: string) =>
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:4px auto 20px;"><tr><td align="center" style="background:${D}; border-radius:999px;"><a href="${h}" style="display:inline-block; padding:16px 34px; font-family:${fx}; font-weight:600; font-size:16px; color:${BT}; text-decoration:none; border-radius:999px;">${t}</a></td></tr></table>`;
  const list = (items: string[]) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px; background:${BG}; border-radius:16px;"><tr><td style="padding:18px 20px; font-size:15px; line-height:1.8;">${items.map((i) => `<span style="color:${D}; font-weight:700;">✓</span>&nbsp; ${i}`).join('<br>')}</td></tr></table>`;

  const body = [
    p(kind === '7d'
      ? `Os 3 meses grátis do Plus terminam em <strong>${data}</strong>. Para ${pet} continuar com a proteção completa, é só assinar. Leva 1 minuto.`
      : `Amanhã (<strong>${data}</strong>) terminam os meses grátis do Plus. Assine hoje e ${pet} não fica nem um dia sem os avisos.`),
    p('<strong>O que o Plus faz por você:</strong>'),
    list(['Aviso na hora quando alguém escaneia a tag', 'Carteirinha de saúde com lembrete das vacinas', 'Um segundo tutor recebendo os avisos']),
    btn(`${SITE}/assinar`, 'Continuar com o Plus'),
    p('A partir de <strong>R$ 5,90 por mês</strong> (ou R$ 58,90 por ano). Um Plus só para a casa toda, e quanto mais pets, menos por pet. Cancele quando quiser.', ' text-align:center;'),
    p(`Se preferir não assinar, tudo bem: a tag continua funcionando para sempre no plano Básico, e quem encontrar ${pet} ainda consegue te chamar no WhatsApp.`, ` font-size:13px; color:${TS};`),
  ].join('\n');

  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(title)}</title>
<style>body{margin:0;padding:0;background:${BG}}a{color:${P}}@media (max-width:620px){.container{width:100%!important}.px{padding-left:24px!important;padding-right:24px!important}}</style></head>
<body style="margin:0; padding:0; background:${BG};">
<div style="display:none; max-height:0; overflow:hidden; opacity:0;">${esc(title)}. Assine para manter os avisos.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BG};"><tr><td align="center" style="padding:32px 12px;">
<table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px; max-width:600px;">
<tr><td align="center" style="padding:0 0 20px;"><a href="${SITE}" style="text-decoration:none;"><img src="${SITE}/logo-mark.png" width="48" height="48" alt="" style="display:inline-block; vertical-align:middle; border:0;"><span style="display:inline-block; vertical-align:middle; margin-left:10px; font-family:${ft}; font-weight:800; font-size:22px; color:${P};">Pet de Volta</span></a></td></tr>
<tr><td style="background:#FFFFFF; border:1px solid ${BD}; border-radius:16px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td class="px" style="background:${P}; background-image:linear-gradient(135deg, ${P} 0%, ${PD} 100%); border-radius:16px 16px 0 0; padding:36px 40px;"><div style="font-family:${fx}; font-size:13px; font-weight:600; letter-spacing:1px; text-transform:uppercase; color:${D};">Plano Plus</div><div style="font-family:${ft}; font-weight:800; font-size:28px; line-height:1.15; color:#FFFFFF; margin-top:8px;">${esc(title)}</div></td></tr>
<tr><td class="px" style="padding:32px 40px 36px; font-family:${fx}; font-size:16px; line-height:1.6; color:${TX};">${body}</td></tr></table></td></tr>
<tr><td align="center" class="px" style="padding:24px 40px 0; font-family:${fx}; font-size:12px; line-height:1.6; color:${TS};"><div style="font-family:${ft}; font-weight:700; font-size:13px; color:${P};">Seu pet nunca anda sozinho.</div><div style="margin-top:6px;">Você recebeu este e-mail porque ativou uma tag Pet de Volta com 3 meses de Plus grátis.</div><div style="margin-top:6px;">Pet de Volta · Belo Horizonte, MG · <a href="mailto:${REPLY_TO}" style="color:${TS};">${REPLY_TO}</a></div></td></tr>
</table></td></tr></table></body></html>`;
  const text = `${title} (${data}).\nAssine para manter os avisos: ${SITE}/assinar\nA partir de R$ 5,90/mês ou R$ 58,90/ano, um Plus para a casa toda. A tag continua funcionando no plano Básico.`;
  return { subject: petName ? `${title}: mantenha ${petName} protegido` : title, html, text };
}


// Aviso de que a primeira cobrança de uma assinatura já autorizada está chegando (7 dias antes).
function chargeEmail(dateIso: string, amountCents: number, plan: string) {
  const P = '#3D34B5', BG = '#F5F4FB', TX = '#1F2433', TS = '#5B6275';
  const fx = "'Inter', 'Segoe UI', Arial, sans-serif";
  const data = new Date(dateIso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' });
  const valor = (amountCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const per = plan === 'anual' ? 'por ano' : 'por mês';
  const subject = `Sua primeira cobrança do Plus será em ${data.slice(0, 5)}`;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0; padding:24px 12px; background:${BG}; font-family:${fx}; color:${TX};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center"><table role="presentation" width="600" style="max-width:600px; background:#fff; border-radius:16px; border:1px solid #E4E3EF;"><tr><td style="padding:32px 36px; font-size:16px; line-height:1.6;">
<div style="font-weight:800; font-size:22px; color:${P}; margin-bottom:12px;">Seus 3 meses grátis estão acabando</div>
<p style="margin:0 0 16px;">Como você escolheu, o Plus continua sem você precisar fazer nada. A primeira cobrança de <strong>${valor} ${per}</strong> será em <strong>${data}</strong>, no cartão que você autorizou no Mercado Pago.</p>
<p style="margin:0 0 16px;">Se preferir parar, cancele antes dessa data em <a href="${SITE}/assinar" style="color:${P}; font-weight:600;">petdevolta.app/assinar</a>. A tag continua funcionando no plano Básico.</p>
<p style="margin:0; font-size:13px; color:${TS};">Pet de Volta · Belo Horizonte, MG · ${REPLY_TO}</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = `A primeira cobrança do Plus (${valor} ${per}) será em ${data}. Para cancelar: ${SITE}/assinar`;
  return { subject, html, text };
}

const PLUS_TABLE: Record<string, number[]> = { mensal: [590, 790, 990, 1190], anual: [5890, 7890, 9890, 11890] };

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) return new Response('RESEND_API_KEY ausente', { status: 500 });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const now = Date.now();

  // Meses grátis terminando nos próximos 7 dias, sem assinatura confirmada.
  const { data: subs, error } = await db.from('subscriptions')
    .select('user_id, trial_ends_at, mp_status, reminder_7d_at, reminder_1d_at, plan, pets, amount_cents')
    .gt('trial_ends_at', new Date(now).toISOString())
    .lte('trial_ends_at', new Date(now + 7 * DAY + 3_600_000).toISOString())
    .limit(500);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const results: Record<string, number> = { sent7d: 0, sent1d: 0, charge7d: 0, skipped: 0, failed: 0 };
  const authorizedSoon: any[] = [];
  for (const s of subs ?? []) {
    if (s.mp_status === 'authorized') { authorizedSoon.push(s); continue; }
    const left = new Date(s.trial_ends_at).getTime() - now;
    const kind: '7d' | '1d' | null = left <= 1.5 * DAY ? (s.reminder_1d_at ? null : '1d') : (s.reminder_7d_at ? null : '7d');
    if (!kind) { results.skipped++; continue; }

    // Reserva o lembrete antes de enviar (duas execuções simultâneas não duplicam).
    const col = kind === '7d' ? 'reminder_7d_at' : 'reminder_1d_at';
    const { data: claimed } = await db.from('subscriptions').update({ [col]: new Date().toISOString() })
      .eq('user_id', s.user_id).is(col, null).select('user_id').maybeSingle();
    if (!claimed) { results.skipped++; continue; }

    const [{ data: u }, { data: pet }] = await Promise.all([
      db.auth.admin.getUserById(s.user_id),
      db.from('pets').select('name').eq('owner_id', s.user_id).order('created_at').limit(1).maybeSingle(),
    ]);
    const to = u?.user?.email;
    if (!to) { results.skipped++; continue; }

    const email = buildEmail(kind, s.trial_ends_at, pet?.name ?? null);
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `trial-${kind}-${s.user_id}` },
      body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject: email.subject, html: email.html, text: email.text }),
    });
    if (res.ok) results[kind === '7d' ? 'sent7d' : 'sent1d']++;
    else {
      results.failed++;
      await db.from('subscriptions').update({ [col]: null }).eq('user_id', s.user_id);
    }
  }

  const send = (to: string, e: { subject: string; html: string; text: string }, key: string) =>
    fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject: e.subject, html: e.html, text: e.text }),
    });

  // Assinaturas já autorizadas (ex.: pré-aprovadas na compra): avisa 7 dias antes da primeira cobrança.
  for (const s of authorizedSoon) {
    if (s.reminder_7d_at) { results.skipped++; continue; }
    const { data: claimed } = await db.from('subscriptions').update({ reminder_7d_at: new Date().toISOString() })
      .eq('user_id', s.user_id).is('reminder_7d_at', null).select('user_id').maybeSingle();
    if (!claimed) { results.skipped++; continue; }
    const { data: u } = await db.auth.admin.getUserById(s.user_id);
    const to = u?.user?.email;
    if (!to) { results.skipped++; continue; }
    const plan = s.plan === 'anual' ? 'anual' : 'mensal';
    const cents = s.amount_cents ?? PLUS_TABLE[plan][Math.min(Math.max(s.pets ?? 1, 1), 4) - 1];
    const res = await send(to, chargeEmail(s.trial_ends_at, cents, plan), `charge7d-${s.user_id}`);
    if (res.ok) results.charge7d++;
    else { results.failed++; await db.from('subscriptions').update({ reminder_7d_at: null }).eq('user_id', s.user_id); }
  }

  // Compras com Plus pré-aprovado cuja tag ainda não foi ativada: o aviso vai para o e-mail da compra.
  const { data: orders } = await db.from('orders')
    .select('id, buyer_email, plus_offer, plus_pets, plus_start_at')
    .eq('preapproval_status', 'authorized').is('plus_linked_user', null).is('plus_reminded_at', null)
    .gt('plus_start_at', new Date(now).toISOString())
    .lte('plus_start_at', new Date(now + 7 * DAY + 3_600_000).toISOString())
    .limit(200);
  for (const o of orders ?? []) {
    const { data: claimed } = await db.from('orders').update({ plus_reminded_at: new Date().toISOString() })
      .eq('id', o.id).is('plus_reminded_at', null).select('id').maybeSingle();
    if (!claimed || !o.buyer_email) { results.skipped++; continue; }
    const plan = o.plus_offer === 'anual' ? 'anual' : 'mensal';
    const cents = PLUS_TABLE[plan][Math.min(Math.max(o.plus_pets ?? 1, 1), 4) - 1];
    const res = await send(o.buyer_email, chargeEmail(o.plus_start_at, cents, plan), `charge7d-order-${o.id}`);
    if (res.ok) results.charge7d++;
    else { results.failed++; await db.from('orders').update({ plus_reminded_at: null }).eq('id', o.id); }
  }
  return Response.json(results);
});
