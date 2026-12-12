// Checkout Pro: cria o pedido (kit de 1 a 10 tags, frete grátis) e a preferência no Mercado Pago.
// O preço é calculado aqui no servidor; do navegador vêm só a quantidade, os nomes e a entrega.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SITE = 'https://petdevolta.app';
// Tag R$ 34,90 · Dupla R$ 59,90 · Família (3) R$ 79,90 · da 4ª em diante R$ 22,90 cada.
export function kitCents(n: number) {
  if (n === 1) return 3490;
  if (n === 2) return 5990;
  return 7990 + Math.max(0, n - 3) * 2290;
}
const kitName = (n: number) => (n === 1 ? 'Tag Pet de Volta' : n === 2 ? 'Kit Dupla Pet de Volta' : n === 3 ? 'Kit Família Pet de Volta' : `Kit ${n} tags Pet de Volta`);
const ALLOWED_ORIGINS = new Set([SITE, 'https://www.petdevolta.app', 'https://pet-de-volta.vercel.app', 'http://localhost:3000']);
const UFS = new Set('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' '));

function cors(origin: string | null) {
  return {
    'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.has(origin) ? origin : SITE,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
    Vary: 'Origin',
  };
}

const clean = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const headers = cors(origin);
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405, headers });

  const fail = (error: string, status = 400) => Response.json({ error }, { status, headers });

  const token = Deno.env.get('MP_ACCESS_TOKEN');
  if (!token) return fail('Pagamento indisponível no momento. Tente novamente mais tarde.', 503);

  let b: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 6000) return fail('Dados inválidos.');
    b = JSON.parse(raw);
  } catch {
    return fail('Dados inválidos.');
  }

  const name = clean(b.name, 80);
  const email = clean(b.email, 120).toLowerCase();
  const whatsapp = String(b.whatsapp ?? '').replace(/\D/g, '').slice(0, 13);
  const quantity = Number(b.quantity ?? 1);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) return fail('Escolha de 1 a 10 tags.');
  const rawNames = Array.isArray(b.petNames) ? b.petNames : [b.petName];
  const petNames = Array.from({ length: quantity }, (_, i) => clean(rawNames[i], 20));
  const amountCents = kitCents(quantity);
  // Plus pré-aprovado na compra: só quando a pessoa marca a opção (vem desmarcada).
  const plusOptIn = b.plusOptIn === true;
  const plusOffer = b.plusOffer === 'anual' ? 'anual' : 'mensal';
  const cep = String(b.cep ?? '').replace(/\D/g, '');
  const street = clean(b.street, 120);
  const number = clean(b.number, 20);
  const complement = clean(b.complement, 60);
  const district = clean(b.district, 60);
  const city = clean(b.city, 60);
  const uf = clean(b.uf, 2).toUpperCase();

  if (name.split(' ').length < 2) return fail('Informe nome e sobrenome.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail('Informe um e-mail válido.');
  if (whatsapp.length < 10) return fail('Informe seu WhatsApp com DDD.');
  if (cep.length !== 8) return fail('Informe um CEP válido.');
  if (!street || !number || !district || !city) return fail('Preencha o endereço completo.');
  if (!UFS.has(uf)) return fail('Informe o estado (UF).');

  // Se o comprador estiver logado, liga o pedido à conta dele.
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  let buyerUserId: string | null = null;
  const auth = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (auth && auth.split('.').length === 3) {
    const { data } = await db.auth.getUser(auth);
    buyerUserId = data.user?.id ?? null;
  }

  const { data: order, error } = await db
    .from('orders')
    .insert({
      buyer_user_id: buyerUserId,
      buyer_name: name,
      buyer_email: email,
      buyer_whatsapp: whatsapp,
      engraving_name: quantity === 1 ? petNames[0] || null : null,
      pet_names: petNames.some(Boolean) ? petNames : null,
      quantity,
      amount_cents: amountCents,
      plus_opt_in: plusOptIn,
      plus_offer: plusOptIn ? plusOffer : null,
      plus_pets: plusOptIn ? Math.min(quantity, 4) : null,
      status: 'pendente',
      payment_provider: 'mercadopago',
      shipping: { cep, street, number, complement, district, city, uf, metodo: 'frete_gratis' },
    })
    .select('id')
    .single();
  if (error || !order) return fail('Não foi possível criar o pedido. Tente de novo.', 500);

  const back = (s: string) => `${SITE}/comprar/obrigado?pedido=${order.id}&retorno=${s}`;
  const [first, ...rest] = name.split(' ');

  const pref = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': `pref-${order.id}` },
    body: JSON.stringify({
      items: [{
        id: `kit-${quantity}`,
        title: `${kitName(quantity)}${quantity > 3 ? '' : quantity > 1 ? ` (${quantity} tags)` : ''} + 3 meses do Plus`,
        description: 'Tags de metal gravadas a laser com QR Code. Frete grátis.',
        category_id: 'others',
        quantity: 1,
        unit_price: amountCents / 100,
        currency_id: 'BRL',
      }],
      payer: { name: first, surname: rest.join(' '), email },
      back_urls: { success: back('aprovado'), pending: back('pendente'), failure: back('recusado') },
      auto_return: 'approved',
      notification_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/mp-webhook`,
      external_reference: order.id,
      statement_descriptor: 'PETDEVOLTA',
      payment_methods: { installments: 3 },
    }),
  });

  const pj = await pref.json().catch(() => null);
  if (!pref.ok || !pj?.init_point) {
    console.error('preference error', pref.status, JSON.stringify(pj)?.slice(0, 500));
    await db.from('orders').update({ status: 'cancelado', mp_status: `erro_preferencia_${pref.status}` }).eq('id', order.id);
    return fail('Não foi possível abrir o pagamento. Tente de novo em instantes.', 502);
  }

  await db.from('orders').update({ mp_preference_id: pj.id }).eq('id', order.id);
  // Sempre init_point (o sandbox não existe mais; teste é feito com usuários de teste).
  return Response.json({ init_point: pj.init_point, order_id: order.id }, { headers });
});
