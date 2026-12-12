import BuyForm from './BuyForm';
import { MAX_TAGS } from '@/lib/pricing';

export const metadata = { title: 'Comprar tags — Pet de Volta' };

export default async function ComprarPage({ searchParams }: { searchParams: Promise<{ kit?: string }> }) {
  const { kit } = await searchParams;
  const n = Number(kit);
  const initial = Number.isInteger(n) && n >= 1 && n <= MAX_TAGS ? n : 1;
  return (
    <section className="section">
      <div className="container narrow">
        <span className="eyebrow">Tag Pet de Volta</span>
        <h1>Proteja todos os pets da casa</h1>
        <p className="muted">Uma tag de metal gravada a laser para cada pet, com 3 meses do Plus para a casa toda e frete grátis. Leva 1 minuto.</p>
        <div className="auth-card">
          <BuyForm initialQty={initial} />
        </div>
      </div>
    </section>
  );
}
