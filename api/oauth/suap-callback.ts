// Retorno do login pelo site do SUAP (só existe quando SUAP_CLIENT_ID e SUAP_CLIENT_SECRET estão no Vercel).
// Troca o código do SUAP pelos tokens e segue para o Claude com o código do conector.
import { unseal } from '../_lib/seal.js';
import { concluir, origin, type Pedido } from '../_lib/oauth.js';
import { errorPage } from '../_lib/page.js';
import { Conta, oauthCode, suapOAuth } from '../_lib/suap.js';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const st = unseal<{ p: Pedido; v: string }>('suapstate', url.searchParams.get('state'));
  if (!suapOAuth() || !st) return errorPage('O pedido de login venceu. Volte ao Claude e tente de novo.');
  const code = url.searchParams.get('code');
  if (!code) return errorPage(url.searchParams.get('error') === 'access_denied' ? 'O acesso não foi autorizado no SUAP.' : 'O SUAP não devolveu a autorização.');
  try {
    const t = await oauthCode(code, `${origin(request)}/api/oauth/suap-callback`, st.v);
    const eu = await new Conta(t.access).eu().catch(() => null);
    return concluir(request, st.p, { a: t.access, f: t.refresh, u: eu?.identificacao ?? '', m: 'suap', ttl: t.expires_in });
  } catch (e) {
    return errorPage((e as Error).message || 'Não deu para concluir o login no SUAP.');
  }
}
