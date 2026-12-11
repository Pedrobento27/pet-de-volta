// Conteúdo de cada e-mail. As variáveis {{ .Token }}, {{ .ConfirmationURL }} e {{ .Email }}
// são preenchidas pelo Supabase na hora do envio. %%chave%% vem do theme.json.

const codigo = (t) => `
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;">
                      <tr>
                        <td align="center" style="background:%%cor_fundo%%; border:2px dashed %%cor_destaque%%; border-radius:%%raio%%; padding:22px 12px;">
                          <div style="font-family:%%fonte_texto%%; font-size:12px; font-weight:600; letter-spacing:1px; text-transform:uppercase; color:%%cor_texto_suave%%;">Seu código</div>
                          <div class="code" style="font-family:'Courier New', monospace; font-weight:700; font-size:38px; letter-spacing:12px; color:%%cor_primaria%%; margin-top:6px;">${t}</div>
                        </td>
                      </tr>
                    </table>`;

const botao = (href, texto) => `
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:4px auto 8px;">
                      <tr>
                        <td align="center" style="background:%%cor_destaque%%; border-radius:999px;">
                          <a href="${href}" style="display:inline-block; padding:16px 34px; font-family:%%fonte_texto%%; font-weight:600; font-size:16px; color:%%cor_texto_botao%%; text-decoration:none; border-radius:999px;">${texto}</a>
                        </td>
                      </tr>
                    </table>`;

const p = (t, extra = '') => `                    <p style="margin:0 0 16px;${extra}">${t}</p>`;
const pequeno = (t) => p(t, ' font-size:13px; color:%%cor_texto_suave%%;');

export const EMAILS = {
  'codigo-de-acesso': {
    uso: 'Supabase > Email Templates > Magic Link',
    assunto: 'Seu código de acesso ao Pet de Volta',
    preview: 'Use o código abaixo para entrar. Ele vale por 1 hora.',
    rotulo: 'Acesso à sua conta',
    titulo: 'Seu código chegou',
    rodape_motivo: 'Você recebeu este e-mail porque pediu para entrar no Pet de Volta com {{ .Email }}.',
    conteudo: [
      p('Olá! Digite o código abaixo na tela de entrar:'),
      codigo('{{ .Token }}'),
      p('Ou entre direto com um toque:', ' text-align:center; color:%%cor_texto_suave%%; font-size:14px;'),
      botao('{{ .ConfirmationURL }}', 'Entrar na minha conta'),
      pequeno('O código vale por 1 hora. Se não foi você que pediu, pode ignorar este e-mail com tranquilidade.'),
    ].join('\n'),
    exemplo: { '{{ .Token }}': '482915', '{{ .ConfirmationURL }}': '#', '{{ .Email }}': 'voce@email.com' },
  },

  'boas-vindas': {
    uso: 'Supabase > Email Templates > Confirm signup',
    assunto: 'Bem-vindo ao Pet de Volta',
    preview: 'Confirme seu e-mail para ativar a tag do seu pet.',
    rotulo: 'Boas-vindas',
    titulo: 'Seu pet agora tem quem cuide',
    rodape_motivo: 'Você recebeu este e-mail porque criou uma conta no Pet de Volta com {{ .Email }}.',
    conteudo: [
      p('Que bom ter você aqui! Para confirmar seu e-mail, use o código:'),
      codigo('{{ .Token }}'),
      botao('{{ .ConfirmationURL }}', 'Confirmar e continuar'),
      p('Depois é só cadastrar a foto e os dados do seu pet. Leva 2 minutos e você ganha <strong>3 meses do plano Plus</strong>.'),
      pequeno('Se você não criou esta conta, ignore este e-mail.'),
    ].join('\n'),
    exemplo: { '{{ .Token }}': '730264', '{{ .ConfirmationURL }}': '#', '{{ .Email }}': 'voce@email.com' },
  },

  'nova-senha': {
    uso: 'Supabase > Email Templates > Reset Password',
    assunto: 'Crie uma nova senha no Pet de Volta',
    preview: 'Toque no botão para criar uma nova senha.',
    rotulo: 'Segurança',
    titulo: 'Vamos criar uma nova senha',
    rodape_motivo: 'Você recebeu este e-mail porque alguém pediu uma nova senha para {{ .Email }}.',
    conteudo: [
      p('Recebemos um pedido para trocar a senha da sua conta.'),
      botao('{{ .ConfirmationURL }}', 'Criar nova senha'),
      pequeno('O link vale por 1 hora. Se não foi você, ignore este e-mail: sua senha atual continua valendo.'),
    ].join('\n'),
    exemplo: { '{{ .ConfirmationURL }}': '#', '{{ .Email }}': 'voce@email.com' },
  },

  'pet-encontrado': {
    uso: 'Aviso enviado pelo site (Resend) quando alguém deixa o contato na página do pet',
    assunto: 'Encontraram seu pet: {{ pet }}',
    preview: '{{ quem_achou }} encontrou {{ pet }} e quer falar com você.',
    rotulo: 'Aviso urgente',
    titulo: 'Encontraram seu pet: {{ pet }}!',
    rodape_motivo: 'Você recebeu este aviso porque é o tutor cadastrado na tag {{ codigo }}.',
    conteudo: [
      p('<strong>{{ quem_achou }}</strong> escaneou a tag de {{ pet }} e deixou o contato para você.'),
      `                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px; background:%%cor_fundo%%; border-radius:%%raio%%;">
                      <tr><td style="padding:18px 20px; font-family:%%fonte_texto%%; font-size:15px; line-height:1.7; color:%%cor_texto%%;">
                        <strong>Telefone:</strong> {{ telefone }}<br>
                        <strong>Mensagem:</strong> {{ mensagem }}<br>
                        <strong>Quando:</strong> {{ quando }}
                      </td></tr>
                    </table>`,
      botao('{{ link_whatsapp }}', 'Chamar no WhatsApp agora'),
      p('<a href="{{ link_mapa }}" style="color:%%cor_primaria%%; font-weight:600;">Ver no mapa onde ele está</a>', ' text-align:center; margin-top:8px;'),
      pequeno('Dica de segurança: combine o encontro em lugar público e nunca pague antes de ver o seu pet.'),
    ].join('\n'),
    exemplo: {
      '{{ pet }}': 'Luna', '{{ quem_achou }}': 'Maria', '{{ telefone }}': '(31) 98888-7777',
      '{{ mensagem }}': 'Ela está aqui comigo na praça, bem tranquila.', '{{ quando }}': 'hoje às 14:32',
      '{{ link_whatsapp }}': '#', '{{ link_mapa }}': '#', '{{ codigo }}': 'PDV-9457-ES',
    },
  },
};
