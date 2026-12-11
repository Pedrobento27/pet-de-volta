import Link from 'next/link';
import { requireAdmin, dateOnly, whatsLink } from '../lib';
import s from '../admin.module.css';

function planOf(sub: any): { label: string; cls: string } {
  if (!sub) return { label: 'Sem plano', cls: s.pillMuted };
  const now = Date.now();
  if (sub.mp_status === 'authorized') return { label: `Plus ${sub.plan === 'anual' ? 'anual' : 'mensal'}`, cls: s.pillOk };
  if (sub.mp_status === 'paused') return { label: 'Plus pausado', cls: s.pillWarn };
  if (sub.trial_ends_at && new Date(sub.trial_ends_at).getTime() > now) {
    const days = Math.ceil((new Date(sub.trial_ends_at).getTime() - now) / 864e5);
    return { label: `Grátis · ${days} dia${days === 1 ? '' : 's'}`, cls: days <= 7 ? s.pillWarn : '' };
  }
  if (sub.current_period_end && new Date(sub.current_period_end).getTime() > now) return { label: 'Plus até o fim do período', cls: s.pillWarn };
  return { label: 'Básico', cls: s.pillMuted };
}

export default async function TutoresPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().toLowerCase();
  const { supabase } = await requireAdmin();

  const [{ data: profiles }, { data: pets }, { data: subs }, { data: tags }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, whatsapp, role, created_at').in('role', ['tutor', 'admin']).order('created_at', { ascending: false }).limit(500),
    supabase.from('pets').select('owner_id, name, lost_mode'),
    supabase.from('subscriptions').select('user_id, plan, trial_ends_at, current_period_end, mp_status'),
    supabase.from('tags').select('owner_id, code').not('owner_id', 'is', null),
  ]);

  const petsBy: Record<string, any[]> = {};
  for (const p of pets ?? []) (petsBy[p.owner_id] ??= []).push(p);
  const tagsBy: Record<string, string[]> = {};
  for (const t of tags ?? []) (tagsBy[t.owner_id] ??= []).push(t.code);
  const subBy = Object.fromEntries((subs ?? []).map((x: any) => [x.user_id, x]));

  const rows = (profiles ?? []).filter((p: any) =>
    !q || [p.full_name, p.email, p.whatsapp, ...(petsBy[p.id] ?? []).map((x) => x.name), ...(tagsBy[p.id] ?? [])]
      .some((v) => String(v ?? '').toLowerCase().includes(q)));

  return (
    <>
      <form className={s.search} action="/admin/tutores">
        <input name="q" defaultValue={sp.q ?? ''} placeholder="Buscar por nome, e-mail, WhatsApp, pet ou código da tag" aria-label="Buscar tutor" />
        <button className="btn btn-primary">Buscar</button>
        {q ? <Link href="/admin/tutores" className="btn btn-outline">Limpar</Link> : null}
      </form>
      <p className="muted small">{rows.length} tutor{rows.length === 1 ? '' : 'es'}{q ? ' encontrados' : ''}</p>

      <div className={s.list}>
        {rows.length ? rows.map((p: any) => {
          const plan = planOf(subBy[p.id]);
          const ps = petsBy[p.id] ?? [];
          const wa = whatsLink(p.whatsapp);
          return (
            <div key={p.id} className={s.listRow}>
              <div style={{ minWidth: 240 }}>
                <strong>{p.full_name || 'Sem nome'}</strong>
                {p.role === 'admin' ? <span className={s.pill} style={{ marginLeft: 6 }}>admin</span> : null}
                <div className="muted small">{p.email ?? '—'} · desde {dateOnly(p.created_at)}</div>
              </div>
              <div style={{ flex: 1, minWidth: 180 }} className="small">
                {ps.length ? ps.map((x, i) => (
                  <span key={i}>{i ? ', ' : ''}{x.name}{x.lost_mode ? <span className={`${s.pill} ${s.pillDanger}`} style={{ marginLeft: 4 }}>perdido</span> : null}</span>
                )) : <span className="muted">Nenhum pet</span>}
                {(tagsBy[p.id] ?? []).length ? <div className="muted">Tags: {tagsBy[p.id].join(', ')}</div> : null}
              </div>
              <div className="row">
                <span className={`${s.pill} ${plan.cls}`}>{plan.label}</span>
                {wa ? <a href={wa} target="_blank" rel="noreferrer" className="btn btn-outline">WhatsApp</a> : <span className="muted small">sem WhatsApp</span>}
              </div>
            </div>
          );
        }) : <div className={s.empty}>Nenhum tutor encontrado.</div>}
      </div>
    </>
  );
}
