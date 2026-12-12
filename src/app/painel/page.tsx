import Link from 'next/link';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { SPECIES_LABEL } from '@/lib/tag';

export const metadata = { title: 'Minha conta — Pet de Volta' };
export const dynamic = 'force-dynamic';

async function saveProfile(formData: FormData) {
  'use server';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/entrar?next=/painel');
  const fullName = String(formData.get('full_name') ?? '').trim().slice(0, 80);
  const whatsapp = String(formData.get('whatsapp') ?? '').replace(/\D/g, '').slice(0, 13);
  await supabase.from('profiles').update({ full_name: fullName || null, whatsapp: whatsapp || null }).eq('id', user.id);
  revalidatePath('/painel');
}

async function toggleLost(formData: FormData) {
  'use server';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/entrar?next=/painel');
  const petId = String(formData.get('pet_id') ?? '');
  const lost = formData.get('lost') === 'true';
  await supabase
    .from('pets')
    .update({ lost_mode: lost, lost_since: lost ? new Date().toISOString() : null })
    .eq('id', petId)
    .eq('owner_id', user.id);
  revalidatePath('/painel');
}

async function saveCoTutor(formData: FormData) {
  'use server';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/entrar?next=/painel');
  const fullName = String(formData.get('co_name') ?? '').trim().slice(0, 80);
  const email = String(formData.get('co_email') ?? '').trim().toLowerCase().slice(0, 120);
  const whatsapp = String(formData.get('co_whatsapp') ?? '').replace(/\D/g, '');
  if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) redirect('/painel?cotutor=erro#segundo-tutor');
  if (whatsapp && !/^\d{10,13}$/.test(whatsapp)) redirect('/painel?cotutor=erro#segundo-tutor');
  // O RLS só aceita gravar com o Plus ativo.
  const { error } = await supabase.from('co_tutors').upsert(
    { owner_id: user.id, full_name: fullName, email, whatsapp: whatsapp || null, updated_at: new Date().toISOString() },
    { onConflict: 'owner_id' },
  );
  revalidatePath('/painel');
  redirect(`/painel?cotutor=${error ? 'erro' : 'ok'}#segundo-tutor`);
}

async function removeCoTutor() {
  'use server';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/entrar?next=/painel');
  await supabase.from('co_tutors').delete().eq('owner_id', user.id);
  revalidatePath('/painel');
}

function formatPhone(digits: string) {
  if (!digits) return '';
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return digits;
}

