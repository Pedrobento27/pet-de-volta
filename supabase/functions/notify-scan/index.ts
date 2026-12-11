// Aviso "Sua tag foi escaneada" para tutores com Plus ativo (inclui os 3 meses grátis).
// Chamada pelo gatilho do banco com { id } do escaneamento. Idempotente (coluna notified) e com
// limite de 1 e-mail por tag a cada 15 minutos, para não lotar a caixa de quem achou e ficou recarregando.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SITE = 'https://petdevolta.app';
const FROM = 'Pet de Volta <nao-responda@petdevolta.app>';
const REPLY_TO = 'contato@petdevolta.app';
const THROTTLE_MIN = 15;

const esc = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function buildEmail(pet: string, quando: string, lost: boolean, codigo: string) {
  const P = '#3D34B5', PD = '#15123F', D = '#2DD4A8', BT = '#062A20', BG = '#F5F4FB', TX = '#1F2433', TS = '#5B6275', BD = '#E4E3EF';
  const ft = "'Poppins', 'Segoe UI', Arial, sans-serif", fx = "'Inter', 'Segoe UI', Arial, sans-serif";
  const p = (t: string, e = '') => `<p style="margin:0 0 16px;${e}">${t}</p>`;
  const btn = (h: string, t: string) =>
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:4px auto 16px;"><tr><td align="center" style="background:${D}; border-radius:999px;"><a href="${h}" style="display:inline-block; padding:16px 34px; font-family:${fx}; font-weight:600; font-size:16px; color:${BT}; text-decoration:none; border-radius:999px;">${t}</a></td></tr></table>`;
  const n = esc(pet);
  const body = [
    p(`Alguém acabou de escanear a tag de <strong>${n}</strong> (${esc(quando)}).`),
    lost
      ? p(`${n} está marcado como <strong>perdido</strong>. Quem escaneou já está vendo o botão para falar com você. Fique de olho no WhatsApp: se a pessoa deixar o contato ou a localização, você recebe outro aviso na hora.`)
      : p(`Se ${n} está com você, pode ignorar. Se ele fugiu, ative o <strong>Modo pet perdido</strong> agora: a página da tag passa a mostrar o alerta em destaque para quem encontrar.`),
    btn(`${SITE}/painel`, lost ? 'Abrir minha conta' : 'Ativar Modo pet perdido'),
    p(`Avisos de escaneamento fazem parte do plano Plus. Se a pessoa deixar o contato ou a localização, você recebe outro e-mail com o botão do WhatsApp.`, ` font-size:13px; color:${TS};`),
  ].join('\n');
  const subject = lost ? `Escanearam a tag de ${pet} agora` : `A tag de ${pet} foi escaneada`;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(subject)}</title>
