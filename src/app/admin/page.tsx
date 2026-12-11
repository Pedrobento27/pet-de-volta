import Link from 'next/link';
import { requireAdmin, brl, ago, whatsLink } from './lib';
import s from './admin.module.css';

type Overview = {
  pedidos: { para_gravar: number; gravando: number; a_caminho: number; vendas_mes: number; receita_mes_cents: number; vendas_total: number; receita_total_cents: number; abandonados_7d: number };
  tags: { total: number; estoque: number; ativadas: number; ativadas_30d: number };
  plus: { assinantes: number; mensal: number; anual: number; em_teste: number; teste_vencendo_7d: number; cancelados: number; mrr_cents: number };
  uso: { tutores: number; pets: number; scans_7d: number; avisos_7d: number };
  serie_vendas: { d: string; n: number; cents: number }[];
  serie_scans: { d: string; n: number }[];
  perdidos: { pet: string; desde: string; tutor: string | null; whatsapp: string | null; code: string | null }[];
  avisos_recentes: { quando: string; pet: string; quem: string; tem_local: boolean; erro_email: string | null }[];
};

const fmtDay = (d: string) => { const [, m, day] = d.split('-'); return `${day}/${m}`; };

function Bars({ title, total, data, value, tip }: {
  title: string; total: string; data: { d: string }[]; value: (x: any) => number; tip: (x: any) => string;
}) {
  const max = Math.max(1, ...data.map(value));
  return (
    <div className={s.chartCard}>
      <div className={s.chartHead}><strong>{title}</strong><span>{total}</span></div>
      <div className={s.bars} role="img" aria-label={`${title}: ${total}`}>
        {data.map((x) => {
          const v = value(x);
          return (
            <div key={x.d} className={s.barSlot} tabIndex={0}>
              <div className={v ? s.bar : `${s.bar} ${s.barZero}`} style={v ? { height: `${Math.max(4, (v / max) * 100)}%` } : undefined} />
              <span className={s.tip}>{fmtDay(x.d)} · {tip(x)}</span>
            </div>
          );
        })}
      </div>
      <div className={s.axis}><span>{data[0] ? fmtDay(data[0].d) : ''}</span><span>hoje</span></div>
    </div>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className={s.kpi}>
      <span className={s.kpiLabel}>{label}</span>
      <span className={s.kpiValue}>{value}</span>
      {hint ? <span className={s.kpiHint}>{hint}</span> : null}
    </div>
  );
}

