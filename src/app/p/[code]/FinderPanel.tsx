'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type Props = { code: string; petName: string; hasWhatsapp: boolean; tutorName?: string | null; coName?: string | null; scanId: string | null; locationEnabled: boolean };

export default function FinderPanel({ code, petName, hasWhatsapp, tutorName, coName, scanId, locationEnabled }: Props) {
  const supabase = createClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locStatus, setLocStatus] = useState<'idle' | 'asking' | 'ok' | 'denied'>('idle');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function askLocation() {
    if (!navigator.geolocation) {
      setLocStatus('denied');
      return;
    }
    setLocStatus('asking');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocStatus('ok');
      },
      () => setLocStatus('denied'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function openWhatsapp(second = false) {
    setError(null);
    const { data, error } = await supabase.rpc(second ? 'get_co_contact_whatsapp' : 'get_contact_whatsapp', { _code: code });
    const digits = typeof data === 'string' ? data : '';
    if (error || !digits) {
      setError('Não foi possível abrir o WhatsApp do tutor. Deixe seu contato abaixo.');
      setOpen(true);
      return;
    }
    const number = digits.startsWith('55') ? digits : `55${digits}`;
    const mapLink = coords ? `\nEstou aqui: https://www.google.com/maps?q=${coords.lat},${coords.lng}` : '';
    const text = `Olá! Encontrei ${petName} pela tag Pet de Volta (${code}).${mapLink}`;
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(text)}`, '_blank');
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc('send_finder_message', {
      _code: code,
      _finder_name: name,
      _finder_phone: phone,
      _message: message || null,
      _lat: coords?.lat ?? null,
      _lng: coords?.lng ?? null,
      _scan_id: scanId,
    });
    setBusy(false);
    if (error) {
      setError(error.message || 'Não foi possível enviar. Tente de novo.');
      return;
    }
    setSent(true);
  }

  return (
    <div className="card mt" style={{ textAlign: 'left' }}>
      <h3>Encontrou {petName}?</h3>
      <p className="muted small">
        {locationEnabled ? 'Compartilhe sua localização para o tutor saber onde buscar.' : 'Chame o tutor e conte onde você está.'}
      </p>

      <div className="form">
        {!locationEnabled ? null : locStatus !== 'ok' ? (
          <button type="button" className="btn btn-outline btn-block" onClick={askLocation} disabled={locStatus === 'asking'}>
            {locStatus === 'asking' ? 'Pegando localização…' : 'Compartilhar minha localização'}
          </button>
        ) : (
          <div className="alert alert-ok">Localização pronta para enviar.</div>
        )}
        {locationEnabled && locStatus === 'denied' ? (
          <p className="muted small">Sem localização. Escreva na mensagem onde você está.</p>
        ) : null}

        {hasWhatsapp ? (
          <button type="button" className="btn btn-mint btn-block" onClick={() => openWhatsapp()}>
            {coName && tutorName ? `Chamar ${tutorName} no WhatsApp` : 'Chamar o tutor no WhatsApp'}
          </button>
        ) : null}

        {coName ? (
          <button type="button" className="btn btn-outline btn-block" onClick={() => openWhatsapp(true)}>
            Chamar {coName} no WhatsApp
          </button>
        ) : null}

        {!open && !sent ? (
          <button type="button" className="btn btn-primary btn-block" onClick={() => setOpen(true)}>
            Deixar meu contato para o tutor
          </button>
        ) : null}
      </div>

      {error ? <div className="alert alert-error mt">{error}</div> : null}

      {open && !sent ? (
        <form className="form mt" onSubmit={sendMessage}>
          <label>
            Seu nome
            <input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Seu telefone com DDD
            <input required inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(31) 99999-9999" />
          </label>
          <label>
            Mensagem (opcional)
            <textarea rows={3} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Onde você está, como ele está…" />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Enviando…' : 'Avisar o tutor'}</button>
        </form>
      ) : null}

      {sent ? <div className="alert alert-ok mt">Pronto! O tutor recebeu seu contato. Muito obrigado.</div> : null}
    </div>
  );
}