<style>body{margin:0;padding:0;background:${BG}}a{color:${P}}@media (max-width:620px){.container{width:100%!important}.px{padding-left:24px!important;padding-right:24px!important}}</style></head>
<body style="margin:0; padding:0; background:${BG};">
<div style="display:none; max-height:0; overflow:hidden; opacity:0;">Alguém escaneou a tag de ${n}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BG};"><tr><td align="center" style="padding:32px 12px;">
<table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px; max-width:600px;">
<tr><td align="center" style="padding:0 0 20px;"><a href="${SITE}" style="text-decoration:none;"><img src="${SITE}/logo-mark.png" width="48" height="48" alt="" style="display:inline-block; vertical-align:middle; border:0;"><span style="display:inline-block; vertical-align:middle; margin-left:10px; font-family:${ft}; font-weight:800; font-size:22px; color:${P};">Pet de Volta</span></a></td></tr>
<tr><td style="background:#FFFFFF; border:1px solid ${BD}; border-radius:16px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td class="px" style="background:${P}; background-image:linear-gradient(135deg, ${P} 0%, ${PD} 100%); border-radius:16px 16px 0 0; padding:36px 40px;"><div style="font-family:${fx}; font-size:13px; font-weight:600; letter-spacing:1px; text-transform:uppercase; color:${D};">${lost ? 'Pet perdido' : 'Aviso Plus'}</div><div style="font-family:${ft}; font-weight:800; font-size:28px; line-height:1.15; color:#FFFFFF; margin-top:8px;">A tag de ${n} foi escaneada</div></td></tr>
<tr><td class="px" style="padding:32px 40px 36px; font-family:${fx}; font-size:16px; line-height:1.6; color:${TX};">${body}</td></tr></table></td></tr>
<tr><td align="center" class="px" style="padding:24px 40px 0; font-family:${fx}; font-size:12px; line-height:1.6; color:${TS};"><div style="font-family:${ft}; font-weight:700; font-size:13px; color:${P};">Seu pet nunca anda sozinho.</div><div style="margin-top:6px;">Você recebeu este aviso porque é o tutor cadastrado na tag ${esc(codigo)}.</div><div style="margin-top:6px;">Pet de Volta · Belo Horizonte, MG · <a href="mailto:${REPLY_TO}" style="color:${TS};">${REPLY_TO}</a></div></td></tr>
</table></td></tr></table></body></html>`;
  const text = `${subject} (${quando}).\n${lost ? 'Fique de olho no WhatsApp.' : 'Se ele fugiu, ative o Modo pet perdido:'} ${SITE}/painel`;
  return { subject, html, text };
}

function plusActive(sub: any) {
  if (!sub) return false;
  const now = Date.now();
  if (sub.status === 'trial') return !!sub.trial_ends_at && new Date(sub.trial_ends_at).getTime() > now;
  if (sub.status === 'ativa') return !sub.current_period_end || new Date(sub.current_period_end).getTime() > now;
  return false;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  let id: string | undefined;
  try { id = (await req.json())?.id; } catch { /* corpo inválido */ }
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return new Response('bad request', { status: 400 });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  // Reserva o escaneamento: chamadas repetidas ou forjadas não fazem nada.
  const { data: scan } = await db.from('scans').update({ notified: true })
    .eq('id', id).eq('notified', false).select('id, tag_id, pet_id, scanned_at').maybeSingle();
  if (!scan?.pet_id) return Response.json({ skipped: 'claimed or no pet' });

  const { data: pet } = await db.from('pets').select('name, owner_id, lost_mode').eq('id', scan.pet_id).maybeSingle();
  if (!pet?.owner_id) return Response.json({ skipped: 'no owner' });

  const { data: sub } = await db.from('subscriptions').select('status, trial_ends_at, current_period_end').eq('user_id', pet.owner_id).maybeSingle();
  if (!plusActive(sub)) return Response.json({ skipped: 'no plus' });

  const since = new Date(Date.now() - THROTTLE_MIN * 60_000).toISOString();
  const { count } = await db.from('scans').select('id', { count: 'exact', head: true })
    .eq('tag_id', scan.tag_id).gte('emailed_at', since);
  if ((count ?? 0) > 0) return Response.json({ skipped: 'throttled' });

  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) return new Response('RESEND_API_KEY ausente', { status: 500 });

  const [{ data: owner }, { data: tag }] = await Promise.all([
    db.auth.admin.getUserById(pet.owner_id),
    db.from('tags').select('code').eq('id', scan.tag_id).maybeSingle(),
  ]);
  const to = owner?.user?.email;
  if (!to) return Response.json({ skipped: 'no email' });

  // Marca antes de enviar para que escaneamentos simultâneos não gerem e-mails duplicados.
  await db.from('scans').update({ emailed_at: new Date().toISOString() }).eq('id', id);

  const quando = new Date(scan.scanned_at).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  });
  const email = buildEmail(pet.name, quando, !!pet.lost_mode, tag?.code ?? '');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `scan-${id}` },
    body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject: email.subject, html: email.html, text: email.text }),
  });
  if (!res.ok) {
    await db.from('scans').update({ emailed_at: null }).eq('id', id);
    return Response.json({ sent: false, status: res.status }, { status: 502 });
  }
  return Response.json({ sent: true });
});