export default async function AdminHome() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc('admin_overview');
  if (error || !data) return <div className="alert alert-error">Não foi possível carregar os números agora.</div>;
  const o = data as Overview;

  const vendas30 = o.serie_vendas.reduce((a, x) => a + x.n, 0);
  const receita30 = o.serie_vendas.reduce((a, x) => a + x.cents, 0);
  const scans30 = o.serie_scans.reduce((a, x) => a + x.n, 0);
  const ativacao = o.tags.total ? Math.round((o.tags.ativadas / o.tags.total) * 100) : 0;

  const tasks = [
    { n: o.perdidos.length, title: 'Pets perdidos agora', sub: 'Fale com o tutor e ajude a divulgar', href: '#perdidos', urgent: true },
    { n: o.pedidos.para_gravar, title: 'Pedidos para gravar', sub: 'Pagos, aguardando a gravação', href: '/admin/pedidos?status=pago', urgent: false },
    { n: o.pedidos.gravando, title: 'Prontos para enviar', sub: 'Informe o rastreio e marque Enviado', href: '/admin/pedidos?status=em_producao', urgent: false },
    { n: o.tags.estoque < 10 ? 1 : 0, title: 'Estoque de tags baixo', sub: `${o.tags.estoque} tags sem dono. Crie um lote novo`, href: '/admin/lotes', urgent: false },
  ];
  const open = tasks.filter((t) => t.n > 0);

  return (
    <>
      <div className={s.sectionTitle} style={{ marginTop: 0 }}><h2>O que fazer agora</h2></div>
      {open.length ? (
        <div className={s.queue}>
          {open.map((t) => (
            <Link key={t.title} href={t.href} className={`${s.task} ${t.urgent ? s.taskUrgent : ''}`}>
              <span className={s.taskNum}>{t.title.startsWith('Estoque') ? '!' : t.n}</span>
              <span className={s.taskText}><strong>{t.title}</strong><span>{t.sub}</span></span>
            </Link>
          ))}
        </div>
      ) : (
        <div className={`${s.task} ${s.taskDone}`}><span className={s.taskNum}>✓</span><span className={s.taskText}><strong>Tudo em dia</strong><span>Nenhum pedido ou pet perdido esperando por você.</span></span></div>
      )}

      <div className={s.sectionTitle}><h2>Vendas</h2><Link href="/admin/pedidos">Ver pedidos</Link></div>
      <div className={s.kpis}>
        <Kpi label="Receita no mês" value={brl(o.pedidos.receita_mes_cents)} hint={`${o.pedidos.vendas_mes} tag${o.pedidos.vendas_mes === 1 ? '' : 's'} vendida${o.pedidos.vendas_mes === 1 ? '' : 's'}`} />
        <Kpi label="Receita total" value={brl(o.pedidos.receita_total_cents)} hint={`${o.pedidos.vendas_total} venda${o.pedidos.vendas_total === 1 ? '' : 's'}`} />
        <Kpi label="A caminho do cliente" value={o.pedidos.a_caminho} hint="Enviados, aguardando entrega" />
        <Kpi label="Checkouts abandonados" value={o.pedidos.abandonados_7d} hint="Últimos 7 dias, sem pagamento" />
      </div>

      <div className={s.sectionTitle}><h2>Plano Plus</h2></div>
      <div className={s.kpis}>
        <Kpi label="Receita recorrente (MRR)" value={brl(o.plus.mrr_cents)} hint={`${o.plus.mensal} mensal · ${o.plus.anual} anual`} />
        <Kpi label="Assinantes" value={o.plus.assinantes} hint={o.plus.cancelados ? `${o.plus.cancelados} cancelaram` : 'Nenhum cancelamento'} />
        <Kpi label="No período grátis" value={o.plus.em_teste} hint={`${o.plus.teste_vencendo_7d} terminam em 7 dias`} />
        <Kpi label="Conversão do grátis" value={o.plus.assinantes + o.plus.em_teste ? `${Math.round((o.plus.assinantes / (o.plus.assinantes + o.plus.em_teste)) * 100)}%` : '—'} hint="Assinantes ÷ (assinantes + no grátis)" />
      </div>

      <div className={s.sectionTitle}><h2>Tags e uso</h2><Link href="/admin/lotes">Ver lotes</Link></div>
      <div className={s.kpis}>
        <Kpi label="Tags ativadas" value={`${o.tags.ativadas} de ${o.tags.total}`} hint={`${ativacao}% · ${o.tags.ativadas_30d} nos últimos 30 dias`} />
        <Kpi label="Em estoque" value={o.tags.estoque} hint="Geradas, ainda sem dono" />
        <Kpi label="Tutores e pets" value={`${o.uso.tutores} · ${o.uso.pets}`} hint="Contas de tutor · pets cadastrados" />
        <Kpi label="Escaneamentos (7 dias)" value={o.uso.scans_7d} hint={`${o.uso.avisos_7d} aviso${o.uso.avisos_7d === 1 ? '' : 's'} de quem encontrou`} />
      </div>

      <div className={s.sectionTitle}><h2>Últimos 30 dias</h2></div>
      <div className={s.charts}>
        <Bars title="Vendas por dia" total={`${vendas30} · ${brl(receita30)}`} data={o.serie_vendas} value={(x) => x.n}
          tip={(x) => `${x.n} venda${x.n === 1 ? '' : 's'} · ${brl(x.cents)}`} />
        <Bars title="Escaneamentos por dia" total={`${scans30} no total`} data={o.serie_scans} value={(x) => x.n}
          tip={(x) => `${x.n} escaneamento${x.n === 1 ? '' : 's'}`} />
      </div>

      <div className={s.sectionTitle} id="perdidos"><h2>Pets perdidos agora</h2></div>
      <div className={s.list}>
        {o.perdidos.length ? o.perdidos.map((p, i) => (
          <div key={i} className={s.listRow}>
            <div><strong>{p.pet}</strong> <span className={`${s.pill} ${s.pillDanger}`}>perdido {ago(p.desde)}</span><div className="muted small">Tutor: {p.tutor ?? '—'} · tag {p.code ?? '—'}</div></div>
            <div className="row">
              {p.code ? <Link className="btn btn-outline" href={`/p/${p.code}`}>Página do pet</Link> : null}
              {whatsLink(p.whatsapp) ? <a className="btn btn-mint" href={whatsLink(p.whatsapp)!} target="_blank" rel="noreferrer">WhatsApp do tutor</a> : null}
            </div>
          </div>
        )) : <div className={s.empty}>Nenhum pet marcado como perdido. 🐾</div>}
      </div>

      <div className={s.sectionTitle}><h2>Últimos avisos de quem encontrou</h2></div>
      <div className={s.list}>
        {o.avisos_recentes.length ? o.avisos_recentes.map((a, i) => (
          <div key={i} className={s.listRow}>
            <div><strong>{a.pet}</strong> · encontrado por {a.quem}<div className="muted small">{ago(a.quando)}{a.tem_local ? ' · com localização' : ''}</div></div>
            {a.erro_email ? <span className={`${s.pill} ${s.pillDanger}`}>E-mail ao tutor falhou</span> : <span className={`${s.pill} ${s.pillOk}`}>Tutor avisado</span>}
          </div>
        )) : <div className={s.empty}>Nenhum aviso ainda.</div>}
      </div>
    </>
  );
}
