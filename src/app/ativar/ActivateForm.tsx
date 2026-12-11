'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

type Step = 'loading' | 'code' | 'pet' | 'done';

export default function ActivateForm({ initialCode }: { initialCode: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [step, setStep] = useState<Step>('loading');
  const [userId, setUserId] = useState<string | null>(null);
  const [needsWhatsapp, setNeedsWhatsapp] = useState(false);
  const [code, setCode] = useState(initialCode);
  const [tagId, setTagId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState('');
  const [species, setSpecies] = useState('cao');
  const [breed, setBreed] = useState('');
  const [color, setColor] = useState('');
  const [notes, setNotes] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        const next = `/ativar${initialCode ? `?codigo=${initialCode}` : ''}`;
        router.replace(`/entrar?next=${encodeURIComponent(next)}`);
        return;
      }
      setUserId(data.user.id);
      const { data: profile } = await supabase.from('profiles').select('whatsapp').eq('id', data.user.id).maybeSingle();
      setNeedsWhatsapp(!profile?.whatsapp);
      setStep('code');
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function activate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.rpc('activate_tag', { _code: code.trim().toUpperCase() });
    setBusy(false);
    if (error) {
      setError(error.message || 'Não foi possível ativar esta tag.');
      return;
    }
    setTagId(data as string);
    setStep('pet');
  }

  async function savePet(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !tagId) return;
    setBusy(true);
    setError(null);
    try {
      let photoUrl: string | null = null;
      if (photo) {
        const ext = (photo.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
        const path = `${userId}/${Date.now()}.${ext}`;
        const up = await supabase.storage.from('pet-photos').upload(path, photo, { upsert: false, contentType: photo.type });
        if (up.error) throw new Error('Não foi possível enviar a foto. Use JPG ou PNG de até 5 MB.');
        photoUrl = supabase.storage.from('pet-photos').getPublicUrl(path).data.publicUrl;
      }

      if (needsWhatsapp) {
        const digits = whatsapp.replace(/\D/g, '');
        if (digits.length < 10) throw new Error('Informe seu WhatsApp com DDD.');
        const { error: pErr } = await supabase.from('profiles').update({ whatsapp: digits }).eq('id', userId);
        if (pErr) throw new Error('Não foi possível salvar seu WhatsApp.');
      }

      const { data: pet, error: petErr } = await supabase
        .from('pets')
        .insert({
          owner_id: userId,
          name: name.trim(),
          species,
          breed: breed.trim() || null,
          color: color.trim() || null,
          health_notes: notes.trim() || null,
          photo_url: photoUrl,
        })
        .select('id')
        .single();
      if (petErr || !pet) throw new Error('Não foi possível salvar o pet.');

      const { error: linkErr } = await supabase.rpc('link_pet_to_tag', { _tag_id: tagId, _pet_id: pet.id });
      if (linkErr) throw new Error('Não foi possível vincular o pet à tag.');

      setStep('done');
    } catch (err: any) {
      setError(err.message ?? 'Algo deu errado. Tente de novo.');
    } finally {
      setBusy(false);
    }
  }

  if (step === 'loading') return <p className="muted">Carregando…</p>;

  if (step === 'code') {
    return (
      <form className="form" onSubmit={activate}>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <label>
          Código da tag (está no verso)
          <input className="code-input" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="PDV-XXXX-XX" />
        </label>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Ativando…' : 'Ativar tag'}</button>
      </form>
    );
  }

  if (step === 'pet') {
    return (
      <form className="form" onSubmit={savePet}>
        <div className="alert alert-ok">Tag ativada! Agora conte quem é o seu pet.</div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <label>
          Nome do pet
          <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Espécie
          <select value={species} onChange={(e) => setSpecies(e.target.value)}>
            <option value="cao">Cão</option>
            <option value="gato">Gato</option>
            <option value="outro">Outro</option>
          </select>
        </label>
        <label>
          Raça (opcional)
          <input maxLength={60} value={breed} onChange={(e) => setBreed(e.target.value)} />
        </label>
        <label>
          Cor e sinais (opcional)
          <input maxLength={80} value={color} onChange={(e) => setColor(e.target.value)} placeholder="Caramelo, mancha branca no peito" />
        </label>
        <label>
          Observações de saúde (opcional)
          <textarea maxLength={500} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: toma remédio para o coração, é medroso" />
        </label>
        <label>
          Foto do pet (opcional, recomendada)
          <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        {needsWhatsapp ? (
          <label>
            Seu WhatsApp com DDD
            <input required inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="(31) 99999-9999" />
          </label>
        ) : null}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Salvando…' : 'Salvar e concluir'}</button>
      </form>
    );
  }

  return (
    <div>
      <div className="alert alert-ok">Pronto! A tag {code} já protege o {name}.</div>
      <div className="row">
        <Link className="btn btn-primary" href={`/p/${code}`}>Ver a página do pet</Link>
        <Link className="btn btn-outline" href="/painel">Ir para minha conta</Link>
      </div>
    </div>
  );
}
