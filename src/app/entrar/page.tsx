import LoginForm from './LoginForm';

export const metadata = { title: 'Entrar — Pet de Volta' };

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erro?: string }>;
}) {
  const sp = await searchParams;
  const next = sp.next && sp.next.startsWith('/') && !sp.next.startsWith('//') ? sp.next : '/painel';
  return (
    <section className="section">
      <div className="container narrow">
        <h1>Entrar</h1>
        <p className="muted">Bem-vindo de volta. Entre para cuidar dos seus pets.</p>
        {sp.erro ? <div className="alert alert-error">O link expirou ou é inválido. Peça um novo código.</div> : null}
        <LoginForm next={next} />
      </div>
    </section>
  );
}
