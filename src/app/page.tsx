import Link from 'next/link';
import Reveal from '@/components/Reveal';
import TagVisual from '@/components/TagVisual';
import Faq from '@/components/Faq';

const TICKER = ['Sem aplicativo', 'Aviso pelo WhatsApp', 'Gravação a laser', 'Telefone protegido', 'Localização em 1 toque', 'Funciona para sempre'];

export default function Home() {
  return (
    <>
      {/* HERO */}
      <section className="hero">
        <div className="orb orb-mint" aria-hidden="true" />
        <div className="orb orb-blue" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="pill fade-up">Tag de metal com QR code, gravada a laser</span>
            <h1 className="fade-up" style={{ animationDelay: '80ms' }}>
              Seu pet nunca <span className="text-gradient">anda sozinho.</span>
            </h1>
            <p className="hero-lead fade-up" style={{ animationDelay: '160ms' }}>
              Se ele fugir, quem encontrar escaneia a tag com o celular e te chama no WhatsApp com a localização. Sem
              aplicativo, sem complicação.
            </p>
            <div className="hero-actions fade-up" style={{ animationDelay: '240ms' }}>
              <a href="#planos" className="btn btn-mint btn-lg btn-glow">
                Proteger meu pet
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
              </a>
              <a href="#como-funciona" className="btn btn-ghost btn-lg">Ver como funciona</a>
            </div>
            <ul className="hero-checks fade-up" style={{ animationDelay: '320ms' }}>
              <li>Ativa em 2 minutos</li>
              <li>3 meses de Plus grátis</li>
            </ul>
          </div>

          <div className="hero-visual zoom-in">
            <div className="phone">
              <div className="phone-notch" />
              <div className="phone-screen">
                <div className="ps-eyebrow">Você encontrou</div>
                <div className="ps-name">Luna</div>
                <div className="ps-meta">Vira-lata caramelo · 3 anos</div>
                <div className="ps-photo" aria-hidden="true">
                  <svg viewBox="0 0 64 64" width="56" height="56"><g fill="#fff" opacity="0.95"><ellipse cx="32" cy="40" rx="13" ry="11" /><circle cx="17" cy="26" r="5.5" /><circle cx="26" cy="18" r="5.5" /><circle cx="38" cy="18" r="5.5" /><circle cx="47" cy="26" r="5.5" /></g></svg>
                </div>
                <div className="ps-btn">Chamar o tutor no WhatsApp</div>
                <div className="ps-btn ps-btn-outline">Enviar minha localização</div>
                <div className="ps-note">Leva menos de 30 segundos</div>
              </div>
            </div>
            <TagVisual className="hero-tag float" />
            <div className="wa-card float" style={{ animationDelay: '1s' }}>
              <div className="wa-head">
                <span className="wa-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16"><path fill="#fff" d="M12 3a9 9 0 00-7.8 13.5L3 21l4.6-1.2A9 9 0 1012 3z" /></svg>
                </span>
                <div><strong>WhatsApp</strong><span>agora</span></div>
              </div>
              <p>Encontrei a Luna pela tag Pet de Volta. Estou aqui: Praça da Liberdade, BH</p>
            </div>
          </div>
        </div>
      </section>

      {/* TICKER */}
      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i}><i className="tick-dot" />{t}</span>
          ))}
        </div>
      </div>

      {/* NÚMEROS */}
      <section className="stats">
        <div className="container stats-grid">
          {[
            ['0', 'apps para instalar'],
            ['3', 'passos simples'],
            ['2 min', 'para ativar'],
            ['30 s', 'para quem achou te avisar'],
          ].map(([v, l], i) => (
            <Reveal key={l} delay={i * 80} className="stat">
              <div className="stat-value">{v}</div>
              <div className="stat-label">{l}</div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* PROBLEMA */}
      <section className="section section-sand">
        <div className="container">
          <Reveal className="section-head">
            <span className="eyebrow eyebrow-danger">O problema</span>
            <h2>Quando um pet foge, <span className="text-danger">cada minuto importa.</span></h2>
          </Reveal>
          <div className="grid grid-4 mt-lg">
            {[
              ['Some em segundos', 'Basta um portão aberto. As primeiras horas são as mais importantes para achar.'],
              ['Quem acha não sabe o que fazer', 'Sem informação, o pet vai para um abrigo ou continua na rua.'],
              ['Plaquinha com telefone falha', 'O número apaga, muda, e muita gente não liga para desconhecido.'],
              ['Procurar no escuro', 'Sem localização, a família roda o bairro sem saber por onde começar.'],
            ].map(([t, d], i) => (
              <Reveal key={t} delay={i * 90} className="card card-pain lift">
                <span className="pain-num">0{i + 1}</span>
                <h3>{t}</h3>
                <p className="muted">{d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* COMO FUNCIONA */}
      <section id="como-funciona" className="section section-dark">
        <div className="orb orb-center" aria-hidden="true" />
        <div className="container">
          <Reveal className="section-head">
            <span className="eyebrow">Como funciona</span>
            <h2>3 passos. <span className="text-gradient">Ele volta para casa.</span></h2>
          </Reveal>
          <div className="steps">
            <div className="steps-line" aria-hidden="true" />
            {[
              ['Receba a tag', 'Tag de metal com QR code gravado a laser, pronta para a coleira.'],
              ['Ative em 2 minutos', 'Escaneie, entre com seu e-mail e cadastre a foto e os dados do pet.'],
              ['Fique tranquilo', 'Quem achar escaneia e te chama no WhatsApp, com a localização.'],
            ].map(([t, d], i) => (
              <Reveal key={t} delay={i * 140} className="step">
                <div className="step-circle">{i + 1}</div>
                <h3>{t}</h3>
                <p>{d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* BENEFÍCIOS */}
      <section id="beneficios" className="section">
        <div className="container split">
          <div>
            <Reveal>
              <span className="eyebrow">Benefícios</span>
              <h2>Tudo que seu pet precisa em uma única tag.</h2>
            </Reveal>
            <div className="grid grid-2 mt">
              {[
                ['Localização em 1 toque', 'Quem achou envia onde está, sem digitar nada.'],
                ['Aviso pelo WhatsApp', 'A conversa abre no app que você já usa.'],
                ['Sem app para quem achou', 'Funciona em qualquer celular com câmera.'],
                ['Gravação que não apaga', 'Laser no metal: aguenta chuva, banho e brincadeira.'],
                ['Telefone protegido', 'Seu número nunca aparece escrito na página.'],
                ['Dados sempre atualizados', 'Mudou de número? Atualize. A tag continua a mesma.'],
              ].map(([t, d], i) => (
                <Reveal key={t} delay={(i % 2) * 80} className="feature lift">
                  <span className="feature-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="20" height="20"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </span>
                  <div>
                    <h3>{t}</h3>
                    <p className="muted small">{d}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
          <Reveal className="showcase" delay={120}>
            <TagVisual className="showcase-tag float" />
            <span className="chip chip-a">Resistente à água</span>
            <span className="chip chip-b">QR sempre legível</span>
          </Reveal>
        </div>
      </section>

      {/* COMPARAÇÃO */}
      <section className="section section-sand">
        <div className="container narrow-lg">
          <Reveal className="section-head">
            <h2>Por que Pet de Volta?</h2>
            <p className="muted">Compare com a plaquinha tradicional.</p>
          </Reveal>
          <Reveal className="compare" delay={100}>
            <div className="compare-row compare-head">
              <div>Situação</div><div>Plaquinha comum</div><div className="compare-us">Pet de Volta</div>
            </div>
            {[
              'Foto e nome do pet para quem achou',
              'Localização de onde ele está',
              'Telefone protegido',
              'Atualiza sem trocar a tag',
              'Funciona sem aplicativo',
            ].map((label, i) => (
              <div key={label} className="compare-row">
                <div>{label}</div>
                <div className="no">{i === 4 ? '✓' : '✕'}</div>
                <div className="compare-us yes">✓</div>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      {/* PLANOS */}
      <section id="planos" className="section">
        <div className="container">
          <Reveal className="section-head">
            <span className="eyebrow">Planos</span>
            <h2>Uma tag, para sempre. Com 3 meses de Plus grátis.</h2>
            <p className="muted">A tag nunca para de funcionar. O Plus soma avisos e recursos para encontrar seu pet mais rápido.</p>
          </Reveal>
          <div className="plans">
            <Reveal className="plan lift" delay={0}>
              <h3>Tag Pet de Volta</h3>
              <div className="plan-price"><small>R$</small>49,90<small>único</small></div>
              <ul className="checks">
                <li>Tag de metal gravada a laser</li>
                <li>Página do pet ao escanear, para sempre</li>
                <li>Botão para quem achou te chamar no WhatsApp</li>
                <li>3 meses do plano Plus inclusos</li>
              </ul>
              <span className="btn btn-primary btn-block btn-lg" aria-disabled="true">Vendas abrem em breve</span>
            </Reveal>
            <Reveal className="plan plan-featured" delay={120}>
              <span className="plan-badge">Mais completo</span>
              <h3>Plus</h3>
              <div className="plan-price"><small>R$</small>6,90<small>/mês</small></div>
              <p className="plan-sub">ou R$ 59,90 por ano, depois dos 3 meses grátis</p>
              <ul className="checks">
                <li>Aviso na hora quando a tag é escaneada</li>
                <li>Localização de quem encontrou</li>
                <li>Modo pet perdido</li>
                <li>Tag de reposição por ano</li>
              </ul>
              <Link href="/ativar" className="btn btn-mint btn-block btn-lg">Já tenho a tag</Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="section section-muted">
        <div className="container narrow-lg">
          <Reveal className="section-head">
            <span className="eyebrow">Dúvidas</span>
            <h2>Tudo que você precisa saber.</h2>
          </Reveal>
          <Reveal delay={80}><Faq /></Reveal>
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="cta-final">
        <div className="orb orb-mint orb-cta-a" aria-hidden="true" />
        <div className="orb orb-blue orb-cta-b" aria-hidden="true" />
        <Reveal className="container cta-inner">
          <h2>Não espere o susto acontecer. <span className="text-gradient">Proteja seu pet hoje.</span></h2>
          <p>Em 2 minutos seu pet está cadastrado e protegido.</p>
          <div className="hero-actions center">
            <a href="#planos" className="btn btn-mint btn-lg btn-glow">Quero a tag</a>
            <Link href="/ativar" className="btn btn-ghost btn-lg">Já tenho a tag</Link>
          </div>
          <div className="trust">
            {['Telefone protegido', 'Pagamento seguro', 'Suporte humano', 'Feito em BH'].map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </Reveal>
      </section>
    </>
  );
}
