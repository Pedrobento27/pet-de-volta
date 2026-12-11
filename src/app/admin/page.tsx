import Link from 'next/link';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export const metadata = { title: 'Admin — Pet de Volta' };
export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/entrar?next=/admin');
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  return { supabase, isAdmin: profile?.role === 'admin' };
}

async function createBatch(formData: FormData) {
  'use server';
  const { supabase, isAdmin } = await requireAdmin();
  if (!isAdmin) return;
  const name = String(formData.get('name') ?? '').trim().slice(0, 60) || `Lote ${new Date().toLocaleDateString('pt-BR')}`;
  const quantity = Math.max(1, Math.min(200, Number(formData.get('quantity') ?? 10) || 10));
  await supabase.rpc('create_tag_batch', { _name: name, _quantity: quantity, _partner_id: null });
  revalidatePath('/admin');
}

async function advanceOrder(formData: FormData) {
  'use server';
  const { supabase, isAdmin } = await requireAdmin();
  if (!isAdmin) return;
  const id = String(formData.get('id') ?? '');
  const to = String(formData.get('to') ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id) || !['em_producao', 'enviado'].includes(to)) return;
  const tracking = String(formData.get('tracking') ?? '').trim().slice(0, 40);
  await supabase.from('orders').update({ status: to, ...(tracking ? { tracking_code: tracking } : {}) }).eq('id', id);
  revalidatePath('/admin');
}

export default async function AdminPage() {
  const { supabase, isAdmin } = await requireAdmin();
  if (!isAdmin) {
    return (
      <section className="section">
        <div className="container narrow">
          <h1>Acesso restrito</h1>
          <p className="muted">Esta área é só para administradores.</p>
          <Link href="/painel" className="btn btn-primary">Voltar para minha conta</Link>
        </div>
      </section>
    );
  }

  const [{ data: batches }, { count: activeCount }, { count: totalCount }, { count: scanCount }, { data: orders }] = await Promise.all([
    supabase.from('tag_batches').select('id, name, quantity, created_at').order('created_at', { ascending: false }).limit(50),
    supabase.from('tags').select('id', { count: 'exact', head: true }).eq('status', 'ativada'),
    supabase.from('tags').select('id', { count: 'exact', head: true }),
    supabase.from('scans').select('id', { count: 'exact', head: true }),
    supabase.from('orders').select('id, created_at, status, buyer_name, buyer_email, buyer_whatsapp, engraving_name, shipping, mp_status, tracking_code')
      .order('created_at', { ascending: false }).limit(100),
  ]);
  // Esconde tentativas abandonadas (pendentes há mais de 3 dias) e falhas ao abrir o pagamento.
  const visibleOrders = (orders ?? []).filter((o: any) =>
    !String(o.mp_status ?? '').startsWith('erro_preferencia') &&
    (o.status !== 'pendente' || Date.now() - new Date(o.created_at).getTime() < 3 * 864e5));

  return (
    <section className="section">
      <div className="container">
        <h1>Admin</h1>
        <div className="grid grid-3 mt">
          <div className="card"><p className="muted small">Tags criadas</p><div className="price">{totalCount ?? 0}</div></div>
          <div className="card"><p className="muted small">Tags ativadas</p><div className="price">{activeCount ?? 0}</div></div>
          <div className="card"><p className="muted small">Escaneamentos</p><div className="price">{scanCount ?? 0}</div></div>
        </div>

        <div className="grid grid-2 mt">
          <div className="card">
            <h3>Novo lote de tags</h3>
            <form className="form" action={createBatch}>
              <label>
                Nome do lote
                <input name="name" placeholder="Ex.: Lote piloto dezembro" maxLength={60} />
              </label>
              <label>
                Quantidade (até 200 por lote)
                <input name="quantity" type="number" min={1} max={200} defaultValue={20} />
              </label>
              <button className="btn btn-primary">Criar lote</button>
            </form>
          </div>
          <div className="card">
            <h3>Como gravar</h3>
            <ol className="list">
              <li>Crie o lote e baixe o DXF (EzCAD).</li>
              <li>No EzCAD: importe o DXF, selecione a camada QR e aplique a hachura (preenchimento). Desligue as camadas CONTORNO (círculo de 30 mm) e REFERENCIA (código) antes de marcar.</li>
              <li>Grave o código de cada tag no verso.</li>
              <li>Teste cada QR em 2 celulares antes de embalar.</li>
            </ol>
          </div>
        </div>

        <div className="card mt">
          <h3>Pedidos</h3>
          {visibleOrders.length > 0 ? (
            <table>
              <thead><tr><th>Data</th><th>Status</th><th>Cliente</th><th>Pet</th><th>Entrega</th><th>Ação</th></tr></thead>
              <tbody>
                {visibleOrders.map((o: any) => {
                  const s = o.shipping ?? {};
                  return (
                    <tr key={o.id}>
                      <td>{new Date(o.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                      <td><span className="badge">{o.status}</span></td>
                      <td>{o.buyer_name}<br /><span className="muted small">{o.buyer_email} · {o.buyer_whatsapp}</span></td>
                      <td>{o.engraving_name || '—'}</td>
                      <td className="small">{s.street}, {s.number}{s.complement ? ` - ${s.complement}` : ''}<br />{s.district} · {s.city}/{s.uf} · {s.cep}</td>
                      <td>
                        {o.status === 'pago' || o.status === 'em_producao' ? (
                          <form action={advanceOrder} className="row">
                            <input type="hidden" name="id" value={o.id} />
                            <input type="hidden" name="to" value={o.status === 'pago' ? 'em_producao' : 'enviado'} />
                            {o.status === 'em_producao' ? <input name="tracking" placeholder="Rastreio" maxLength={40} style={{ width: 120 }} /> : null}
                            <button className="btn btn-outline">{o.status === 'pago' ? 'Gravando' : 'Enviado'}</button>
                          </form>
                        ) : o.tracking_code ? <span className="small">{o.tracking_code}</span> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="muted">Nenhum pedido ainda.</p>
          )}
        </div>

        <div className="card mt">
          <h3>Lotes</h3>
          {batches && batches.length > 0 ? (
            <table>
              <thead><tr><th>Lote</th><th>Qtd.</th><th>Criado em</th><th>Arquivos</th></tr></thead>
              <tbody>
                {batches.map((b: any) => (
                  <tr key={b.id}>
                    <td>{b.name}</td>
                    <td>{b.quantity}</td>
                    <td>{new Date(b.created_at).toLocaleDateString('pt-BR')}</td>
                    <td className="row">
                      <a href={`/admin/lote/${b.id}/svg?formato=dxf`} className="btn btn-primary">DXF (EzCAD)</a>
                      <a href={`/admin/lote/${b.id}/svg`} className="btn btn-outline">SVG</a>
                      <a href={`/admin/lote/${b.id}/svg?formato=csv`} className="btn btn-outline">Lista CSV</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">Nenhum lote ainda.</p>
          )}
        </div>
      </div>
    </section>
  );
}
