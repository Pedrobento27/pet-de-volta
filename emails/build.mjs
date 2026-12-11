// Gera os e-mails prontos a partir do theme.json.
// Uso: node emails/build.mjs
// Saída: emails/dist/<nome>.html (para colar no Supabase) e emails/dist/preview.html (todos com dados de exemplo).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EMAILS } from './templates/emails.mjs';

const dir = dirname(fileURLToPath(import.meta.url));
const tema = JSON.parse(readFileSync(join(dir, 'theme.json'), 'utf8'));
const base = readFileSync(join(dir, 'templates', '_base.html'), 'utf8');
const out = join(dir, 'dist');
mkdirSync(out, { recursive: true });

const fill = (html, vars) => html.replace(/%%(\w+)%%/g, (m, k) => (k in vars ? vars[k] : m));

const previews = [];
for (const [nome, e] of Object.entries(EMAILS)) {
  // 1ª passada: encaixa o conteúdo no esqueleto; 2ª passada: aplica o tema (o conteúdo também usa %%chaves%%).
  const html = fill(fill(base, { ...e }), tema);
  writeFileSync(join(out, `${nome}.html`), html);

  let exemplo = html;
  for (const [k, v] of Object.entries(e.exemplo || {})) exemplo = exemplo.split(k).join(v);
  writeFileSync(join(out, `${nome}.exemplo.html`), exemplo);
  const assunto = Object.entries(e.exemplo || {}).reduce((s, [k, v]) => s.split(k).join(v), e.assunto);
  previews.push({ nome, uso: e.uso, assunto, exemplo });
  console.log(`ok  ${nome}.html  →  ${e.uso}`);
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const page = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Modelos de e-mail — ${tema.marca}</title>
<style>
body{margin:0;font-family:system-ui,sans-serif;background:#ECEBF5;color:#1F2433}
header{padding:28px 24px;background:${tema.cor_primaria};color:#fff}
header h1{margin:0;font-size:22px}header p{margin:6px 0 0;opacity:.8;font-size:14px}
.tabs{display:flex;gap:8px;flex-wrap:wrap;padding:16px 24px;background:#fff;border-bottom:1px solid #E4E3EF;position:sticky;top:0}
.tabs button{border:0;border-radius:999px;padding:10px 16px;font:inherit;font-weight:600;background:#F5F4FB;color:${tema.cor_primaria};cursor:pointer}
.tabs button.on{background:${tema.cor_primaria};color:#fff}
.meta{padding:16px 24px 0;font-size:14px}.meta b{color:${tema.cor_primaria}}
iframe{display:block;width:100%;max-width:720px;height:900px;margin:12px auto 32px;border:0;border-radius:16px;background:#fff;box-shadow:0 20px 50px -20px rgba(21,18,63,.35)}
</style></head><body>
<header><h1>Modelos de e-mail · ${tema.marca}</h1><p>Prévia com dados de exemplo. As cores e fontes vêm do theme.json.</p></header>
<div class="tabs">${previews.map((p, i) => `<button class="${i ? '' : 'on'}" data-i="${i}">${p.nome}</button>`).join('')}</div>
<div class="meta"><div>Assunto: <b id="assunto"></b></div><div style="margin-top:4px;color:#5B6275" id="uso"></div></div>
<iframe id="f" title="Prévia do e-mail"></iframe>
<script>
const P=${JSON.stringify(previews.map((p) => ({ assunto: p.assunto, uso: p.uso, html: p.exemplo })))};
const f=document.getElementById('f');
function show(i){f.srcdoc=P[i].html;document.getElementById('assunto').textContent=P[i].assunto;document.getElementById('uso').textContent='Onde usar: '+P[i].uso;
document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',+b.dataset.i===i));}
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>show(+b.dataset.i));show(0);
</script></body></html>`;
writeFileSync(join(out, 'preview.html'), page);
console.log('ok  preview.html');
