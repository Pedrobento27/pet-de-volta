'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

const two: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 };
const cepRow: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 };
const numRow: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 };
const cityRow: React.CSSProperties = { display: 'grid', gridTemplateColumns: '3fr 1fr', gap: 12 };

export default function BuyForm() {
  const [f, setF] = useState({
    name: '', email: '', whatsapp: '', petName: '',
    cep: '', street: '', number: '', complement: '', district: '', city: '', uf: '',
  });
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
        body: JSON.stringify(f),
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

      <h3 style={{ margin: '4px 0 0' }}>Seus dados</h3>
      <label>Nome completo<input required value={f.name} onChange={set('name')} autoComplete="name" maxLength={80} /></label>
      <div style={two}>
        <label>E-mail<input required type="email" value={f.email} onChange={set('email')} autoComplete="email" maxLength={120} /></label>
        <label>WhatsApp com DDD<input required inputMode="tel" value={f.whatsapp} onChange={set('whatsapp')} autoComplete="tel" placeholder="(31) 99999-9999" maxLength={20} /></label>
      </div>
      <label>Nome do pet <span className="muted small">(opcional)</span><input value={f.petName} onChange={set('petName')} maxLength={20} placeholder="Ex.: Luna" /></label>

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

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
        <span>Total <span className="muted small">(frete grátis)</span></span>
        <strong style={{ fontSize: '1.4rem', color: 'var(--indigo)' }}>R$ 49,90</strong>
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
