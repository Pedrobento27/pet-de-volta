'use client';

import { useState } from 'react';

const ITEMS = [
  { q: 'Quem encontrar meu pet precisa instalar algum aplicativo?', a: 'Não. Qualquer celular com câmera lê o QR code e abre a página do seu pet na hora.' },
  { q: 'Meu telefone fica visível para qualquer pessoa?', a: 'Não. A página nunca mostra seu número escrito. Quem encontrou toca no botão e a conversa abre direto no WhatsApp.' },
  { q: 'A tag funciona sem a assinatura?', a: 'Funciona, sem mensalidade: a página do pet e o botão de WhatsApp continuam no ar. Mas sem o Plus quem achou não consegue te mandar onde está, e você só fica sabendo se a pessoa decidir te chamar. Com o Plus, você recebe a localização de quem achou e um aviso na hora em que alguém escaneia a tag, além de carteirinha de saúde e segundo tutor, a partir de R$ 5,90 por mês. Com os fogos de fim de ano chegando, não deixe para depois.' },
  { q: 'Tenho mais de um pet. Preciso de um Plus para cada?', a: 'Não. Um Plus cobre a casa toda, e o preço por pet cai: R$ 5,90 por mês com 1 pet, R$ 7,90 com 2, R$ 9,90 com 3 e R$ 11,90 com 4 ou mais. Cada pet ganha a própria tag, com o nome dele gravado.' },
  { q: 'O que mais vem no Plus?', a: 'Além do aviso na hora quando alguém escaneia a tag, o Plus traz a carteirinha de saúde (vacinas, vermífugo e consultas, com lembrete antes do vencimento) e um segundo tutor, que recebe os avisos e aparece como segundo botão de WhatsApp na página do pet.' },
  { q: 'Posso deixar o Plus já combinado na compra?', a: 'Pode, se quiser. Na compra existe uma opção, desmarcada, para continuar com o Plus depois dos 3 meses grátis. Você autoriza o cartão no Mercado Pago, nada é cobrado na hora e avisamos 7 dias antes da primeira cobrança. Dá para cancelar antes, sem custo.' },
  { q: 'E se eu mudar de número?', a: 'É só atualizar na sua conta. O QR gravado continua o mesmo e passa a levar para o número novo.' },
  { q: 'A gravação aguenta chuva e banho?', a: 'Sim. A gravação é feita a laser no metal, então não descasca nem apaga com água.' },
  { q: 'Posso cancelar o Plus quando quiser?', a: 'Pode. Sem multa e sem fidelidade. A tag continua funcionando no plano Básico.' },
];

export default function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="faq">
      {ITEMS.map((it, i) => {
        const isOpen = open === i;
        return (
          <div key={it.q} className={`faq-item ${isOpen ? 'open' : ''}`}>
            <button className="faq-q" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}>
              <span>{it.q}</span>
              <svg className="faq-chevron" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <div className="faq-a">
              <div><p>{it.a}</p></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
