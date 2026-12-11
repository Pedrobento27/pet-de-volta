// E-mail "Sua tag foi enviada" com o código de rastreio. Chamada pelo gatilho do banco com { id } do pedido.
// Idempotente: só envia uma vez por pedido (shipped_notified_at) e só para pedidos realmente "enviado".
import { createClient } from 'npm:@supabase/supabase-js@2';

const SITE = 'https://petdevolta.app';
const FROM = 'Pet de Volta <nao-responda@petdevolta.app>';
const REPLY_TO = 'contato@petdevolta.app';

const esc = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function buildEmail(order: any) {
  const P = '#3D34B5', PD = '#15123F', D = '#2DD4A8', BT = '#062A20', BG = '#F5F4FB', TX = '#1F2433', TS = '#5B6275', BD = '#E4E3EF';
  const ft = "'Poppins', 'Segoe UI', Arial, sans-serif", fx = "'Inter', 'Segoe UI', Arial, sans-serif";
  const first = String(order.buyer_name ?? '').split(' ')[0];
  const pedido = String(order.id).slice(0, 8).toUpperCase();
  const code = String(order.tracking_code ?? '').trim().toUpperCase();
  const isCorreios = /^[A-Z]{2}\d{9}[A-Z]{2}$/.test(code);
  const s = order.shipping ?? {};
  const endereco = `${s.street ?? ''}, ${s.number ?? ''}${s.complement ? ` - ${s.complement}` : ''} · ${s.district ?? ''} · ${s.city ?? ''}/${s.uf ?? ''}`;

  const p = (t: string, e = '') => `<p style="margin:0 0 16px;${e}">${t}</p>`;
  const btn = (h: string, t: string) =>
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:4px auto 20px;"><tr><td align="center" style="background:${D}; border-radius:999px;"><a href="${h}" style="display:inline-block; padding:16px 34px; font-family:${fx}; font-weight:600; font-size:16px; color:${BT}; text-decoration:none; border-radius:999px;">${t}</a></td></tr></table>`;
  const box = (lines: string[]) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px; background:${BG}; border-radius:16px;"><tr><td style="padding:18px 20px; font-size:15px; line-height:1.7;">${lines.join('<br>')}</td></tr></table>`;

  const body = [
    p(`Oi, ${esc(first)}! Sua <strong>Tag Pet de Volta</strong> foi gravada a laser e já está a caminho.`),
    code ? box([`<strong>Código de rastreio:</strong> <span style="font-family:monospace; font-size:16px; letter-spacing:1px;">${esc(code)}</span>`, `<strong>Entrega em:</strong> ${esc(endereco)}`]) : box([`<strong>Entrega em:</strong> ${esc(endereco)}`]),
    isCorreios ? btn('https://rastreamento.correios.com.br/app/index.php', 'Acompanhar nos Correios') : '',
    isCorreios ? p('No site dos Correios, cole o código acima para ver onde está a entrega.', ` font-size:13px; color:${TS}; text-align:center;`) : '',
    p('<strong>Quando a tag chegar:</strong>'),
    p('1. Prenda a tag na coleira.<br>2. Escaneie o QR Code com a câmera do celular.<br>3. Entre com seu e-mail e cadastre a foto e os dados do pet. Leva 2 minutos.'),
    p('Os <strong>3 meses do Plus</strong> começam a contar na ativação.', ` font-size:13px; color:${TS};`),
  ].filter(Boolean).join('\n');

  const subject = `Sua Tag Pet de Volta foi enviada (pedido ${pedido})`;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(subject)}</title>
<style>body{margin:0;padding:0;background:${BG}}a{color:${P}}@media (max-width:620px){.container{width:100%!important}.px{padding-left:24px!important;padding-right:24px!important}}</style></head>
<body style="margin:0; padding:0; background:${BG};">
<div style="display:none; max-height:0; overflow:hidden; opacity:0;">Sua tag está a caminho${code ? `. Rastreio: ${esc(code)}` : ''}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BG};"><tr><td align="center" style="padding:32px 12px;">
<table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px; max-width:600px;">
<tr><td align="center" style="padding:0 0 20px;"><a href="${SITE}" style="text-decoration:none;"><img src="${SITE}/logo-mark.png" width="48" height="48" alt="" style="display:inline-block; vertical-align:middle; border:0;"><span style="display:inline-block; vertical-align:middle; margin-left:10px; font-family:${ft}; font-weight:800; font-size:22px; color:${P};">Pet de Volta</span></a></td></tr>
<tr><td style="background:#FFFFFF; border:1px solid ${BD}; border-radius:16px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td class="px" style="background:${P}; background-image:linear-gradient(135deg, ${P} 0%, ${PD} 100%); border-radius:16px 16px 0 0; padding:36px 40px;"><div style="font-family:${fx}; font-size:13px; font-weight:600; letter-spacing:1px; text-transform:uppercase; color:${D};">Pedido ${pedido}</div><div style="font-family:${ft}; font-weight:800; font-size:28px; line-height:1.15; color:#FFFFFF; margin-top:8px;">Sua tag está a caminho!</div></td></tr>
<tr><td class="px" style="padding:32px 40px 36px; font-family:${fx}; font-size:16px; line-height:1.6; color:${TX};">${body}</td></tr></table></td></tr>
<tr><td align="center" class="px" style="padding:24px 40px 0; font-family:${fx}; font-size:12px; line-height:1.6; color:${TS};"><div style="font-family:${ft}; font-weight:700; font-size:13px; color:${P};">Seu pet nunca anda sozinho.</div><div style="margin-top:6px;">Você recebeu este e-mail porque comprou uma tag em petdevolta.app.</div><div style="margin-top:6px;">Pet de Volta · Belo Horizonte, MG · <a href="mailto:${REPLY_TO}" style="color:${TS};">${REPLY_TO}</a></div></td></tr>
</table></td></tr></table></body></html>`;
  const text = `Sua Tag Pet de Volta foi enviada (pedido ${pedido}).${code ? `\nRastreio: ${code}` : ''}\nQuando chegar, escaneie o QR Code com a câmera do celular para ativar.`;
  return { subject, html, text };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  let id: string | undefined;
  try { id = (await req.json())?.id; } catch { /* corpo inválido */ }
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return new Response('bad request', { status: 400 });

  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) return new Response('RESEND_API_KEY ausente', { status: 500 });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  // Reserva o envio: só pedidos "enviado" ainda não avisados.
  const { data: order } = await db.from('orders').update({ shipped_notified_at: new Date().toISOString() })
    .eq('id', id).eq('status', 'enviado').is('shipped_notified_at', null).select('*').maybeSingle();
  if (!order) return Response.json({ skipped: true });

  const email = buildEmail(order);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `shipped-${id}` },
    body: JSON.stringify({ from: FROM, to: [order.buyer_email], reply_to: REPLY_TO, subject: email.subject, html: email.html, text: email.text }),
  });
  if (!res.ok) {
    await db.from('orders').update({ shipped_notified_at: null }).eq('id', id);
    return Response.json({ sent: false, status: res.status }, { status: 502 });
  }
  return Response.json({ sent: true });
});
