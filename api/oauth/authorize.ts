// Tela de login do conector. O Claude abre esta página; a pessoa entra com a conta do SUAP;
// a página devolve ao Claude um código que vale 5 minutos e só funciona com o verifier do PKCE.
import { createHash, randomBytes } from 'node:crypto';
import { seal, unseal } from '../_lib/seal.js';
import { clientHash, concluir, origin, redirectAllowed, type Pedido } from '../_lib/oauth.js';
import { errorPage, loginPage } from '../_lib/page.js';
import { pair, SUAP, SuapAuthError, suapOAuth } from '../_lib/suap.js';

const FIFTEEN_MIN = 15 * 60;

/** Lê e confere o pedido que chega do Claude. Erros antes de confirmar o retorno não podem voltar para ele. */
function lerPedido(url: URL): Pedido | Response {
  const q = url.searchParams;
  const clientId = q.get('client_id') ?? '';
  const client = unseal<{ r: string[]; n: string }>('client', clientId);
  if (!client) return errorPage('Este cliente não está cadastrado no Supaco.');
  const redirect = q.get('redirect_uri') ?? (client.r.length === 1 ? client.r[0] : '');
  if (!client.r.includes(redirect) || !redirectAllowed(redirect)) return errorPage('Endereço de retorno não reconhecido.');

  const back = (error: string, description: string) => {
    const to = new URL(redirect);
    to.searchParams.set('error', error);
    to.searchParams.set('error_description', description);
    if (q.get('state')) to.searchParams.set('state', q.get('state')!);
    return Response.redirect(to.toString(), 302);
  };
  if (q.get('response_type') !== 'code') return back('unsupported_response_type', 'Use response_type=code.');
  const challenge = q.get('code_challenge') ?? '';
  if (q.get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) {
    return back('invalid_request', 'PKCE com S256 é obrigatório.');
  }
  return { c: clientHash(clientId), r: redirect, ch: challenge, s: q.get('state'), n: client.n };
}

const destino = (p: Pedido) => new URL(p.r).host;

export async function GET(request: Request) {
  const url = new URL(request.url);

  // Volta da tela "Entrar pelo site do SUAP": vai para o login oficial com o pedido guardado no state
  if (url.searchParams.get('via') === 'suap') {
    const app = suapOAuth();
    const p = unseal<Pedido>('req', url.searchParams.get('req'));
    if (!app || !p) return errorPage('O pedido de login venceu. Volte ao Claude e tente de novo.');
    const verifier = randomBytes(48).toString('base64url');
    const to = new URL(`${SUAP}/o/authorize/`);
    to.searchParams.set('response_type', 'code');
    to.searchParams.set('client_id', app.id);
    to.searchParams.set('redirect_uri', `${origin(request)}/api/oauth/suap-callback`);
    to.searchParams.set('code_challenge', createHash('sha256').update(verifier).digest('base64url'));
    to.searchParams.set('code_challenge_method', 'S256');
    to.searchParams.set('state', seal('suapstate', { p, v: verifier }, FIFTEEN_MIN));
    if (process.env.SUAP_SCOPE) to.searchParams.set('scope', process.env.SUAP_SCOPE);
    return Response.redirect(to.toString(), 302);
  }

  const p = lerPedido(url);
  if (p instanceof Response) return p;
  const req = seal('req', p, FIFTEEN_MIN);
  return loginPage({
    req, cliente: p.n, destino: destino(p),
    suapUrl: suapOAuth() ? `${url.origin}/api/oauth/authorize?via=suap&req=${encodeURIComponent(req)}` : null,
  });
}

export async function POST(request: Request) {
  const form = new URLSearchParams(await request.text());
  const p = unseal<Pedido>('req', form.get('req'));
  if (!p) return errorPage('O pedido de login venceu. Volte ao Claude e tente conectar de novo.');
  const matricula = (form.get('matricula') ?? '').trim().slice(0, 40);
  const senha = form.get('senha') ?? '';
  const manter = form.get('manter') === '1';
  // O mesmo pedido volta para o formulário, para a pessoa tentar de novo sem recomeçar no Claude
  const again = (erro: string) => loginPage({ req: form.get('req')!, cliente: p.n, destino: destino(p), matricula, erro,
    suapUrl: suapOAuth() ? `${new URL(request.url).origin}/api/oauth/authorize?via=suap&req=${encodeURIComponent(form.get('req')!)}` : null });

  if (!matricula || !senha) return again('Informe a matrícula e a senha.');
  try {
    const t = await pair(matricula, senha);
    return concluir(request, p, { a: t.access, f: t.refresh, u: t.username || matricula, m: 'senha', ...(manter ? { p: senha } : {}) });
  } catch (e) {
    return again(e instanceof SuapAuthError ? 'Matrícula ou senha incorretas.' : (e as Error).message || 'Não deu para falar com o SUAP agora.');
  }
}
