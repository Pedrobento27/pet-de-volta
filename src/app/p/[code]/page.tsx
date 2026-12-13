import Link from 'next/link';
import { headers } from 'next/headers';
import { createHash } from 'crypto';
import { createClient } from '@/lib/supabase/server';
import { SPECIES_LABEL } from '@/lib/tag';
import FinderPanel from './FinderPanel';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return { title: `Tag ${code.toUpperCase()} — Pet de Volta`, robots: { index: false } };
}

export default async function PetPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
  const supabase = await createClient();

  const { data } = await supabase.rpc('get_public_pet', { _code: code });
  const pet = Array.isArray(data) ? data[0] : null;

  if (!pet) {
    return (
      <section className="pet-page">
        <div className="container narrow">
          <h1>Tag não encontrada</h1>
          <p className="muted">Confira o código gravado no verso da tag.</p>
          <Link href="/" className="btn btn-primary">Conhecer o Pet de Volta</Link>
        </div>
      </section>
    );
  }

  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim();
  const ipHash = ip ? createHash('sha256').update(`pdv:${ip}`).digest('hex').slice(0, 32) : null;
  const { data: scanId } = await supabase.rpc('register_scan', {
    _code: code,
    _user_agent: h.get('user-agent') ?? null,
    _ip_hash: ipHash,
  });

  if (pet.tag_status !== 'ativada' || !pet.pet_name) {
    return (
      <section className="pet-page">
        <div className="container narrow">
          <h1>Esta tag ainda não foi ativada</h1>
          <p className="muted">Se ela é sua, ative agora em 2 minutos e ganhe 3 meses do plano Plus.</p>
          <Link href={`/ativar?codigo=${code}`} className="btn btn-primary">Ativar esta tag</Link>
        </div>
      </section>
    );
  }

  // Segundo tutor (Plus): só o primeiro nome e se tem WhatsApp. O número nunca vem para a página.
  const { data: coData } = await supabase.rpc('get_co_tutor', { _code: code });
  const co = Array.isArray(coData) ? coData[0] : coData;
  // Enviar a localização de quem achou é recurso do Plus.
  const { data: locationEnabled } = await supabase.rpc('get_location_enabled', { _code: code });

  const details = [SPECIES_LABEL[pet.species] ?? null, pet.breed, pet.color].filter(Boolean).join(' · ');

  return (
    <section className="pet-page">
      <div className="container narrow">
        {pet.lost_mode ? (
          <div className="alert alert-lost">Estou perdido! Minha família está me procurando.</div>
        ) : null}
        {pet.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pet.photo_url} alt={`Foto de ${pet.pet_name}`} className="pet-photo" />
        ) : null}
        <h1 className="mt">Oi, eu sou {pet.pet_name}!</h1>
        {details ? <p className="muted">{details}</p> : null}
        {pet.tutor_first_name ? <p>Minha família é de {pet.tutor_first_name}.</p> : null}
        {pet.health_notes ? (
          <div className="card mt" style={{ textAlign: 'left' }}>
            <strong>Cuidados importantes</strong>
            <p className="muted" style={{ marginTop: 8 }}>{pet.health_notes}</p>
          </div>
        ) : null}
        <FinderPanel code={code} petName={pet.pet_name} hasWhatsapp={!!pet.has_whatsapp} tutorName={pet.tutor_first_name ?? null}
          coName={co?.has_whatsapp ? co.first_name ?? null : null} scanId={(scanId as string) ?? null}
          locationEnabled={locationEnabled === true} />
        <p className="muted small mt">
          Obrigado por ajudar {pet.pet_name} a voltar para casa. Nunca pague recompensa antes de ver o animal.
        </p>
      </div>
    </section>
  );
}
