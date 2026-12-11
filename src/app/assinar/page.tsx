import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import SubscribePanel from './SubscribePanel';

export const metadata = { title: 'Plano Plus — Pet de Volta' };
export const dynamic = 'force-dynamic';

export default async function AssinarPage({ searchParams }: { searchParams: Promise<{ retorno?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/entrar?next=/assinar');

  const { data: sub } = await supabase
    .from('subscriptions')
    .select('plan, status, trial_ends_at, current_period_end, next_payment_at, mp_status, pending_plan')
    .eq('user_id', user.id)
    .maybeSingle();

  return (
    <section className="section" data-mp-subscriptions-page="without-plan-pending">
      <div className="container narrow">
        <span className="eyebrow">Plano Plus</span>
        <h1>Mais avisos, mais rápido.</h1>
        <p className="muted">
          Aviso na hora quando a tag é escaneada, Modo pet perdido e uma tag de reposição por ano. A tag continua
          funcionando para sempre, mesmo sem o Plus.
        </p>
        <SubscribePanel initial={sub ?? null} email={user.email ?? ''} returned={sp.retorno === '1'} />
      </div>
    </section>
  );
}
