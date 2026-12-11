# E-mails do Pet de Volta

- `theme.json`: cores, fontes, logo, textos de rodapé. **Mude aqui.**
- `templates/emails.mjs`: o texto de cada e-mail.
- `node emails/build.mjs`: gera `dist/`.

| Arquivo em dist/ | Onde colar |
|---|---|
| codigo-de-acesso.html | Supabase > Authentication > Email Templates > Magic Link |
| boas-vindas.html | Supabase > Authentication > Email Templates > Confirm signup |
| nova-senha.html | Supabase > Authentication > Email Templates > Reset Password |
| pet-encontrado.html | Enviado pelo site via Resend (aviso ao tutor) |

`dist/preview.html` mostra todos com dados de exemplo.
