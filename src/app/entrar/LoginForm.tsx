'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setLoading(false);
    if (error) {
      setError('Não foi possível enviar o código. Confira o e-mail e tente de novo em alguns minutos.');
      return;
    }
    setStep('code');
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: 'email',
    });
    setLoading(false);
    if (error) {
      setError('Código inválido ou expirado. Confira o e-mail ou peça um novo código.');
      return;
    }
    router.replace(next);
    router.refresh();
  }

  if (step === 'email') {
    return (
      <form className="form" onSubmit={sendCode}>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <label>
          Seu e-mail
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" />
        </label>
        <button className="btn btn-primary btn-block" disabled={loading}>
          {loading ? 'Enviando…' : 'Receber código'}
        </button>
      </form>
    );
  }

  return (
    <form className="form" onSubmit={verifyCode}>
      {error ? <div className="alert alert-error">{error}</div> : null}
      <div className="alert alert-ok">
        Enviamos para <strong>{email}</strong>. Digite o código do e-mail ou toque no link que chegou.
      </div>
      <label>
        Código
        <input
          className="code-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          minLength={6}
          maxLength={10}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        />
      </label>
      <button className="btn btn-primary btn-block" disabled={loading}>
        {loading ? 'Conferindo…' : 'Entrar'}
      </button>
      <button type="button" className="btn btn-outline btn-block" onClick={() => setStep('email')}>
        Usar outro e-mail
      </button>
    </form>
  );
}
