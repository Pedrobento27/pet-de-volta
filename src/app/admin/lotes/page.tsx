import { requireAdmin, dateOnly } from '../lib';
import { createBatch } from '../actions';
import s from '../admin.module.css';

export default async function LotesPage({ searchParams }: { searchParams: Promise<{ criado?: string; erro?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();

  const [{ data: batches }, { data: tags }] = await Promise.all([
    supabase.from('tag_batches').select('id, name, quantity, created_at').order('created_at', { ascending: false }).limit(100),
    supabase.from('tags').select('batch_id, status'),
  ]);

  const stats: Record<string, { total: number; ativadas: number }> = {};
  for (const t of tags ?? []) {
    const k = t.batch_id ?? '_';
    stats[k] ??= { total: 0, ativadas: 0 };
    stats[k].total++;
    if (t.status === 'ativada') stats[k].ativadas++;
  }
  const estoque = (tags ?? []).filter((t) => t.status === 'gerada').length;

  return (
    <>
      {sp.criado ? <div className="alert alert-ok">Lote criado. Baixe o DXF abaixo para gravar no EzCAD.</div> : null}
      {sp.erro ? <div className="alert alert-error">Não foi possível criar o lote. Tente de novo.</div> : null}

      <div className="grid grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Novo lote</h3>
          <p className="muted small">Hoje há <strong>{estoque}</strong> tags em estoque (geradas, sem dono).</p>
          <form className="form" action={createBatch}>
            <label>Nome do lote<input name="name" placeholder="Ex.: Lote janeiro" maxLength={60} /></label>
            <label>Quantidade (até 200)<input name="quantity" type="number" min={1} max={200} defaultValue={20} /></label>
            <button className="btn btn-primary">Criar lote</button>
          </form>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Como gravar (EzCAD · fibra 20 W)</h3>
          <ol className="list">
            <li>Baixe o <strong>DXF</strong> do lote e importe no EzCAD.</li>
            <li>Selecione a camada <strong>QR</strong> e aplique a hachura (preenchimento).</li>
            <li>Desligue as camadas <strong>CONTORNO</strong> (círculo de 30 mm) e <strong>REFERENCIA</strong> (código) antes de marcar.</li>
            <li>Grave o código de cada tag no verso.</li>
            <li>Teste cada QR em 2 celulares antes de embalar.</li>
          </ol>
        </div>
      </div>

      <div className={s.sectionTitle}><h2>Lotes</h2></div>
      <div className={s.list}>
        {batches && batches.length ? batches.map((b: any) => {
          const st = stats[b.id] ?? { total: b.quantity, ativadas: 0 };
          const pct = st.total ? Math.round((st.ativadas / st.total) * 100) : 0;
          return (
            <div key={b.id} className={s.listRow}>
              <div style={{ minWidth: 220 }}>
                <strong>{b.name}</strong>
                <div className="muted small">{st.total} tags · criado em {dateOnly(b.created_at)}</div>
              </div>
              <div style={{ flex: 1, minWidth: 160, maxWidth: 260 }}>
                <div className="muted small" style={{ marginBottom: 4 }}>{st.ativadas} ativada{st.ativadas === 1 ? '' : 's'} ({pct}%)</div>
                <div className={s.progress} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <div className={s.progressFill} style={{ width: `${pct}%` }} />
                </div>
              </div>
              <div className="row">
                <a href={`/admin/lote/${b.id}/svg?formato=dxf`} className="btn btn-primary">DXF (EzCAD)</a>
                <a href={`/admin/lote/${b.id}/svg`} className="btn btn-outline">SVG</a>
                <a href={`/admin/lote/${b.id}/svg?formato=csv`} className="btn btn-outline">CSV</a>
              </div>
            </div>
          );
        }) : <div className={s.empty}>Nenhum lote ainda.</div>}
      </div>
    </>
  );
}
