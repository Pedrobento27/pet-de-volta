// Envia ao tutor o e-mail "Encontraram seu pet" quando alguém deixa o contato na página da tag.
// Chamada pelo gatilho do banco (pg_net) com { id } da mensagem. Idempotente: cada mensagem
// gera no máximo 1 e-mail (coluna notified_at), então uma chamada repetida ou forjada não faz nada.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SITE = 'https://petdevolta.app';
const FROM = 'Pet de Volta <nao-responda@petdevolta.app>';
const REPLY_TO = 'contato@petdevolta.app';

const T = {
  p: '#3D34B5', pd: '#15123F', d: '#2DD4A8', bt: '#062A20', bg: '#F5F4FB', tx: '#1F2433', ts: '#5B6275', bd: '#E4E3EF',
  ft: "'Poppins', 'Segoe UI', Arial, sans-serif", fx: "'Inter', 'Segoe UI', Arial, sans-serif",
};

const esc = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function formatPhone(d: string) {
  const n = d.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return d;
}

function buildEmail(o: {
  pet: string; quem: string; telefone: string; mensagem: string | null; quando: string;
  waLink: string; mapLink: string | null; codigo: string;
}) {
  const p = (t: string, e = '') => `<p style="margin:0 0 16px;${e}">${t}</p>`;
  const btn = (h: string, t: string) =>
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:4px auto 8px;"><tr><td align="center" style="background:${T.d}; border-radius:999px;"><a href="${h}" style="display:inline-block; padding:16px 34px; font-family:${T.fx}; font-weight:600; font-size:16px; color:${T.bt}; text-decoration:none; border-radius:999px;">${t}</a></td></tr></table>`;
  const pet = esc(o.pet);
  const body = [
    p(`<strong>${esc(o.quem)}</strong> escaneou a tag de ${pet} e deixou o contato para você.`),
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px; background:${T.bg}; border-radius:16px;"><tr><td style="padding:18px 20px; font-family:${T.fx}; font-size:15px; line-height:1.7; color:${T.tx};"><strong>Telefone:</strong> ${esc(o.telefone)}<br><strong>Mensagem:</strong> ${esc(o.mensagem || '—')}<br><strong>Quando:</strong> ${esc(o.quando)}</td></tr></table>`,
    btn(o.waLink, 'Chamar no WhatsApp agora'),
    o.mapLink
      ? p(`<a href="${o.mapLink}" style="color:${T.p}; font-weight:600;">Ver no mapa onde ele está</a>`, ' text-align:center; margin-top:8px;')
      : '',
    p(`<a href="${SITE}/painel" style="color:${T.ts};">Ver todos os avisos na sua conta</a>`, ' text-align:center; font-size:13px;'),
    p('Dica de segurança: combine o encontro em lugar público e nunca pague antes de ver o seu pet.', ` font-size:13px; color:${T.ts};`),
  ].join('\n');

  const subject = `Encontraram seu pet: ${o.pet}`;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Poppins:wght@700;800&display=swap" rel="stylesheet">
<style>body{margin:0;padding:0;background:${T.bg};-webkit-text-size-adjust:100%}a{color:${T.p}}@media (max-width:620px){.container{width:100%!important}.px{padding-left:24px!important;padding-right:24px!important}.h1{font-size:26px!important}}</style></head>
<body style="margin:0; padding:0; background:${T.bg};">
<div style="display:none; max-height:0; overflow:hidden; opacity:0;">${esc(o.quem)} encontrou ${pet} e quer falar com você.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${T.bg};"><tr><td align="center" style="padding:32px 12px;">
<table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px; max-width:600px;">
<tr><td align="center" style="padding:0 0 20px;"><a href="${SITE}" style="text-decoration:none;"><img src="${SITE}/logo-mark.png" width="48" height="48" alt="" style="display:inline-block; vertical-align:middle; border:0;"><span style="display:inline-block; vertical-align:middle; margin-left:10px; font-family:${T.ft}; font-weight:800; font-size:22px; color:${T.p};">Pet de Volta</span></a></td></tr>
<tr><td style="background:#FFFFFF; border:1px solid ${T.bd}; border-radius:16px; overflow:hidden;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td class="px" style="background:${T.p}; background-image:linear-gradient(135deg, ${T.p} 0%, ${T.pd} 100%); border-radius:16px 16px 0 0; padding:36px 40px;"><div style="font-family:${T.fx}; font-size:13px; font-weight:600; letter-spacing:1px; text-transform:uppercase; color:${T.d};">Aviso urgente</div><div class="h1" style="font-family:${T.ft}; font-weight:800; font-size:30px; line-height:1.15; color:#FFFFFF; margin-top:8px;">Encontraram seu pet: ${pet}!</div></td></tr>
<tr><td class="px" style="padding:32px 40px 36px; font-family:${T.fx}; font-size:16px; line-height:1.6; color:${T.tx};">
${body}
</td></tr></table></td></tr>
<tr><td align="center" class="px" style="padding:24px 40px 0; font-family:${T.fx}; font-size:12px; line-height:1.6; color:${T.ts};"><div style="font-family:${T.ft}; font-weight:700; font-size:13px; color:${T.p};">Seu pet nunca anda sozinho.</div><div style="margin-top:6px;">Você recebeu este aviso porque é o tutor cadastrado na tag ${esc(o.codigo)}.</div><div style="margin-top:6px;">Pet de Volta · Belo Horizonte, MG · <a href="mailto:${REPLY_TO}" style="color:${T.ts};">${REPLY_TO}</a></div></td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    `Encontraram seu pet: ${o.pet}!`,
    `${o.quem} escaneou a tag e deixou o contato.`,
    `Telefone: ${o.telefone}`,
    `Mensagem: ${o.mensagem || '—'}`,
    `Quando: ${o.quando}`,
    `WhatsApp: ${o.waLink}`,
    o.mapLink ? `Mapa: ${o.mapLink}` : '',
    'Combine o encontro em lugar público e nunca pague antes de ver o seu pet.',
  ].filter(Boolean).join('\n');

  return { subject, html, text };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });

  let id: string | undefined;
  try {
    id = (await req.json())?.id;
  } catch { /* corpo inválido */ }
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return new Response('bad request', { status: 400 });

  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) return new Response('RESEND_API_KEY ausente', { status: 500 });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  // Reserva a mensagem: só segue se ainda não foi avisada.
  const { data: msg } = await db
    .from('finder_messages')
    .update({ notified_at: new Date().toISOString() })
    .eq('id', id)
    .is('notified_at', null)
    .select('id, finder_name, finder_phone, message, lat, lng, created_at, pet_id, tag_id')
    .maybeSingle();
  if (!msg) return Response.json({ skipped: true });

  const [{ data: pet }, { data: tag }] = await Promise.all([
    db.from('pets').select('name, owner_id').eq('id', msg.pet_id).maybeSingle(),
    db.from('tags').select('code').eq('id', msg.tag_id).maybeSingle(),
  ]);
  if (!pet?.owner_id) {
    await db.from('finder_messages').update({ notify_error: 'pet sem tutor' }).eq('id', id);
    return Response.json({ skipped: 'no owner' });
  }

  const { data: owner } = await db.auth.admin.getUserById(pet.owner_id);
  const to = owner?.user?.email;
  if (!to) {
    await db.from('finder_messages').update({ notify_error: 'tutor sem e-mail' }).eq('id', id);
    return Response.json({ skipped: 'no email' });
  }

  const digits = String(msg.finder_phone).replace(/\D/g, '');
  const wa = digits.startsWith('55') ? digits : `55${digits}`;
  const waText = encodeURIComponent(`Olá! Sou o tutor do ${pet.name}. Recebi seu aviso pelo Pet de Volta. Obrigado!`);
  const quando = new Date(msg.created_at).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  });

  const email = buildEmail({
    pet: pet.name,
    quem: msg.finder_name,
    telefone: formatPhone(msg.finder_phone),
    mensagem: msg.message,
    quando,
    waLink: `https://wa.me/${wa}?text=${waText}`,
    mapLink: msg.lat != null && msg.lng != null ? `https://www.google.com/maps?q=${msg.lat},${msg.lng}` : null,
    codigo: tag?.code ?? '',
  });

  // Plus: o segundo tutor também recebe o aviso.
  const recipients = [to];
  const { data: plus } = await db.rpc('plus_active', { _user: pet.owner_id });
  if (plus === true) {
    const { data: co } = await db.from('co_tutors').select('email').eq('owner_id', pet.owner_id).maybeSingle();
    if (co?.email && co.email.toLowerCase() !== to.toLowerCase()) recipients.push(co.email);
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `finder-${id}` },
    body: JSON.stringify({ from: FROM, to: recipients, reply_to: REPLY_TO, subject: email.subject, html: email.html, text: email.text }),
  });

  if (!res.ok) {
    const err = (await res.text()).slice(0, 300);
    // Libera para nova tentativa e guarda o motivo.
    await db.from('finder_messages').update({ notified_at: null, notify_error: `resend ${res.status}: ${err}` }).eq('id', id);
    return Response.json({ sent: false, status: res.status }, { status: 502 });
  }

  await db.from('finder_messages').update({ notify_error: null }).eq('id', id);
  return Response.json({ sent: true });
});
