import Link from 'next/link';
import { requireAdmin, dateTime, ago, ORDER_STATUS, whatsLink } from '../lib';
import { advanceOrder } from '../actions';
import s from '../admin.module.css';

const TABS = [
  { key: 'pago', label: 'Para gravar' },
  { key: 'em_producao', label: 'Gravando' },
  { key: 'enviado', label: 'A caminho' },
  { key: 'entregue', label: 'Entregues' },
  { key: 'pendente', label: 'Aguardando pagamento' },
  { key: 'todos', label: 'Todos' },
] as const;

const STAGES = ['pago', 'em_producao', 'enviado', 'entregue'];
const TONE: Record<string, string> = { warn: s.pillWarn, ok: s.pillOk, muted: s.pillMuted, danger: s.pillDanger, base: '' };

const ACTION: Record<string, { label: string; cls: string }> = {
  pago: { label: 'Começar a gravar', cls: 'btn btn-primary' },
  em_producao: { label: 'Marcar enviado', cls: 'btn btn-mint' },
  enviado: { label: 'Marcar entregue', cls: 'btn btn-outline' },
};

export default async function PedidosPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();

  const { data: all } = await supabase
    .from('orders')
    .select('id, created_at, paid_at, status, buyer_name, buyer_email, buyer_whatsapp, engraving_name, pet_names, quantity, shipping, mp_status, tracking_code, amount_cents, plus_opt_in, plus_offer, preapproval_status')
    .order('created_at', { ascending: false })
    .limit(300);

  const orders = (all ?? []).filter((o: any) => !String(o.mp_status ?? '').startsWith('erro_preferencia'));
  const counts: Record<string, number> = {};
  for (const o of orders) counts[o.status] = (counts[o.status] ?? 0) + 1;

  // Abre na primeira etapa com trabalho a fazer.
  const current = TABS.some((t) => t.key === sp.status)
    ? sp.status!
    : counts.pago ? 'pago' : counts.em_producao ? 'em_producao' : counts.enviado ? 'enviado' : 'todos';
  const list = current === 'todos' ? orders : orders.filter((o: any) => o.status === current);

  return (
    <>
      <div className={s.tabs}>
        {TABS.map((t) => (
          <Link key={t.key} href={`/admin/pedidos?status=${t.key}`} className={`${s.tab} ${current === t.key ? s.tabActive : ''}`}>
            {t.label}{t.key !== 'todos' && counts[t.key] ? ` (${counts[t.key]})` : ''}
          </Link>
        ))}
      </div>

      {current === 'em_producao' ? (
        <p className="muted small">Cole o código de rastreio antes de marcar como enviado: o cliente recebe na hora o e-mail &quot;Sua tag foi enviada&quot; com o código.</p>
      ) : current === 'pendente' ? (
        <p className="muted small">Pedidos que abriram o Mercado Pago e ainda não pagaram. Eles viram &quot;Para gravar&quot; sozinhos quando o pagamento é aprovado.</p>
      ) : null}

      <div className={s.orders}>
        {list.length === 0 ? (
          <div className={s.list}><div className={s.empty}>Nenhum pedido nesta etapa.</div></div>
        ) : list.map((o: any) => {
          const sh = o.shipping ?? {};
          const st = ORDER_STATUS[o.status] ?? { label: o.status, tone: 'base' };
          const stageIdx = STAGES.indexOf(o.status);
          const act = ACTION[o.status];
          const wa = whatsLink(o.buyer_whatsapp);
          return (
            <div key={o.id} className={s.order}>
              <div>
                <div className="row" style={{ gap: 8 }}>
                  <strong>#{String(o.id).slice(0, 8).toUpperCase()}</strong>
                  <span className={`${s.pill} ${TONE[st.tone]}`}>{st.label}</span>
                </div>
                <div className={s.orderMeta}>
                  {o.paid_at ? `Pago ${ago(o.paid_at)}` : `Criado ${dateTime(o.created_at)}`}
                  {` · ${o.quantity ?? 1} ${(o.quantity ?? 1) > 1 ? 'tags' : 'tag'}`}
                  {(() => {
                    const n = (Array.isArray(o.pet_names) ? o.pet_names.filter(Boolean) : o.engraving_name ? [o.engraving_name] : []) as string[];
                    return n.length ? ` · Gravar: ${n.join(', ')}` : '';
                  })()}
                  {o.plus_opt_in ? ` · Plus ${o.plus_offer ?? 'mensal'}: ${o.preapproval_status === 'authorized' ? 'autorizado' : 'aguardando autorização'}` : ''}
                </div>
                {stageIdx >= 0 ? (
                  <div className={s.steps} aria-label={`Etapa ${stageIdx + 1} de 4`}>
                    {STAGES.map((x, i) => <span key={x} className={`${s.step} ${i <= stageIdx ? s.stepOn : ''}`} />)}
                  </div>
                ) : null}
              </div>
              <div>
                <strong>{o.buyer_name}</strong>
                <div className={s.orderMeta}>
                  {sh.street}, {sh.number}{sh.complement ? ` - ${sh.complement}` : ''} · {sh.district}<br />
                  {sh.city}/{sh.uf} · CEP {String(sh.cep ?? '').replace(/(\d{5})(\d{3})/, '$1-$2')}
                </div>
                <div className={s.orderMeta}>
                  {o.buyer_email}{wa ? <> · <a href={wa} target="_blank" rel="noreferrer">WhatsApp</a></> : null}
                  {o.tracking_code ? <> · Rastreio <strong>{o.tracking_code}</strong></> : null}
                </div>
              </div>
              <div className={s.orderActions}>
                {act ? (
                  <form action={advanceOrder} className={s.orderActions}>
                    <input type="hidden" name="id" value={o.id} />
                    <input type="hidden" name="from" value={o.status} />
                    {o.status === 'em_producao' ? (
                      <input name="tracking" placeholder="Código de rastreio" maxLength={40} aria-label="Código de rastreio" required />
                    ) : null}
                    <button className={act.cls}>{act.label}</button>
                  </form>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
