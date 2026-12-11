import ActivateForm from './ActivateForm';

export const metadata = { title: 'Ativar tag — Pet de Volta' };

export default async function AtivarPage({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  const sp = await searchParams;
  const code = (sp.codigo ?? '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
  return (
    <section className="section">
      <div className="container narrow">
        <h1>Ativar tag</h1>
        <p className="muted">Leva 2 minutos. Ao ativar, você ganha 3 meses do plano Plus.</p>
        <ActivateForm initialCode={code} />
      </div>
    </section>
  );
}
