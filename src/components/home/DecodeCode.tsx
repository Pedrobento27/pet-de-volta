'use client';

import { useEffect, useRef, useState } from 'react';
import s from '@/app/home.module.css';

const FINAL = 'PDV-6F9P-7Q';
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// Letras embaralham e travam no código da tag, como na tela de ativar.
export default function DecodeCode() {
  const [text, setText] = useState(FINAL);
  const [done, setDone] = useState(true);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    let pause: ReturnType<typeof setTimeout> | undefined;

    const run = () => {
      let frame = 0;
      setDone(false);
      timer = setInterval(() => {
        frame++;
        const locked = Math.floor(frame / 3);
        setText(
          FINAL.split('')
            .map((c, i) => (c === '-' || i < locked ? c : CHARS[Math.floor(Math.random() * CHARS.length)]))
            .join(''),
        );
        if (locked >= FINAL.length) {
          clearInterval(timer);
          setDone(true);
          pause = setTimeout(run, 3200);
        }
      }, 70);
    };

    const io = new IntersectionObserver(([e]) => {
      clearInterval(timer);
      clearTimeout(pause);
      if (e.isIntersecting) run();
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); clearInterval(timer); clearTimeout(pause); };
  }, []);

  return (
    <div ref={ref} style={{ textAlign: 'center' }}>
      <div className={s.decode} aria-label={`Código da tag ${FINAL}`}>{text}</div>
      <span className={s.decodeOk} style={{ opacity: done ? 1 : 0 }}>Tag encontrada ✓</span>
    </div>
  );
}
