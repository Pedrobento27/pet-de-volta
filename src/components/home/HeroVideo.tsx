'use client';

import { useEffect, useRef, useState } from 'react';
import { HERO_POSTER, HERO_VIDEO } from '@/lib/media';
import s from '@/app/home.module.css';

// Vídeo em loop no fundo do topo. No celular com dados móveis, com "economia de dados"
// ou com "reduzir movimento", fica só a foto (o vídeo nem é baixado).
export default function HeroVideo() {
  const [play, setPlay] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const conn = (navigator as any).connection;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const small = window.matchMedia('(max-width: 720px)').matches;
    const onWifi = conn?.type === 'wifi' || conn?.type === 'ethernet';
    if (reduce || conn?.saveData || (small && !onWifi)) return;
    setPlay(true);
  }, []);

  useEffect(() => {
    if (play) ref.current?.play().catch(() => setPlay(false));
  }, [play]);

  return (
    <div className={s.heroMedia} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={HERO_POSTER} alt="" fetchPriority="high" />
      {play ? (
        <video ref={ref} src={HERO_VIDEO} poster={HERO_POSTER} muted loop playsInline autoPlay preload="auto" onError={() => setPlay(false)} />
      ) : null}
    </div>
  );
}
