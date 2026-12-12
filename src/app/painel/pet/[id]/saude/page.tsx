import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { SPECIES_LABEL } from '@/lib/tag';

export const metadata = { title: 'Carteirinha de saúde — Pet de Volta' };
export const dynamic = 'force-dynamic';

const KINDS: Record<string, string> = {
  vacina: 'Vacina',
  vermifugo: 'Vermífugo',
  antipulgas: 'Antipulgas',
  consulta: 'Consulta',
  exame: 'Exame',
  medicamento: 'Medicamento',
  outro: 'Outro',
};

const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);
const asDate = (v: FormDataEntryValue | null) => {
  const s = String(v ?? '');
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
};

async function addRecord(formData: FormData) {
  'use server';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const petId = String(formData.get('pet_id') ?? '');
  if (!user) redirect(`/entrar?next=/painel/pet/${petId}/saude`);
  if (!isUuid(petId)) return;
  const kind = String(formData.get('kind') ?? 'outro');
  const title = String(formData.get('title') ?? '').trim().slice(0, 80);
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 300);
  if (!title || !(kind in KINDS)) redirect(`/painel/pet/${petId}/saude?erro=1`);
  // O RLS confere que o pet é do tutor e que o Plus está ativo.
  const { error } = await supabase.from('health_records').insert({
    pet_id: petId,
    kind,
    title,
    applied_on: asDate(formData.get('applied_on')),
    next_due: asDate(formData.get('next_due')),
    notes: notes || null,
  });
  revalidatePath(`/painel/pet/${petId}/saude`);
  redirect(`/painel/pet/${petId}/saude${error ? '?erro=1' : ''}`);
}

async function renewRecord(formData: FormData) {
  'use server';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const petId = String(formData.get('pet_id') ?? '');
  const id = String(formData.get('id') ?? '');
  if (!user) redirect(`/entrar?next=/painel/pet/${petId}/saude`);
  if (!isUuid(id) || !isUuid(petId)) return;
  // Nova data de vencimento: o lembrete volta a valer para ela.
  await supabase
    .from('health_records')
    .update({ applied_on: asDate(formData.get('applied_on')), next_due: asDate(formData.get('next_due')), reminded_at: null })
    .eq('id', id)
    .eq('owner_id', user.id);
  revalidatePath(`/painel/pet/${petId}/saude`);
}

async function deleteRecord(formData: FormData) {
  'use server';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const petId = String(formData.get('pet_id') ?? '');
  const id = String(formData.get('id') ?? '');
  if (!user) redirect(`/entrar?next=/painel/pet/${petId}/saude`);
  if (!isUuid(id)) return;
  await supabase.from('health_records').delete().eq('id', id).eq('owner_id', user.id);
  revalidatePath(`/painel/pet/${petId}/saude`);
}

const fmt = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR') : '—');

export default async function SaudePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/entrar?next=/painel/pet/${id}/saude`);

  const [{ data: pet }, { data: records }, { data: plusActive }] = await Promise.all([
    supabase.from('pets').select('id, name, species').eq('id', id).eq('owner_id', user.id).maybeSingle(),
    supabase
      .from('health_records')
      .select('id, kind, title, applied_on, next_due, notes')
      .eq('pet_id', id)
      .order('next_due', { ascending: true, nullsFirst: false })
      .order('applied_on', { ascending: false }),
    supabase.rpc('my_plus_active'),
  ]);
  if (!pet) notFound();
  const plus = plusActive === true;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const soon = new Date(Date.now() + 30 * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

  return (
    <section className="section">
      <div className="container narrow">
        <Link href="/painel" className="small">← Voltar para minha conta</Link>
        <span className="eyebrow mt" style={{ display: 'block' }}>Carteirinha de saúde</span>
        <h1 style={{ marginTop: 0 }}>{pet.name}</h1>
        <p className="muted">
          {SPECIES_LABEL[pet.species] ? `${SPECIES_LABEL[pet.species]} · ` : ''}Vacinas, vermífugo e consultas em um só lugar. Com o Plus,
          você e o segundo tutor recebem um e-mail 7 dias antes de cada vencimento.
        </p>

        {!plus ? (
          <div className="alert alert-lost">
            A carteirinha de saúde faz parte do Plus. {records && records.length > 0 ? 'Seus registros continuam aqui para consulta. ' : ''}
            <Link href="/assinar">Assine o Plus</Link> para adicionar registros e receber os lembretes.
          </div>
        ) : null}
        {sp.erro ? <div className="alert alert-error">Não foi possível salvar. Confira o nome e as datas.</div> : null}

        <div className="card mt">
          <h3>Registros</h3>
          {records && records.length > 0 ? (
            <div className="grid">
              {records.map((r: any) => {
                const overdue = r.next_due && r.next_due < today;
                const dueSoon = r.next_due && !overdue && r.next_due <= soon;
                return (
                  <div key={r.id} className="card">
                    <div className="row space-between">
                      <strong>{r.title}</strong>
                      <span className={overdue ? 'badge badge-lost' : 'badge'}>{KINDS[r.kind] ?? r.kind}</span>
                    </div>
                    <p className="muted small" style={{ margin: '6px 0' }}>
                      Aplicado em {fmt(r.applied_on)} · Próxima: {fmt(r.next_due)}
                      {overdue ? ' · vencida' : dueSoon ? ' · vence em breve' : ''}
                    </p>
                    {r.notes ? <p className="small" style={{ margin: '0 0 8px' }}>{r.notes}</p> : null}
                    <div className="row">
                      {plus ? (
                        <details>
                          <summary className="small" style={{ cursor: 'pointer' }}>Registrar nova dose</summary>
                          <form action={renewRecord} className="form mt">
                            <input type="hidden" name="id" value={r.id} />
                            <input type="hidden" name="pet_id" value={pet.id} />
                            <div className="grid grid-2">
                              <label>Aplicado em<input type="date" name="applied_on" defaultValue={today} /></label>
                              <label>Próxima dose<input type="date" name="next_due" /></label>
                            </div>
                            <button className="btn btn-primary btn-sm">Salvar</button>
                          </form>
                        </details>
                      ) : null}
                      <form action={deleteRecord}>
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="pet_id" value={pet.id} />
                        <button className="btn btn-outline btn-sm">Excluir</button>
                      </form>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="muted">Nenhum registro ainda.</p>
          )}
        </div>

        {plus ? (
          <div className="card mt">
            <h3>Adicionar registro</h3>
            <form action={addRecord} className="form">
              <input type="hidden" name="pet_id" value={pet.id} />
              <div className="grid grid-2">
                <label>
                  Tipo
                  <select name="kind" defaultValue="vacina">
                    {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <label>Nome<input name="title" required maxLength={80} placeholder="Ex.: V10, antirrábica, Bravecto" /></label>
              </div>
              <div className="grid grid-2">
                <label>Aplicado em<input type="date" name="applied_on" defaultValue={today} /></label>
                <label>Próxima dose <span className="muted small">(para o lembrete)</span><input type="date" name="next_due" /></label>
              </div>
              <label>Observações <span className="muted small">(opcional)</span><textarea name="notes" rows={2} maxLength={300} placeholder="Clínica, veterinário, lote…" /></label>
              <button className="btn btn-primary">Adicionar</button>
            </form>
          </div>
        ) : null}
      </div>
    </section>
  );
}
