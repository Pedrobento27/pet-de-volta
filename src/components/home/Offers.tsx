'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { KITS, PLUS_TIERS, EXTRA_TAG_CENTS, brl, kitCents, kitName } from '@/lib/pricing';
import { PHOTOS, PLUS_VIDEO } from '@/lib/media';
import s from '@/app/home.module.css';

const COUNTS = [
  { n: 1, label: '1 pet' },
  { n: 2, label: '2 pets' },
  { n: 3, label: '3 pets' },
  { n: 4, label: '4 ou mais' },
];

// Kits + Plus por faixa + barra fixa no celular. Tudo reage a "quantos pets moram com você".
export default function Offers() {
  const [pets, setPets] = useState(2);
  const [sticky, setSticky] = useState(false);
  const [plusVideo, setPlusVideo] = useState(false);
  const plusRef = useRef<HTMLDivElement>(null);
  const rec = Math.min(pets, 3);
  const buyN = pets >= 4 ? 4 : pets;

  useEffect(() => {
    const kits = document.getElementById('planos');
    const onScroll = () => {
      const past = window.scrollY > 640;
      const r = kits?.getBoundingClientRect();
      const kitsOnScreen = r ? r.top < window.innerHeight * 0.6 && r.bottom > 120 : false;
      setSticky(past && !kitsOnScreen);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Vídeo do Plus: só carrega quando a seção aparece, e nunca com "reduzir movimento" ou economia de dados.
  useEffect(() => {
    const el = plusRef.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!el || reduce || (navigator as any).connection?.saveData || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setPlusVideo(true); io.disconnect(); }
    }, { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <section id="planos" className="section section-sand">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Kits</span>
            <h2>Uma tag para cada pet da casa.</h2>
            <p className="muted">Quanto mais pets, menos você paga por tag. Todo kit vem com frete grátis e 3 meses de Plus para a casa toda.</p>
          </div>

          <div className={s.petsAsk}>
            <strong id="pets-q">Quantos pets moram com você?</strong>
            <div className={s.segmented} role="group" aria-labelledby="pets-q">
              {COUNTS.map((c) => (
                <button key={c.n} type="button" aria-pressed={pets === c.n} onClick={() => setPets(c.n)}>{c.label}</button>
              ))}
            </div>
          </div>

          <div className={s.kits}>
            {KITS.map((k) => {
              const r = k.n === rec;
              return (
                <div key={k.n} className={`${s.kit} ${r ? s.kitRec : ''}`}>
                  <div className={s.kitTop}>
                    <h3>{k.name}</h3>
                    {r ? <span className={s.badge}>Ideal para você</span> : null}
                  </div>
                  <p className={s.kitTags}>{k.tags}</p>
                  <div className={s.kitPrice}>{brl(k.cents)}</div>
                  <p className={s.kitEach}>{k.each}</p>
                  <p className={s.kitSave}>{k.save}</p>
                  <ul>
                    <li>{k.n === 1 ? 'Nome do pet gravado no verso' : 'Nome de cada pet gravado no verso'}</li>
                    <li>3 meses de Plus para a casa toda</li>
                    <li>Frete grátis</li>
                  </ul>
                  <Link
                    href={`/comprar?kit=${k.n === 3 && pets >= 4 ? 4 : k.n}`}
                    className={`${s.kitBtn} ${r ? `${s.kitBtnRec} ${s.shine}` : ''}`}
                    data-mp-checkout-cta="checkout-pro"
                  >
                    {r ? 'Proteger meus pets agora →' : 'Quero este kit'}
                  </Link>
                </div>
              );
            })}
          </div>
          <p className={s.extra}>
            Mais de 3 pets? A partir da 4ª tag, cada uma sai por <strong>{brl(EXTRA_TAG_CENTS)}</strong>. Você escolhe a quantidade no próximo passo.
          </p>
        </div>
      </section>

      <section className={`section ${s.plus}`}>
        <div className={`container ${s.plusGrid}`}>
          <div ref={plusRef} className={`${s.photo} ${s.plusPhoto}`}>
            <Image src={PHOTOS.plus.src} alt={PHOTOS.plus.alt} fill sizes="(max-width: 960px) 100vw, 560px" />
            {plusVideo ? (
              <video style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} src={PLUS_VIDEO} poster={PHOTOS.plus.src} muted loop playsInline autoPlay preload="auto"
                aria-hidden="true" onError={() => setPlusVideo(false)} />
            ) : null}
            <div className={s.plusRadar} aria-hidden="true">
              <div className={s.radar} />
              <span className={s.ring} /><span className={s.ring} /><span className={s.ring} />
              <div className={s.pin} />
              <span className={s.coords}>-19.9320, -43.9380</span>
            </div>
          </div>
          <div className={s.plusCopy}>
            <span className={s.plusEyebrow}>Plano Plus</span>
            <h2>Uma assinatura protege todos os pets da casa.</h2>
            <p>Um Plus só para a casa, e quanto mais pets, menos você paga por cada um. Aviso na hora quando qualquer tag for escaneada, carteirinha de saúde com lembrete de vacinas, um segundo tutor recebendo os avisos e Modo pet perdido.</p>
            <div className={s.tiers}>
              {PLUS_TIERS.map((t) => (
                <div key={t.pets} className={`${s.tier} ${t.pets === pets ? s.tierOn : ''}`}>
                  <span>{t.label}</span>
                  <strong>{brl(t.mensal)}</strong>
                  <small>{t.pets === 1 ? 'por mês' : t.pets === 4 ? 'por mês, casa toda' : `${brl(Math.round(t.mensal / t.pets))} por pet`}</small>
                </div>
              ))}
            </div>
            <p>No anual você ganha 2 meses: a partir de <strong style={{ color: '#fff' }}>{brl(PLUS_TIERS[0].anual)}/ano</strong>, menos de R$ 5 por mês.</p>
            <p className={s.plusNote}>Os 3 primeiros meses já vêm em qualquer kit. Sem o Plus, a tag continua funcionando para sempre.</p>
          </div>
        </div>
      </section>

      <div className={`${s.stickyBar} ${sticky ? s.stickyOn : ''}`} aria-hidden={!sticky}>
        <div className={s.stickyInfo}>
          <span>{kitName(buyN === 4 ? 4 : rec)} · frete grátis</span>
          <strong>{brl(kitCents(buyN === 4 ? 4 : rec))}</strong>
        </div>
        <Link href={`/comprar?kit=${buyN === 4 ? 4 : rec}`} className={`${s.stickyBtn} ${s.shine}`} tabIndex={sticky ? 0 : -1}>Proteger agora</Link>
      </div>
    </>
  );
}
