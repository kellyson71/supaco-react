// Troca de código por tokens e renovação. Os tokens do conector carregam os do SUAP lacrados dentro:
//   access_token  → o access do SUAP (vale o mesmo tempo que ele)
//   refresh_token → o refresh do SUAP (e a senha, só se a pessoa marcou "Manter conectado")
// Quando o access vence, o Claude chama esta rota com o refresh_token e recebe um par novo.
import { pkceMatches, seal, unseal } from '../_lib/seal.js';
import { clientHash, corsPreflight, json, oauthError, readBody, SCOPE } from '../_lib/oauth.js';
import { jwtTtl, oauthRefresh, pair, refreshPair, SuapAuthError, suapOAuth } from '../_lib/suap.js';

type Sessao = { a: string; f?: string; u: string; m: 'senha' | 'suap'; p?: string; ttl?: number; c: string };

const HALF_YEAR = 180 * 24 * 3600;

/** Monta a resposta com o par novo. O access vence um pouco antes do token do SUAP, para o Claude renovar a tempo. */
function emitir(s: Sessao) {
  const suapTtl = jwtTtl(s.a) || s.ttl || 3600;
  const ttl = Math.max(60, Math.min(suapTtl - 30, 12 * 3600));
  const access_token = seal('access', { a: s.a, u: s.u, m: s.m }, ttl);
  const refresh_token = s.f ? seal('refresh', { f: s.f, u: s.u, m: s.m, c: s.c, ...(s.p ? { p: s.p } : {}) }, HALF_YEAR) : undefined;
  return json({ access_token, token_type: 'Bearer', expires_in: ttl, scope: SCOPE, ...(refresh_token ? { refresh_token } : {}) });
}

export async function POST(request: Request) {
  const body = await readBody(request);

  if (body.grant_type === 'authorization_code') {
    const code = unseal<Sessao & { r: string; ch: string }>('code', body.code);
    if (!code) return oauthError('invalid_grant', 'Código inválido ou vencido.');
    if (body.client_id && clientHash(body.client_id) !== code.c) return oauthError('invalid_grant', 'Código de outro cliente.');
    if (body.redirect_uri && body.redirect_uri !== code.r) return oauthError('invalid_grant', 'redirect_uri diferente do usado no login.');
    if (!pkceMatches(body.code_verifier, code.ch)) return oauthError('invalid_grant', 'code_verifier não confere.');
    return emitir(code);
  }

  if (body.grant_type === 'refresh_token') {
    const old = unseal<Omit<Sessao, 'a'>>('refresh', body.refresh_token);
    if (!old) return oauthError('invalid_grant', 'Conexão vencida. Conecte o Supaco de novo.');
    if (body.client_id && clientHash(body.client_id) !== old.c) return oauthError('invalid_grant', 'Token de outro cliente.');
    try {
      if (old.m === 'suap') {
        if (!suapOAuth()) return oauthError('invalid_grant', 'Login pelo site do SUAP desligado. Conecte de novo.');
        const t = await oauthRefresh(old.f!);
        return emitir({ ...old, a: t.access, f: t.refresh, ttl: t.expires_in });
      }
      const t = await refreshPair(old.f!).catch(async (e) => {
        // Sessão do SUAP vencida: com "Manter conectado", entra de novo com a senha lacrada
        if (e instanceof SuapAuthError && old.p) return pair(old.u, old.p);
        throw e;
      });
      return emitir({ ...old, a: t.access, f: t.refresh ?? old.f });
    } catch (e) {
      if (e instanceof SuapAuthError) return oauthError('invalid_grant', 'O SUAP encerrou a sessão. Conecte o Supaco de novo.');
      return oauthError('temporarily_unavailable', (e as Error).message || 'SUAP fora do ar.', 503);
    }
  }

  return oauthError('unsupported_grant_type', 'Use authorization_code ou refresh_token.');
}

export const OPTIONS = corsPreflight;
