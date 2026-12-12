'use client';

import { useEffect, useState } from 'react';
import { brl, plusCents, type PlusOffer } from '@/lib/pricing';

type Props = {
  orderId: string;
  offer: PlusOffer;
  pets: number;
  startAt: string | null;
  status: string | null;
  returning: boolean;
};

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }) : '';

async function call(body: Record<string, unknown>) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/subscription`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Não foi possível falar com o Mercado Pago.');
  return data;
}

// Passo da compra com Plus pré-aprovado: o tutor autoriza o cartão agora, a primeira cobrança só vem depois dos 3 meses grátis.
export default function PlusAuthorize({ orderId, offer, pets, startAt, status, returning }: Props) {
  const [st, setSt] = useState(status);
  const [start, setStart] = useState(startAt);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(returning && status !== 'authorized');
  const [error, setError] = useState<string | null>(null);

  // Volta do Mercado Pago: confere a assinatura algumas vezes (o aviso pode levar alguns segundos).
  useEffect(() => {
    if (!returning || status === 'authorized') return;
    let alive = true;
    (async () => {
      for (let i = 0; i < 5 && alive; i++) {
        try {
          const d = await call({ action: 'order-sync', orderId });
          if (!alive) return;
          setSt(d.status ?? null);
          setStart(d.startAt ?? null);
          if (d.status === 'authorized') break;
        } catch { /* tenta de novo */ }
        await new Promise((r) => setTimeout(r, 2500));
      }
      if (alive) setChecking(false);
    })();
    return () => { alive = false; };
  }, [returning, status, orderId]);

  async function authorize(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const d = await call({ action: 'order-start', orderId, ...(email.trim() ? { payerEmail: email.trim() } : {}) });
      if (!d.init_point) throw new Error('Não foi possível abrir o Mercado Pago.');
      window.location.href = d.init_point;
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  }

  const price = `${brl(plusCents(offer, pets))}${offer === 'anual' ? '/ano' : '/mês'}`;

  if (st === 'authorized') {
    return (
      <div className="card mt" style={{ borderColor: 'var(--mint, #2DD4A8)' }}>
        <strong>Plus garantido para depois dos 3 meses grátis</strong>
        <p className="muted small" style={{ margin: '6px 0 0' }}>
          Cartão autorizado: {price}, primeira cobrança em {fmt(start) || 'cerca de 3 meses'}. Avisamos por e-mail 7 dias antes, e você
          pode cancelar quando quiser em petdevolta.app/assinar.
        </p>
      </div>
    );
  }

  if (checking) {
    return <div className="card mt"><p className="muted" style={{ margin: 0 }}>Conferindo a autorização no Mercado Pago…</p></div>;
  }

  return (
    <form className="card mt form" onSubmit={authorize} style={{ display: 'grid', gap: 10 }}>
      <strong>Último passo: autorizar o Plus</strong>
      <p className="muted small" style={{ margin: 0 }}>
        Você escolheu continuar com o Plus depois dos 3 meses grátis ({price}). Autorize o cartão no Mercado Pago: <strong>nada é cobrado
        agora</strong>, a primeira cobrança é em {fmt(start) || 'cerca de 3 meses'} e avisamos 7 dias antes. Se preferir, pule este passo e
        assine depois pelo painel.
      </p>
      {error ? <div className="alert alert-error">{error}</div> : null}
      <label>
        E-mail da sua conta Mercado Pago <span className="muted small">(em branco = o e-mail da compra)</span>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} autoComplete="email" />
      </label>
      <button className="btn btn-mint btn-block" disabled={busy}>{busy ? 'Abrindo o Mercado Pago…' : 'Autorizar no Mercado Pago'}</button>
    </form>
  );
}
