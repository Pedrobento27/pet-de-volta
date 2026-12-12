import Link from 'next/link';
import Image from 'next/image';
import Reveal from '@/components/Reveal';
import TagVisual from '@/components/TagVisual';
import Faq from '@/components/Faq';
import HeroVideo from '@/components/home/HeroVideo';
import DecodeCode from '@/components/home/DecodeCode';
import Offers from '@/components/home/Offers';
import { PHOTOS } from '@/lib/media';
import s from './home.module.css';

const ArrowIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
);

// Quadradinhos do QR que o "laser" acende (padrão fixo 9x9, com os 3 cantos de leitura).
const LASER = Array.from({ length: 81 }, (_, i) => {
  const x = i % 9, y = Math.floor(i / 9);
  const finder = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5);
  const on = finder ? !(x % 6 === 1 && y % 6 === 1) : (x * 7 + y * 11 + x * y) % 3 !== 0;
  return { on, d: `${(y * 9 + (y % 2 ? 8 - x : x)) * 40}ms` };
});

const TICKER = ['Sem aplicativo', 'Aviso pelo WhatsApp', 'Gravação a laser', 'Telefone protegido', 'Localização em 1 toque', 'Funciona para sempre'];

export default function Home() {
  return (
    <>
      <section className="hero">
        <HeroVideo />
        <div className="orb orb-mint" aria-hidden="true" />
        <div className="orb orb-blue" aria-hidden="true" />
        <div className={`container hero-grid ${s.heroAbove}`}>
          <div className="hero-copy">
            <span className="pill fade-up">Tag de metal com QR code, gravada a laser em BH</span>
            <h1 className="fade-up" style={{ animationDelay: '80ms' }}>
              Seu pet nunca <span className="text-gradient">anda sozinho.</span>
            </h1>
            <p className="hero-lead fade-up" style={{ animationDelay: '160ms' }}>
              Se ele fugir, quem encontrar escaneia a tag com o celular e te chama no WhatsApp com a localização. Sem
              aplicativo. Uma tag para cada pet da casa.
            </p>
            <div className="hero-actions fade-up" style={{ animationDelay: '240ms' }}>
              <a href="#planos" className={`btn btn-mint btn-lg btn-glow ${s.shine}`}>
                Escolher meu kit
                <ArrowIcon />
              </a>
              <a href="#como-funciona" className="btn btn-ghost btn-lg">Ver como funciona</a>
            </div>
            <ul className={`fade-up ${s.trustRow}`} style={{ animationDelay: '320ms' }}>
              <li>Frete grátis</li>
              <li>3 meses de Plus</li>
              <li>Pix ou cartão em até 3x</li>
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
            <div className={`${s.scanWrap} float`} style={{ animationDelay: '0.5s' }}>
              <TagVisual />
              <div className={s.scanBox} aria-hidden="true">
                <span className={s.corner} /><span className={s.corner} /><span className={s.corner} /><span className={s.corner} />
                <span className={s.scanLine} />
              </div>
            </div>
            <div className={s.toast} role="img" aria-label="Mensagem no WhatsApp: Encontrei a Luna pela tag Pet de Volta. Estou na Praça da Liberdade, BH">
              <div className={s.toastHead}>
                <span className={s.toastIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16"><path fill="#fff" d="M12 3a9 9 0 00-7.8 13.5L3 21l4.6-1.2A9 9 0 1012 3z" /></svg>
                </span>
                <div><strong>WhatsApp</strong><small>agora</small></div>
              </div>
              <div className={s.toastBody}>
                <span className={s.dots} aria-hidden="true"><i /><i /><i /></span>
                <p className={s.msg}>Encontrei a Luna pela tag Pet de Volta. Estou aqui: Praça da Liberdade, BH 📍</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i}><i className="tick-dot" />{t}</span>
          ))}
        </div>
      </div>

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

      <section id="como-funciona" className="section section-dark">
        <div className="orb orb-center" aria-hidden="true" />
        <div className="container">
          <Reveal className="section-head">
            <span className="eyebrow">Como funciona</span>
            <h2>3 passos. <span className="text-gradient">Ele volta para casa.</span></h2>
          </Reveal>
          <div className="steps">
            <div className="steps-line" aria-hidden="true" style={{ top: 64 }} />
            <Reveal delay={0} className={`step ${s.stepGate}`}>
              <div className={s.stepVisual} aria-hidden="true">
                <span className={s.stepNum}>1</span>
                <div className={s.laser}>
                  {LASER.map((c, i) => (
                    <span key={i} className={`${s.cell} ${c.on ? s.cellOn : ''}`} style={c.on ? ({ '--d': c.d } as React.CSSProperties) : undefined} />
                  ))}
                </div>
                <span className={s.laserHead} />
                <span className={s.stepCaption}>LASER 20W · FIBRA · gravando…</span>
              </div>
              <h3>Receba a tag</h3>
              <p>Tag de metal com QR code gravado a laser aqui em BH, pronta para a coleira.</p>
            </Reveal>
            <Reveal delay={140} className={`step ${s.stepGate}`}>
              <div className={s.stepVisual} aria-hidden="true">
                <span className={s.stepNum}>2</span>
                <DecodeCode />
              </div>
              <h3>Ative em 2 minutos</h3>
              <p>Escaneie, entre com seu e-mail e cadastre a foto e os dados de cada pet.</p>
            </Reveal>
            <Reveal delay={280} className={`step ${s.stepGate}`}>
              <div className={s.stepVisual} aria-hidden="true">
                <div className={s.radar} />
                <span className={s.stepNum}>3</span>
                <span className={s.ring} /><span className={s.ring} /><span className={s.ring} />
                <div className={s.pin} />
                <span className={s.stepCaption}>-19.9320, -43.9380</span>
              </div>
              <h3>Fique tranquilo</h3>
              <p>Quem achar escaneia e te chama no WhatsApp, com a localização.</p>
            </Reveal>
          </div>
        </div>
      </section>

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

      <Offers />

      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <span className="eyebrow">Para a família toda</span>
            <h2>Para cachorro, gato e para quem ama os dois.</h2>
            <p className="muted">A tag de 30 mm cabe na coleira do gato e na do cachorro grande.</p>
          </Reveal>
          <div className={s.gallery}>
            <Reveal className={`${s.photo} ${s.gWide}`}>
              <Image src={PHOTOS.casal.src} alt={PHOTOS.casal.alt} fill sizes="(max-width: 960px) 100vw, 600px" />
            </Reveal>
            <Reveal delay={100} className={`${s.photo} ${s.gTall}`}>
              <Image src={PHOTOS.manta.src} alt={PHOTOS.manta.alt} fill sizes="(max-width: 960px) 50vw, 300px" />
            </Reveal>
            <Reveal delay={200} className={`${s.photo} ${s.gTall}`}>
              <Image src={PHOTOS.filhote.src} alt={PHOTOS.filhote.alt} fill sizes="(max-width: 960px) 50vw, 300px" />
            </Reveal>
          </div>
        </div>
      </section>

      <section id="faq" className="section section-muted">
        <div className="container narrow-lg">
          <Reveal className="section-head">
            <span className="eyebrow">Dúvidas</span>
            <h2>Tudo que você precisa saber.</h2>
          </Reveal>
          <Reveal delay={80}><Faq /></Reveal>
        </div>
      </section>

      <section className="cta-final">
        <div className="orb orb-mint orb-cta-a" aria-hidden="true" />
        <div className="orb orb-blue orb-cta-b" aria-hidden="true" />
        <Reveal className="container cta-inner">
          <h2>Não espere o susto acontecer. <span className="text-gradient">Proteja todos hoje.</span></h2>
          <p>Gravada a laser em Belo Horizonte e enviada com frete grátis.</p>
          <div className="hero-actions center">
            <a href="#planos" className={`btn btn-mint btn-lg btn-glow ${s.shine}`}>Escolher meu kit <ArrowIcon /></a>
            <Link href="/ativar" className="btn btn-ghost btn-lg">Já tenho a tag</Link>
          </div>
          <div className="trust">
            {['Frete grátis', 'Pix ou cartão em até 3x', 'Telefone protegido', 'Feito em BH'].map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </Reveal>
      </section>
      <div className={s.stickySpacer} />
    </>
  );
}
