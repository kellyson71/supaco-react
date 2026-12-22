// Página de login do conector: o único lugar onde a pessoa digita alguma coisa. HTML simples, nas cores do Supaco.
import { esc } from './oauth.js';

type LoginPage = {
  /** Lacre com o pedido do Claude (cliente, retorno, PKCE, state), devolvido no envio do formulário. */
  req: string;
  cliente: string;
  destino: string;
  matricula?: string;
  erro?: string;
  /** Endereço para entrar pelo site do SUAP, quando o app OAuth do SUAP está configurado. */
  suapUrl?: string | null;
};

const CSS = `
:root{--p:#406840;--on-p:#eaffe3;--s:#f8faf3;--on-s:#2d342c;--v:#5a6157;--c:#eaf0e5;--o:#adb4a8;--e:#a73b21;--ec:#ffdad4}
@media (prefers-color-scheme:dark){:root{--p:#a5d4a0;--on-p:#10380f;--s:#111410;--on-s:#e1e4dc;--v:#c1c9bc;--c:#1d211c;--o:#424940;--e:#ffb4a5;--ec:#5c1a0b}}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--s);color:var(--on-s);
font:16px/1.5 'Google Sans Flex',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;padding:24px}
main{width:100%;max-width:400px}
.marca{display:flex;align-items:center;gap:10px;font-weight:700;font-size:20px;margin-bottom:24px}
.marca img{width:36px;height:36px;border-radius:10px}
h1{font-size:24px;line-height:1.25;margin:0 0 8px;font-weight:700}
p{margin:0 0 16px;color:var(--v)}
.caixa{background:var(--c);border-radius:16px;padding:16px;margin:0 0 20px;font-size:14px;color:var(--v)}
.caixa b{color:var(--on-s);font-weight:600}
label{display:block;font-size:14px;font-weight:600;margin:0 0 6px}
input[type=text],input[type=password]{width:100%;font:inherit;color:var(--on-s);background:var(--s);border:1px solid var(--o);border-radius:12px;padding:12px 14px;margin:0 0 16px}
input:focus{outline:2px solid var(--p);outline-offset:1px;border-color:var(--p)}
.check{display:flex;gap:10px;align-items:flex-start;font-weight:400;font-size:14px;color:var(--v);margin:0 0 20px}
.check input{margin-top:3px;accent-color:var(--p);width:18px;height:18px}
button,.botao{display:block;width:100%;font:inherit;font-weight:600;border:0;border-radius:999px;padding:13px 16px;cursor:pointer;text-align:center;text-decoration:none}
button{background:var(--p);color:var(--on-p)}
.botao{background:transparent;color:var(--p);border:1px solid var(--o);margin:0 0 20px}
.erro{background:var(--ec);color:var(--on-s);border-radius:12px;padding:12px 14px;margin:0 0 16px;font-size:14px}
.ou{text-align:center;font-size:13px;color:var(--v);margin:0 0 16px}
small{display:block;margin-top:16px;font-size:13px;color:var(--v)}
`;

export function loginPage(o: LoginPage): Response {
  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Conectar o Supaco</title>
<link rel="icon" href="/icon.svg"><style>${CSS}</style></head>
<body><main>
<div class="marca"><img src="/icon.svg" alt="">Supaco</div>
<h1>Conectar sua conta do SUAP</h1>
<p><b>${esc(o.cliente)}</b> (${esc(o.destino)}) quer ler seus dados do SUAP pelo Supaco.</p>
<div class="caixa">Ele vai poder ver <b>notas, faltas, horário, avaliações, calendário e mensagens do SUAP</b>. Só leitura: nada é enviado nem alterado no SUAP.</div>
${o.erro ? `<div class="erro" role="alert">${esc(o.erro)}</div>` : ''}
${o.suapUrl ? `<a class="botao" href="${esc(o.suapUrl)}">Entrar pelo site do SUAP</a><div class="ou">ou com matrícula e senha</div>` : ''}
<form method="post" autocomplete="on">
<input type="hidden" name="req" value="${esc(o.req)}">
<label for="m">Matrícula</label>
<input id="m" name="matricula" type="text" inputmode="numeric" autocomplete="username" required value="${esc(o.matricula ?? '')}">
<label for="s">Senha do SUAP</label>
<input id="s" name="senha" type="password" autocomplete="current-password" required>
<label class="check"><input type="checkbox" name="manter" value="1"><span>Manter conectado. A senha fica cifrada dentro da conexão, e só o Supaco consegue abrir. Sem marcar, você entra de novo quando a sessão do SUAP vencer.</span></label>
<button type="submit">Entrar e conectar</button>
</form>
<small>A senha vai direto para o SUAP. O conector não guarda nada em banco de dados.</small>
</main></body></html>`;
  return new Response(html, {
    status: o.erro ? 400 : 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      'Referrer-Policy': 'no-referrer',
    },
  });
}

export function errorPage(message: string, status = 400): Response {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Supaco</title><style>${CSS}</style></head><body><main>
<div class="marca"><img src="/icon.svg" alt="">Supaco</div><h1>Não deu para conectar</h1><p>${esc(message)}</p>
<p>Volte ao Claude e tente conectar de novo.</p></main></body></html>`;
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' } });
}
