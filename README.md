# Pet de Volta

Tag de metal gravada a laser com QR code. Quem encontra o pet escaneia, e o tutor recebe o aviso na hora.

"Seu pet nunca anda sozinho."

## Stack

- Next.js na Vercel (petdevolta.app)
- Supabase (projeto `pet-de-volta`, região São Paulo): banco, login por código no e-mail, fotos
- Mercado Pago: pagamento da tag e assinatura Plus

## Banco de dados

As migrações ficam em `supabase/migrations/`. Tabelas principais: `profiles`, `pets`, `tags`, `tag_batches`, `orders`, `subscriptions`, `scans`, `finder_messages`, `partners`.

Regras centrais:

- O código da tag (`PDV-XXXX-XX`) nunca muda, e o QR aponta sempre para `https://petdevolta.app/p/CODIGO`.
- A tag nunca para de funcionar: sem assinatura, o tutor volta ao plano Básico.
- Ativar a tag inicia 90 dias de Plus grátis.
- O telefone do tutor nunca aparece na página pública.

## Plano até 31/12/2026

1. Banco e login (em andamento)
2. Lotes de tags e SVG para o laser
3. Ativação, página pública do pet e aviso ao tutor
4. Loja com Mercado Pago
5. Testes e lançamento
