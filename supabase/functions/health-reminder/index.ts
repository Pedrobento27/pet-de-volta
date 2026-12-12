// Lembrete da carteirinha de saúde (Plus): avisa o tutor (e o segundo tutor) 7 dias antes da próxima dose.
// Rodada todo dia pelo pg_cron. Cada registro é lembrado uma vez (reminded_at); editar a data zera o lembrete.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SITE = 'https://petdevolta.app';
const FROM = 'Pet de Volta <nao-responda@petdevolta.app>';
const REPLY_TO = 'contato@petdevolta.app';
const KIND: Record<string, string> = {
  vacina: 'Vacina', vermifugo: 'Vermífugo', antipulgas: 'Antipulgas', consulta: 'Consulta',
  exame: 'Exame', medicamento: 'Medicamento', outro: 'Cuidado',
};

const esc = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });

function buildEmail(items: { pet: string; kind: string; title: string; due: string }[]) {
  const P = '#3D34B5', BG = '#F5F4FB', TX = '#1F2433', TS = '#5B6275', D = '#2DD4A8';
  const fx = "'Inter', 'Segoe UI', Arial, sans-serif";
  const pets = [...new Set(items.map((i) => i.pet))];
  const subject = items.length === 1
    ? `${KIND[items[0].kind] ?? 'Cuidado'} de ${items[0].pet} em ${fmt(items[0].due)}`
    : `${items.length} cuidados de ${pets.join(' e ')} nos próximos dias`;
  const rows = items
    .map((i) => `<tr><td style="padding:10px 0; border-bottom:1px solid #E4E3EF;"><strong>${esc(i.pet)}</strong> · ${esc(KIND[i.kind] ?? 'Cuidado')}: ${esc(i.title)}</td><td style="padding:10px 0; border-bottom:1px solid #E4E3EF; text-align:right; white-space:nowrap; font-weight:600; color:${P};">${fmt(i.due)}</td></tr>`)
    .join('');
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0; padding:24px 12px; background:${BG}; font-family:${fx}; color:${TX};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center"><table role="presentation" width="600" style="max-width:600px; background:#fff; border-radius:16px; border:1px solid #E4E3EF;"><tr><td style="padding:32px 36px; font-size:16px; line-height:1.6;">
<div style="font-size:13px; font-weight:600; letter-spacing:1px; text-transform:uppercase; color:${D};">Carteirinha de saúde</div>
<div style="font-weight:800; font-size:22px; color:${P}; margin:6px 0 16px;">Está chegando a hora</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px; font-size:15px;">${rows}</table>
<p style="margin:0 0 16px;">Depois de aplicar, registre na carteirinha para manter tudo em dia: <a href="${SITE}/painel" style="color:${P}; font-weight:600;">abrir minha conta</a>.</p>
<p style="margin:0; font-size:13px; color:${TS};">Lembrete do plano Plus · Pet de Volta · Belo Horizonte, MG · ${REPLY_TO}</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = items.map((i) => `${i.pet} · ${KIND[i.kind] ?? 'Cuidado'}: ${i.title} em ${fmt(i.due)}`).join('\n') + `\n\nRegistre na carteirinha: ${SITE}/painel`;
  return { subject, html, text };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) return new Response('RESEND_API_KEY ausente', { status: 500 });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  const today = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10); // dia em Brasília
  const limit = new Date(Date.now() - 3 * 3_600_000 + 7 * 86_400_000).toISOString().slice(0, 10);
  const { data: due, error } = await db.from('health_records')
    .select('id, owner_id, kind, title, next_due, pet:pets(name)')
    .is('reminded_at', null).gte('next_due', today).lte('next_due', limit)
    .order('next_due').limit(1000);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const byOwner = new Map<string, any[]>();
  for (const r of due ?? []) byOwner.set(r.owner_id, [...(byOwner.get(r.owner_id) ?? []), r]);

  const results = { sent: 0, skipped: 0, failed: 0 };
  for (const [owner, recs] of byOwner) {
    const { data: active } = await db.rpc('plus_active', { _user: owner });
    if (!active) { results.skipped += recs.length; continue; }
    const ids = recs.map((r) => r.id);
    const { data: claimed } = await db.from('health_records').update({ reminded_at: new Date().toISOString() })
      .in('id', ids).is('reminded_at', null).select('id');
    const mine = recs.filter((r) => (claimed ?? []).some((c: any) => c.id === r.id));
    if (!mine.length) continue;

    const [{ data: u }, { data: co }] = await Promise.all([
      db.auth.admin.getUserById(owner),
      db.from('co_tutors').select('email').eq('owner_id', owner).maybeSingle(),
    ]);
    const to = [u?.user?.email, co?.email].filter((e): e is string => !!e);
    if (!to.length) { results.skipped += mine.length; continue; }

    const email = buildEmail(mine.map((r) => ({ pet: r.pet?.name ?? 'seu pet', kind: r.kind, title: r.title, due: r.next_due })));
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `health-${owner}-${today}` },
      body: JSON.stringify({ from: FROM, to, reply_to: REPLY_TO, subject: email.subject, html: email.html, text: email.text }),
    });
    if (res.ok) results.sent++;
    else {
      results.failed++;
      await db.from('health_records').update({ reminded_at: null }).in('id', mine.map((r) => r.id));
    }
  }
  return Response.json(results);
});
