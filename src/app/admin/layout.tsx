import Link from 'next/link';
import { requireAdmin } from './lib';
import AdminNav from './AdminNav';
import s from './admin.module.css';

export const metadata = { title: 'Admin — Pet de Volta', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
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

  // Pedidos que pedem ação (pagos para gravar + gravando para enviar).
  const { count } = await supabase.from('orders').select('id', { count: 'exact', head: true }).in('status', ['pago', 'em_producao']);

  return (
    <section className={`container ${s.shell}`}>
      <div className={s.top}>
        <h1>Admin</h1>
        <div className="row">
          <Link href="/painel" className="btn btn-outline">Minha conta</Link>
          <Link href="/" className="btn btn-outline">Ver o site</Link>
        </div>
      </div>
      <AdminNav pendingOrders={count ?? 0} />
      {children}
    </section>
  );
}
