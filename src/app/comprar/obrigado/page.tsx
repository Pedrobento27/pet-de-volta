import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import PlusAuthorize from './PlusAuthorize';

export const metadata = { title: 'Seu pedido — Pet de Volta' };
export const dynamic = 'force-dynamic';

export default async function ObrigadoPage({ searchParams }: { searchParams: Promise<{ pedido?: string; retorno?: string; assinatura?: string }> }) {
  const sp = await searchParams;
  const id = /^[0-9a-f-]{36}$/i.test(sp.pedido ?? '') ? sp.pedido! : null;

  let status: string | null = null;
  let firstName = '';
  let row: any = null;
  if (id) {
    const supabase = await createClient();
    const { data } = await supabase.rpc('get_order_status', { _id: id });
    row = Array.isArray(data) ? data[0] : data;
    status = row?.status ?? null;
    firstName = row?.buyer_first_name ?? '';
  }

  // O status do banco vem do aviso do Mercado Pago; o "retorno" da URL só ajuda enquanto o aviso não chega.
  const paid = status && ['pago', 'em_producao', 'enviado', 'entregue'].includes(status);
  const cancelled = status === 'cancelado' || (!paid && sp.retorno === 'recusado');
  const pedido = id ? id.slice(0, 8).toUpperCase() : '';

  return (
    <section className="section">
      <div className="container narrow">
        {!id || !status ? (
          <>
            <h1>Pedido não encontrado</h1>
            <p className="muted">Se você acabou de pagar, confira o e-mail de confirmação ou fale com a gente.</p>
            <Link href="/comprar" className="btn btn-primary">Voltar para a compra</Link>
          </>
        ) : paid ? (
          <>
            <span className="eyebrow">Pedido {pedido}</span>
            <h1>Pagamento confirmado{firstName ? `, ${firstName}` : ''}!</h1>
            <div className="alert alert-ok">Sua tag vai ser gravada a laser e enviada com frete grátis. Mandamos os detalhes para o seu e-mail.</div>
            <ol className="list">
              <li>Gravamos sua tag e enviamos para o endereço informado.</li>
              <li>Quando chegar, escaneie o QR Code com a câmera do celular.</li>
              <li>Cadastre seu pet. Os 3 meses do Plus começam na ativação.</li>
            </ol>
            {row?.plus_opt_in ? (
              <PlusAuthorize
                orderId={id}
                offer={row.plus_offer === 'anual' ? 'anual' : 'mensal'}
                pets={Number(row.plus_pets ?? 1)}
                startAt={row.plus_start_at ?? null}
                status={row.preapproval_status ?? null}
                returning={sp.assinatura === '1'}
              />
            ) : null}
            <Link href="/" className="btn btn-primary mt">Voltar para o início</Link>
          </>
        ) : cancelled ? (
          <>
            <span className="eyebrow eyebrow-danger">Pedido {pedido}</span>
            <h1>O pagamento não foi concluído</h1>
            <p className="muted">Nenhum valor foi cobrado. Você pode tentar de novo com outra forma de pagamento.</p>
            <Link href="/comprar" className="btn btn-mint btn-lg">Tentar novamente</Link>
          </>
        ) : (
          <>
            <span className="eyebrow">Pedido {pedido}</span>
            <h1>Aguardando a confirmação do pagamento</h1>
            <p className="muted">
              Se você pagou com Pix, a confirmação costuma chegar em poucos segundos. Boleto pode levar até 2 dias úteis.
              Você recebe um e-mail assim que o pagamento for aprovado.
            </p>
            <div className="row">
              <Link href={`/comprar/obrigado?pedido=${id}`} className="btn btn-primary">Atualizar status</Link>
              <Link href="/" className="btn btn-outline">Voltar para o início</Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
