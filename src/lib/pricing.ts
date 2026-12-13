// Tabela de preços mostrada no site. O valor cobrado é sempre recalculado nas funções
// "checkout" e "subscription" do Supabase: se mudar aqui, mude lá também.

export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const TAG_CENTS = 3490;
export const EXTRA_TAG_CENTS = 2290; // da 4ª tag em diante
export const MAX_TAGS = 10;

export function kitCents(n: number) {
  if (n <= 1) return TAG_CENTS;
  if (n === 2) return 5990;
  return 7990 + Math.max(0, n - 3) * EXTRA_TAG_CENTS;
}

export const kitName = (n: number) =>
  n === 1 ? 'Tag individual' : n === 2 ? 'Kit Dupla' : n === 3 ? 'Kit Família' : `Kit ${n} tags`;

export const kitSavings = (n: number) => n * TAG_CENTS - kitCents(n);

export const KITS = [1, 2, 3].map((n) => ({
  n,
  name: kitName(n),
  tags: n === 1 ? '1 tag' : `${n} tags`,
  cents: kitCents(n),
  each: n === 1 ? 'por tag' : `${brl(Math.round(kitCents(n) / n))} por tag`,
  save: kitSavings(n) > 0 ? `Você economiza ${brl(kitSavings(n))}` : '',
}));

// Plus por faixa de pets (1, 2, 3, 4 ou mais). Anual = 10 meses. Um Plus só para a casa toda.
export const PLUS_TIERS = [
  { pets: 1, label: '1 pet', mensal: 590, anual: 5890 },
  { pets: 2, label: '2 pets', mensal: 790, anual: 7890 },
  { pets: 3, label: '3 pets', mensal: 990, anual: 9890 },
  { pets: 4, label: '4 ou mais', mensal: 1190, anual: 11890 },
];

export const tierFor = (pets: number) => PLUS_TIERS[Math.min(Math.max(pets, 1), 4) - 1];

export type PlusOffer = 'mensal' | 'anual';
export const plusCents = (offer: PlusOffer, pets: number) => tierFor(pets)[offer];

// Primeira cobrança de um Plus pré-aprovado na compra: depois dos 3 meses grátis
// (mesma conta da função "subscription": pagamento + 3 meses + 10 dias de folga para o envio).
export function firstChargeDate(from = new Date()) {
  const d = new Date(from);
  d.setMonth(d.getMonth() + 3);
  d.setDate(d.getDate() + 10);
  return d;
}

export const PLUS_BENEFITS = [
  'Localização de quem achou, enviada com um toque',
  'Aviso na hora quando alguém escaneia a tag',
  'Carteirinha de saúde com lembrete de vacinas e vermífugo',
  'Segundo tutor recebendo os avisos e no botão de WhatsApp',
  'Histórico completo de leituras',
];
