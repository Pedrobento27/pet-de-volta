import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/entrar?next=/admin');
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  return { supabase, user, isAdmin: profile?.role === 'admin' };
}

const TZ = 'America/Sao_Paulo';

export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const dateTime = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

export const dateOnly = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString('pt-BR', { timeZone: TZ }) : '—';

export function ago(d: string | null | undefined) {
  if (!d) return '—';
  const min = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const days = Math.round(h / 24);
  return `há ${days} dia${days > 1 ? 's' : ''}`;
}

export const ORDER_STATUS: Record<string, { label: string; tone: 'warn' | 'ok' | 'muted' | 'danger' | 'base' }> = {
  pendente: { label: 'Aguardando pagamento', tone: 'muted' },
  pago: { label: 'Pago · gravar', tone: 'warn' },
  em_producao: { label: 'Gravando', tone: 'base' },
  enviado: { label: 'A caminho', tone: 'base' },
  entregue: { label: 'Entregue', tone: 'ok' },
  cancelado: { label: 'Cancelado', tone: 'danger' },
};

export const whatsLink = (digits: string | null | undefined) =>
  digits ? `https://wa.me/55${String(digits).replace(/\D/g, '').replace(/^55/, '')}` : null;
