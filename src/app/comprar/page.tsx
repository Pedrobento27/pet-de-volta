import BuyForm from './BuyForm';

export const metadata = { title: 'Comprar tag — Pet de Volta' };

export default function ComprarPage() {
  return (
    <section className="section">
      <div className="container narrow">
        <span className="eyebrow">Tag Pet de Volta</span>
        <h1>Comprar sua tag</h1>
        <p className="muted">Tag de metal gravada a laser, com 3 meses do Plus inclusos e frete grátis. Leva 1 minuto.</p>
        <div className="auth-card">
          <BuyForm />
        </div>
      </div>
    </section>
  );
}
