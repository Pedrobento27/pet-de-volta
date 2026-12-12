'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { MAX_TAGS, brl, firstChargeDate, kitCents, kitName, kitSavings, plusCents, type PlusOffer } from '@/lib/pricing';

const two: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 };
const cepRow: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 };
const numRow: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 };
const cityRow: React.CSSProperties = { display: 'grid', gridTemplateColumns: '3fr 1fr', gap: 12 };

const OPTIONS = [
  { n: 1, label: '1 tag' },
  { n: 2, label: 'Dupla' },
  { n: 3, label: 'Família' },
  { n: 4, label: '4 ou mais' },
];

const optStyle = (on: boolean): React.CSSProperties => ({
  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '12px 6px', borderRadius: 16, cursor: 'pointer',
  border: on ? '2px solid var(--indigo)' : '1px solid var(--border)', background: on ? 'rgba(61, 52, 181, 0.06)' : '#fff',
  font: 'inherit', color: 'inherit', minHeight: 64,
});

export default function BuyForm({ initialQty = 1 }: { initialQty?: number }) {
  const [qty, setQty] = useState(initialQty);
  const [names, setNames] = useState<string[]>(Array(MAX_TAGS).fill(''));
  const [f, setF] = useState({
    name: '', email: '', whatsapp: '',
    cep: '', street: '', number: '', complement: '', district: '', city: '', uf: '',
  });
  const [plusOptIn, setPlusOptIn] = useState(false); // desmarcado por padrão (CDC)
  const [plusOffer, setPlusOffer] = useState<PlusOffer>('mensal');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function lookupCep(value: string) {
    const cep = value.replace(/\D/g, '');
    if (cep.length !== 8) return;
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const d = await r.json();
      if (d && !d.erro) {
        setF((s) => ({
          ...s,
          street: s.street || d.logradouro || '',
          district: s.district || d.bairro || '',
          city: d.localidade || s.city,
          uf: d.uf || s.uf,
        }));
      }
    } catch { /* preenchimento manual */ }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
          ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ ...f, quantity: qty, petNames: names.slice(0, qty), plusOptIn, plusOffer }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.init_point) throw new Error(data.error || 'Não foi possível abrir o pagamento.');
      window.location.href = data.init_point;
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      {error ? <div className="alert alert-error">{error}</div> : null}

      <h3 style={{ margin: '4px 0 0' }}>Quantos pets?</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }} role="group" aria-label="Quantidade de tags">
        {OPTIONS.map((o) => {
          const on = o.n === 4 ? qty >= 4 : qty === o.n;
          return (
            <button key={o.n} type="button" aria-pressed={on} style={optStyle(on)} onClick={() => setQty(o.n === 4 ? Math.max(4, qty) : o.n)}>
              <strong style={{ fontSize: '0.95rem' }}>{o.label}</strong>
              <span className="muted small">{o.n === 4 ? 'a partir de ' + brl(kitCents(4)) : brl(kitCents(o.n))}</span>
            </button>
          );
        })}
      </div>
      {qty >= 4 ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
          <button type="button" className="btn btn-outline btn-sm" aria-label="Menos uma tag" onClick={() => setQty((q) => Math.max(4, q - 1))} disabled={qty <= 4}>−</button>
          <strong aria-live="polite">{qty} tags</strong>
          <button type="button" className="btn btn-outline btn-sm" aria-label="Mais uma tag" onClick={() => setQty((q) => Math.min(MAX_TAGS, q + 1))} disabled={qty >= MAX_TAGS}>+</button>
        </div>
      ) : null}

      <div style={{ display: 'grid', gridTemplateColumns: qty > 1 ? '1fr 1fr' : '1fr', gap: 12 }}>
        {Array.from({ length: qty }, (_, i) => (
          <label key={i}>
            {qty > 1 ? `Nome do pet ${i + 1}` : 'Nome do pet'} <span className="muted small">(gravado no verso, opcional)</span>
            <input value={names[i]} maxLength={20} placeholder={['Ex.: Luna', 'Ex.: Thor', 'Ex.: Mel', 'Ex.: Bob'][i % 4]}
              onChange={(e) => { const v = e.target.value; setNames((a) => a.map((x, j) => (j === i ? v : x))); }} />
          </label>
        ))}
      </div>

      <h3 style={{ margin: '12px 0 0' }}>Seus dados</h3>
      <label>Nome completo<input required value={f.name} onChange={set('name')} autoComplete="name" maxLength={80} /></label>
      <div style={two}>
        <label>E-mail<input required type="email" value={f.email} onChange={set('email')} autoComplete="email" maxLength={120} /></label>
        <label>WhatsApp com DDD<input required inputMode="tel" value={f.whatsapp} onChange={set('whatsapp')} autoComplete="tel" placeholder="(31) 99999-9999" maxLength={20} /></label>
      </div>

      <h3 style={{ margin: '12px 0 0' }}>Entrega <span className="muted small">· frete grátis</span></h3>
      <div style={cepRow}>
        <label>CEP<input required inputMode="numeric" value={f.cep} onChange={set('cep')} onBlur={(e) => lookupCep(e.target.value)} autoComplete="postal-code" placeholder="30000-000" maxLength={9} /></label>
        <label>Rua<input required value={f.street} onChange={set('street')} autoComplete="address-line1" maxLength={120} /></label>
      </div>
      <div style={numRow}>
        <label>Número<input required value={f.number} onChange={set('number')} maxLength={20} /></label>
        <label>Complemento<input value={f.complement} onChange={set('complement')} autoComplete="address-line2" maxLength={60} placeholder="Apto, bloco…" /></label>
      </div>
      <label>Bairro<input required value={f.district} onChange={set('district')} maxLength={60} /></label>
      <div style={cityRow}>
        <label>Cidade<input required value={f.city} onChange={set('city')} autoComplete="address-level2" maxLength={60} /></label>
        <label>UF<input required value={f.uf} onChange={(e) => setF((s) => ({ ...s, uf: e.target.value.toUpperCase() }))} autoComplete="address-level1" maxLength={2} /></label>
      </div>

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 8 }}>
        <span>
          <strong>{kitName(qty)}</strong> · {qty} {qty > 1 ? 'tags' : 'tag'}
          <br />
          <span className="muted small">
            Frete grátis · 3 meses de Plus{kitSavings(qty) > 0 ? ` · você economiza ${brl(kitSavings(qty))}` : ''}
          </span>
        </span>
        <strong style={{ fontSize: '1.4rem', color: 'var(--indigo)', whiteSpace: 'nowrap' }}>{brl(kitCents(qty))}</strong>
      </div>

      <div className="card" style={{ display: 'grid', gap: 10, marginTop: 8, borderColor: plusOptIn ? 'var(--indigo)' : undefined }}>
        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer', fontWeight: 400 }}>
          <input type="checkbox" checked={plusOptIn} onChange={(e) => setPlusOptIn(e.target.checked)}
            style={{ width: 20, height: 20, minHeight: 0, marginTop: 2, flex: '0 0 auto' }} />
          <span>
            <strong>Continuar com o Plus depois dos 3 meses grátis</strong>
            <br />
            <span className="muted small" suppressHydrationWarning>
              {brl(plusCents(plusOffer, qty))}{plusOffer === 'anual' ? '/ano' : '/mês'} para {qty >= 4 ? '4 ou mais pets' : qty === 1 ? '1 pet' : `${qty} pets`},
              primeira cobrança por volta de {firstChargeDate().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}.
              Nada é cobrado agora, avisamos 7 dias antes e você cancela quando quiser. Inclui carteirinha de saúde e segundo tutor.
            </span>
          </span>
        </label>
        {plusOptIn ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }} role="group" aria-label="Forma de cobrança do Plus">
            {(['mensal', 'anual'] as const).map((o) => (
              <button key={o} type="button" aria-pressed={plusOffer === o} style={{ ...optStyle(plusOffer === o), minHeight: 52, padding: '8px 6px' }} onClick={() => setPlusOffer(o)}>
                <strong style={{ fontSize: '0.95rem' }}>{o === 'mensal' ? 'Mensal' : 'Anual'}</strong>
                <span className="muted small">{brl(plusCents(o, qty))}{o === 'anual' ? '/ano · 2 meses grátis' : '/mês'}</span>
              </button>
            ))}
          </div>
        ) : null}
        {plusOptIn ? (
          <p className="muted small" style={{ margin: 0 }}>Depois do pagamento, você autoriza o cartão no Mercado Pago em um passo rápido.</p>
        ) : null}
      </div>

      <button className="btn btn-mint btn-block btn-lg" data-mp-checkout-cta="checkout-pro" disabled={busy}>
        {busy ? 'Abrindo o Mercado Pago…' : 'Pagar com Mercado Pago'}
      </button>
      <p className="muted small" style={{ textAlign: 'center', margin: 0 }}>
        Pix, cartão em até 3x ou saldo Mercado Pago. Você conclui o pagamento no ambiente seguro do Mercado Pago.
      </p>
    </form>
  );
}