export default async function PainelPage({ searchParams }: { searchParams: Promise<{ cotutor?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/entrar?next=/painel');

  const [{ data: profile }, { data: tags }, { data: sub }, { data: messages }, { data: scans }, { data: plusActive }, { data: coTutor }] = await Promise.all([
    supabase.from('profiles').select('full_name, whatsapp, role').eq('id', user.id).maybeSingle(),
    supabase
      .from('tags')
      .select('id, code, status, activated_at, pet:pets(id, name, species, lost_mode)')
      .eq('owner_id', user.id)
      .order('activated_at', { ascending: false }),
    supabase.from('subscriptions').select('plan, status, trial_ends_at, current_period_end, mp_status').eq('user_id', user.id).maybeSingle(),
    supabase
      .from('finder_messages')
      .select('id, finder_name, finder_phone, message, lat, lng, created_at, pet:pets(name)')
      .order('created_at', { ascending: false })
      .limit(20),
    // Só os escaneamentos das tags deste tutor (garantido pelo RLS).
    supabase
      .from('scans')
      .select('id, scanned_at, approx_location, lat, lng, tag:tags!inner(code, owner_id), pet:pets(name)')
      .eq('tag.owner_id', user.id)
      .order('scanned_at', { ascending: false })
      .limit(15),
    supabase.rpc('my_plus_active'),
    supabase.from('co_tutors').select('full_name, email, whatsapp').eq('owner_id', user.id).maybeSingle(),
  ]);
  const plus = plusActive === true;
  // No Básico, o histórico mostra só as 3 leituras mais recentes.
  const shownScans = plus ? scans : (scans ?? []).slice(0, 3);

  const fmtDate = (d: string) => new Date(d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const now = Date.now();
  const inTrial = !!sub?.trial_ends_at && new Date(sub.trial_ends_at).getTime() > now;
  const paidUntil = sub?.current_period_end && new Date(sub.current_period_end).getTime() > now ? sub.current_period_end : null;
  const subscribed = sub?.mp_status === 'authorized';
  const planText = subscribed
    ? `Plano Plus ${sub!.plan === 'anual' ? 'anual' : 'mensal'} ativo.`
    : inTrial
      ? `Plano Plus grátis até ${fmtDate(sub!.trial_ends_at!)}.`
      : paidUntil
        ? `Plano Plus até ${fmtDate(paidUntil)}.`
        : 'Plano Básico: sua tag continua funcionando, sem os avisos do Plus.';

  return (
    <section className="section">
      <div className="container">
        <div className="row space-between">
          <h1>Olá{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}!</h1>
          <div className="row">
            {profile?.role === 'admin' ? <Link href="/admin" className="btn btn-outline">Admin</Link> : null}
            <form action="/auth/sair" method="post">
              <button className="btn btn-outline">Sair</button>
            </form>
          </div>
        </div>

        {sub ? (
          <div className={subscribed || inTrial || paidUntil ? 'alert alert-ok' : 'alert alert-lost'}>
            <div className="row space-between">
              <span>{planText}</span>
              <Link href="/assinar" className="btn btn-outline">
                {subscribed ? 'Gerenciar assinatura' : inTrial ? 'Garantir o Plus depois do grátis' : 'Assinar o Plus'}
              </Link>
            </div>
          </div>
        ) : null}

        {!profile?.whatsapp ? (
          <div className="alert alert-error">
            Cadastre seu WhatsApp abaixo. Sem ele, quem encontrar seu pet não consegue te chamar.
          </div>
        ) : null}

        <div className="grid grid-2 mt">
          <div className="card">
            <h3>Meus pets</h3>
            {tags && tags.length > 0 ? (
              <div className="grid">
                {tags.map((t: any) => (
                  <div key={t.id} className="card">
                    <div className="row space-between">
                      <strong>{t.pet?.name ?? 'Tag sem pet'}</strong>
                      {t.pet?.lost_mode ? <span className="badge badge-lost">Perdido</span> : <span className="badge badge-ok">Em casa</span>}
                    </div>
                    <p className="muted small">
                      {t.pet ? `${SPECIES_LABEL[t.pet.species] ?? ''} · ` : ''}Tag {t.code}
                    </p>
                    <div className="row">
                      <Link className="btn btn-outline" href={`/p/${t.code}`}>Ver página</Link>
                      {t.pet ? <Link className="btn btn-outline" href={`/painel/pet/${t.pet.id}/saude`}>Carteirinha de saúde</Link> : null}
                      {t.pet ? (
                        <form action={toggleLost}>
                          <input type="hidden" name="pet_id" value={t.pet.id} />
                          <input type="hidden" name="lost" value={t.pet.lost_mode ? 'false' : 'true'} />
                          <button className={t.pet.lost_mode ? 'btn btn-mint' : 'btn btn-danger'}>
                            {t.pet.lost_mode ? 'Ele voltou para casa' : 'Meu pet fugiu'}
                          </button>
                        </form>
                      ) : (
                        <Link className="btn btn-primary" href={`/ativar?codigo=${t.code}`}>Cadastrar pet</Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">Você ainda não tem tags ativadas.</p>
            )}
            <Link href="/ativar" className="btn btn-primary mt">Ativar uma tag</Link>
          </div>

          <div className="card">
            <h3>Meus dados</h3>
            <form className="form" action={saveProfile}>
              <label>
                Nome
                <input name="full_name" defaultValue={profile?.full_name ?? ''} maxLength={80} />
              </label>
              <label>
                WhatsApp com DDD
                <input name="whatsapp" inputMode="tel" defaultValue={formatPhone(profile?.whatsapp ?? '')} placeholder="(31) 99999-9999" />
              </label>
              <button className="btn btn-primary">Salvar</button>
            </form>
          </div>
        </div>

        <div className="card mt">
          <div className="row space-between">
            <h3 style={{ margin: 0 }}>Escaneamentos recentes</h3>
            {!(subscribed || inTrial || paidUntil) ? <Link href="/assinar" className="small">Receber aviso na hora com o Plus</Link> : null}
          </div>
          <p className="muted small">Cada vez que alguém lê o QR da tag com o celular.</p>
          {shownScans && shownScans.length > 0 ? (
            <table>
              <thead>
                <tr><th>Quando</th><th>Pet</th><th>Tag</th><th>Local</th></tr>
              </thead>
              <tbody>
                {shownScans.map((sc: any) => (
                  <tr key={sc.id}>
                    <td>{new Date(sc.scanned_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                    <td>{sc.pet?.name ?? '—'}</td>
                    <td>{sc.tag?.code ?? '—'}</td>
                    <td>
                      {sc.lat && sc.lng ? (
                        <a href={`https://www.google.com/maps?q=${sc.lat},${sc.lng}`} target="_blank" rel="noreferrer">Ver no mapa</a>
                      ) : sc.approx_location ?? <span className="muted">não informado</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">Nenhum escaneamento ainda.</p>
          )}
          {!plus && (scans?.length ?? 0) > 3 ? (
            <p className="muted small" style={{ marginBottom: 0 }}>No plano Básico aparecem as 3 leituras mais recentes. <Link href="/assinar">Com o Plus</Link> você vê o histórico completo.</p>
          ) : null}
        </div>

        <div className="card mt" id="segundo-tutor">
          <div className="row space-between">
            <h3 style={{ margin: 0 }}>Segundo tutor</h3>
            {!plus ? <span className="badge">Plus</span> : null}
          </div>
          <p className="muted small">
            Alguém da casa que também recebe os avisos por e-mail e aparece como segundo botão de WhatsApp na página do pet. O número nunca
            aparece escrito.
          </p>
          {sp.cotutor === 'ok' ? <div className="alert alert-ok">Segundo tutor salvo.</div> : null}
          {sp.cotutor === 'erro' ? <div className="alert alert-error">Confira o nome, o e-mail e o WhatsApp (com DDD).</div> : null}
          {plus ? (
            <>
              <form className="form" action={saveCoTutor}>
                <div className="grid grid-2">
                  <label>Nome<input name="co_name" required minLength={2} maxLength={80} defaultValue={coTutor?.full_name ?? ''} /></label>
                  <label>E-mail<input name="co_email" type="email" required maxLength={120} defaultValue={coTutor?.email ?? ''} /></label>
                </div>
                <label>WhatsApp com DDD <span className="muted small">(opcional)</span>
                  <input name="co_whatsapp" inputMode="tel" placeholder="(31) 99999-9999" defaultValue={formatPhone(coTutor?.whatsapp ?? '')} />
                </label>
                <button className="btn btn-primary">{coTutor ? 'Atualizar' : 'Adicionar segundo tutor'}</button>
              </form>
              {coTutor ? (
                <form action={removeCoTutor} className="mt">
                  <button className="btn btn-outline btn-sm">Remover segundo tutor</button>
                </form>
              ) : null}
            </>
          ) : (
            <Link href="/assinar" className="btn btn-outline">Ativar com o Plus</Link>
          )}
        </div>

        <div className="card mt">
          <h3>Avisos de quem encontrou seu pet</h3>
          {messages && messages.length > 0 ? (
            <table>
              <thead>
                <tr><th>Quando</th><th>Pet</th><th>Quem achou</th><th>Mensagem</th><th>Local</th></tr>
              </thead>
              <tbody>
                {messages.map((m: any) => (
                  <tr key={m.id}>
                    <td>{new Date(m.created_at).toLocaleString('pt-BR')}</td>
                    <td>{m.pet?.name ?? '—'}</td>
                    <td>
                      {m.finder_name}
                      <br />
                      <a href={`https://wa.me/55${m.finder_phone.replace(/^55/, '')}`} target="_blank" rel="noreferrer">
                        {m.finder_phone}
                      </a>
                    </td>
                    <td>{m.message ?? '—'}</td>
                    <td>
                      {m.lat && m.lng ? (
                        <a href={`https://www.google.com/maps?q=${m.lat},${m.lng}`} target="_blank" rel="noreferrer">Ver no mapa</a>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">Nenhum aviso ainda. Tomara que continue assim.</p>
          )}
        </div>
      </div>
    </section>
  );
}
