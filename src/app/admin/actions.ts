'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from './lib';

// Fluxo do pedido: pago → em_producao (gravando) → enviado (com rastreio, dispara e-mail) → entregue.
const NEXT: Record<string, string> = { pago: 'em_producao', em_producao: 'enviado', enviado: 'entregue' };

export async function advanceOrder(formData: FormData) {
  const { supabase, isAdmin } = await requireAdmin();
  if (!isAdmin) return;
  const id = String(formData.get('id') ?? '');
  const from = String(formData.get('from') ?? '');
  const to = NEXT[from];
  if (!/^[0-9a-f-]{36}$/i.test(id) || !to) return;
  const tracking = String(formData.get('tracking') ?? '').trim().toUpperCase().slice(0, 40);
  // Atualiza só se o pedido ainda estiver no status esperado (evita clique duplo pular etapas).
  await supabase.from('orders')
    .update({ status: to, ...(to === 'enviado' && tracking ? { tracking_code: tracking } : {}) })
    .eq('id', id).eq('status', from);
  revalidatePath('/admin', 'layout');
}

export async function createBatch(formData: FormData) {
  const { supabase, isAdmin } = await requireAdmin();
  if (!isAdmin) return;
  const name = String(formData.get('name') ?? '').trim().slice(0, 60) || `Lote ${new Date().toLocaleDateString('pt-BR')}`;
  const quantity = Math.max(1, Math.min(200, Number(formData.get('quantity') ?? 20) || 20));
  const { error } = await supabase.rpc('create_tag_batch', { _name: name, _quantity: quantity, _partner_id: null });
  revalidatePath('/admin', 'layout');
  redirect(error ? '/admin/lotes?erro=1' : '/admin/lotes?criado=1');
}
