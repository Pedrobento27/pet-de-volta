'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { PLUS_TIERS, brl, tierFor } from '@/lib/pricing';

type Sub = {
  plan: string; pets?: number | null; amount_cents?: number | null; status: string; trial_ends_at: string | null; current_period_end: string | null;
  next_payment_at: string | null; mp_status: string | null; pending_plan: string | null; pending_pets?: number | null;
} | null;

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '');
function planLabel(sub: NonNullable<Sub>) {
  const per = sub.plan === 'anual' ? 'ano' : 'mês';
  const t = tierFor(sub.pets ?? 1);
  const value = sub.amount_cents != null ? brl(sub.amount_cents) : brl(sub.plan === 'anual' ? t.anual : t.mensal);
  return `${sub.plan === 'anual' ? 'anual' : 'mensal'} para ${t.label} (${value}/${per})`;
}

async function call(body: Record<string, unknown>) {
  const supabase = createClient();
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/subscription`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Algo deu errado. Tente de novo.');
  return data;
}

export default function SubscribePanel({ initial, email, returned, petCount = 0 }: { initial: Sub; email: string; returned: boolean; petCount?: number }) {
  const [sub, setSub] = useState<Sub>(initial);
  const [offer, setOffer] = useState<'anual' | 'mensal'>('anual');
  const [pets, setPets] = useState(Math.min(Math.max(initial?.pending_pets ?? petCount, 1), 4));
  const tier = tierFor(pets);
  const [payerEmail, setPayerEmail] = useState(email);
  const [busy, setBusy] = useState<string | null>(returned ? 'sync' : null);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  async function refresh() {
    try {
      const data = await call({ action: 'status' });
      setSub(data.subscription ?? null);
    } catch (e: any) { setError(e.message); }
  }

  useEffect(() => {
    if (!returned) return;
    // Volta do Mercado Pago: confere a assinatura (o aviso automático pode levar alguns segundos).
    (async () => {
      for (let i = 0; i < 4; i++) {
        const data = await call({ action: 'status' }).catch(() => null);
        if (data?.subscription) setSub(data.subscription);
        if (data?.subscription?.mp_status === 'authorized') break;
        await new Promise((r) => setTimeout(r, 2500));
      }
      setBusy(null);
    })();
  }, [returned]);

  async function subscribe(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy('create');
    setError(null);
    try {
      const data = await call({ action: 'create', offer, pets, payerEmail });
      window.location.href = data.init_point;
    } catch (err: any) {
      setError(err.message);
      setBusy(null);
    }
  }

  async function lifecycle(action: 'cancel' | 'pause' | 'reactivate') {
    setBusy(action);
    setError(null);
    try {
      await call({ action });
      await refresh();
      setConfirmCancel(false);
    } catch (err: any) { setError(err.message); }
    setBusy(null);
  }

  const now = Date.now();
  const inTrial = !!sub?.trial_ends_at && new Date(sub.trial_ends_at).getTime() > now;
  const paidUntil = sub?.current_period_end && new Date(sub.current_period_end).getTime() > now ? sub.current_period_end : null;
  const mp = sub?.mp_status;

  return (
    <div className="auth-card">
      {error ? <div className="alert alert-error">{error}</div> : null}
      {busy === 'sync' ? <div className="alert alert-ok">Conferindo sua assinatura com o Mercado Pago…</div> : null}

      {mp === 'authorized' ? (
        <>
          <div className="alert alert-ok">
            <strong>Plus ativo</strong>, plano {planLabel(sub!)}.
            {inTrial ? ` A primeira cobrança é em ${fmt(sub!.trial_ends_at)}, quando acabam os meses grátis.` : sub?.next_payment_at ? ` Próxima cobrança em ${fmt(sub.next_payment_at)}.` : ''}
          </div>
          {confirmCancel ? (
            <div className="card">
              <p style={{ marginTop: 0 }}>
                Cancelar o Plus? {paidUntil || inTrial ? `Você continua com o Plus até ${fmt(paidUntil ?? sub!.trial_ends_at)}.` : ''} A tag continua
                funcionando no plano Básico.
              </p>
              <div className="row">
                <button className="btn btn-danger" disabled={!!busy} onClick={() => lifecycle('cancel')}>{busy === 'cancel' ? 'Cancelando…' : 'Sim, cancelar'}</button>
                <button className="btn btn-outline" onClick={() => setConfirmCancel(false)}>Manter o Plus</button>
              </div>
            </div>
          ) : (
            <div className="row">
              <button className="btn btn-outline" disabled={!!busy} onClick={() => lifecycle('pause')}>{busy === 'pause' ? 'Pausando…' : 'Pausar cobranças'}</button>
              <button className="btn btn-outline" onClick={() => setConfirmCancel(true)}>Cancelar assinatura</button>
            </div>
          )}
        </>
      ) : mp === 'paused' ? (
        <>
          <div className="alert alert-lost">Sua assinatura está pausada. {paidUntil ? `O Plus vale até ${fmt(paidUntil)}.` : ''}</div>
          <div className="row">
            <button className="btn btn-mint" disabled={!!busy} onClick={() => lifecycle('reactivate')}>{busy === 'reactivate' ? 'Reativando…' : 'Reativar'}</button>
            <button className="btn btn-outline" disabled={!!busy} onClick={() => lifecycle('cancel')}>Cancelar</button>
          </div>
        </>
      ) : (
        <form className="form" onSubmit={subscribe}>
          {inTrial ? (
            <div className="alert alert-ok">Você tem o Plus grátis até {fmt(sub!.trial_ends_at)}. Assine agora e a primeira cobrança só acontece nessa data.</div>
          ) : paidUntil ? (
            <div className="alert alert-ok">Seu Plus vale até {fmt(paidUntil)}. Assine de novo para continuar depois disso.</div>
          ) : (
            <div className="alert alert-lost">Você está no plano Básico: a tag funciona, mas sem os avisos do Plus.</div>
          )}
          {mp === 'pending' && sub?.pending_plan && busy !== 'sync' ? (
            <p className="muted small" style={{ margin: 0 }}>
              Você começou uma assinatura e ainda não concluiu no Mercado Pago. Pode tentar de novo abaixo.{' '}
              <button type="button" className="link-btn" onClick={refresh}>Atualizar status</button>
            </p>
          ) : null}

          <div>
            <strong style={{ display: 'block', marginBottom: 8 }}>Quantos pets na casa?</strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }} role="group" aria-label="Quantidade de pets">
              {PLUS_TIERS.map((t) => (
                <button key={t.pets} type="button" aria-pressed={pets === t.pets} onClick={() => setPets(t.pets)}
                  className="card" style={{ cursor: 'pointer', padding: '10px 6px', textAlign: 'center', font: 'inherit', color: 'inherit', borderColor: pets === t.pets ? 'var(--indigo)' : undefined, borderWidth: pets === t.pets ? 2 : 1 }}>
                  <strong style={{ fontSize: '0.92rem' }}>{t.label}</strong>
                </button>
              ))}
            </div>
            {petCount > 0 ? <span className="muted small">Você tem {petCount} {petCount === 1 ? 'pet cadastrado' : 'pets cadastrados'}.</span> : null}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {(['anual', 'mensal'] as const).map((o) => (
              <label key={o} className="card" style={{ cursor: 'pointer', borderColor: offer === o ? 'var(--mint)' : undefined, borderWidth: offer === o ? 2 : 1 }}>
                <input type="radio" name="offer" value={o} checked={offer === o} onChange={() => setOffer(o)} style={{ marginRight: 8 }} />
                <strong>{o === 'anual' ? 'Anual' : 'Mensal'}</strong>
                <div className="price" style={{ fontSize: '1.6rem' }}>{brl(o === 'anual' ? tier.anual : tier.mensal)}</div>
                <span className="muted small">{o === 'anual' ? 'por ano · 2 meses grátis' : 'por mês'}</span>
              </label>
            ))}
          </div>

          <label>
            E-mail da sua conta Mercado Pago
            <input type="email" required value={payerEmail} onChange={(e) => setPayerEmail(e.target.value)} maxLength={120} />
            <span className="muted small">Use o mesmo e-mail com que você entra no Mercado Pago.</span>
          </label>

          <button className="btn btn-mint btn-block btn-lg" data-mp-subscription-cta="without-plan-pending" disabled={!!busy}>
            {busy === 'create' ? 'Abrindo o Mercado Pago…' : 'Assinar com Mercado Pago'}
          </button>
          <p className="muted small" style={{ textAlign: 'center', margin: 0 }}>
            Cobrança automática no cartão. Cancele quando quiser, aqui mesmo.
          </p>
        </form>
      )}

      <p className="small mt" style={{ textAlign: 'center' }}><Link href="/painel">Voltar para minha conta</Link></p>
    </div>
  );
}
