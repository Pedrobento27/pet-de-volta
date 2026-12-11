import Link from 'next/link';

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="container">
          <span className="tagline">Tag de metal gravada a laser</span>
          <h1>Seu pet nunca anda sozinho.</h1>
          <p>
            Se ele fugir, quem encontrar escaneia a tag com o celular e te chama no WhatsApp ou envia a localização.
            Sem aplicativo, sem complicação.
          </p>
          <div className="actions">
            <Link href="#planos" className="btn btn-mint">Quero a tag</Link>
            <Link href="/ativar" className="btn btn-outline">Já tenho a tag</Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2>Como funciona</h2>
          <div className="grid grid-3 mt">
            <div className="card">
              <div className="step-num">1</div>
              <h3>Receba a tag</h3>
              <p className="muted">Tag de metal com QR code e o nome do seu pet, gravada a laser. Não descasca.</p>
            </div>
            <div className="card">
              <div className="step-num">2</div>
              <h3>Ative em 2 minutos</h3>
              <p className="muted">Escaneie a tag, entre com seu e-mail e cadastre a foto e os dados do pet.</p>
            </div>
            <div className="card">
              <div className="step-num">3</div>
              <h3>Fique tranquilo</h3>
              <p className="muted">Se alguém encontrar seu pet, escaneia a tag e te chama no WhatsApp com a localização.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-sand" id="planos">
        <div className="container">
          <h2>Uma tag, para sempre. Com 3 meses de Plus grátis.</h2>
          <p className="muted">A tag nunca para de funcionar. O Plus soma avisos e recursos para encontrar seu pet mais rápido.</p>
          <div className="grid grid-2 mt">
            <div className="card">
              <h3>Tag Pet de Volta</h3>
              <div className="price">R$ 49,90</div>
              <p className="muted small">pagamento único, com o nome do pet gravado</p>
              <ul className="list">
                <li>Página do pet ao escanear, para sempre</li>
                <li>Botão para quem achou te chamar no WhatsApp</li>
                <li>3 meses do plano Plus inclusos</li>
              </ul>
              <span className="btn btn-primary btn-block" aria-disabled="true">Vendas abrem em breve</span>
            </div>
            <div className="card card-highlight">
              <h3>Plus</h3>
              <div className="price">R$ 6,90<span className="small muted">/mês</span></div>
              <p className="muted small">ou R$ 59,90 por ano, depois dos 3 meses grátis</p>
              <ul className="list">
                <li>Aviso na hora quando a tag é escaneada</li>
                <li>Localização de quem encontrou</li>
                <li>Modo pet perdido</li>
                <li>Tag de reposição por ano</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
