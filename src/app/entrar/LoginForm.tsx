'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

type Mode = 'senha' | 'codigo';

export default function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [mode, setMode] = useState<Mode>('senha');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanEmail = () => email.trim().toLowerCase();

  function done() {
    router.replace(next);
    router.refresh();
  }

  async function loginWithPassword(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail(), password });
    setLoading(false);
    if (error) {
      setError('E-mail ou senha incorretos. Se ainda não tem senha, entre com código por e-mail.');
      return;
    }
    done();
  }

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail(),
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
    setCodeSent(true);
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.verifyOtp({ email: cleanEmail(), token: code.trim(), type: 'email' });
    setLoading(false);
    if (error) {
      setError('Código inválido ou expirado. Peça um novo código.');
      return;
    }
    done();
  }

  return (
    <div className="auth-card">
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={mode === 'senha'} className={mode === 'senha' ? 'active' : ''} onClick={() => { setMode('senha'); setError(null); }}>
          Com senha
        </button>
        <button role="tab" aria-selected={mode === 'codigo'} className={mode === 'codigo' ? 'active' : ''} onClick={() => { setMode('codigo'); setError(null); }}>
          Código por e-mail
        </button>
        <span className="tabs-indicator" style={{ transform: mode === 'senha' ? 'translateX(0)' : 'translateX(100%)' }} />
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      {mode === 'senha' ? (
        <form key="senha" className="form page-enter" onSubmit={loginWithPassword}>
          <label>
            E-mail
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" />
          </label>
          <label>
            Senha
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button className="btn btn-primary btn-block btn-lg" disabled={loading}>{loading ? 'Entrando…' : 'Entrar'}</button>
          <button type="button" className="link-btn" onClick={() => { setMode('codigo'); setError(null); }}>
            Esqueci a senha ou não tenho senha
          </button>
        </form>
      ) : !codeSent ? (
        <form key="codigo" className="form page-enter" onSubmit={sendCode}>
          <label>
            E-mail
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" />
          </label>
          <button className="btn btn-primary btn-block btn-lg" disabled={loading}>{loading ? 'Enviando…' : 'Receber código'}</button>
          <p className="muted small center">Sem senha: enviamos um link de acesso para o seu e-mail.</p>
        </form>
      ) : (
        <form key="verificar" className="form page-enter" onSubmit={verifyCode}>
          <div className="alert alert-ok">
            Enviamos para <strong>{email}</strong>. Toque no link do e-mail ou digite o código, se ele vier.
          </div>
          <label>
            Código
            <input className="code-input" inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={10} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </label>
          <button className="btn btn-primary btn-block btn-lg" disabled={loading}>{loading ? 'Conferindo…' : 'Entrar'}</button>
          <button type="button" className="link-btn" onClick={() => setCodeSent(false)}>Usar outro e-mail</button>
        </form>
      )}
    </div>
  );
}
