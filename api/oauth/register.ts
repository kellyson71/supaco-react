// Cadastro dinâmico de cliente (RFC 7591). O Claude se cadastra sozinho antes do primeiro login.
// Não há banco: o client_id é o próprio cadastro, lacrado (endereços de retorno e nome).
import { seal } from '../_lib/seal.js';
import { corsPreflight, json, oauthError, redirectAllowed } from '../_lib/oauth.js';

const TEN_YEARS = 10 * 365 * 24 * 3600;

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return oauthError('invalid_client_metadata', 'Corpo JSON inválido.'); }

  const uris = body.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 5) return oauthError('invalid_redirect_uri', 'Informe de 1 a 5 redirect_uris.');
  const bad = uris.find((u) => !redirectAllowed(u));
  if (bad !== undefined) return oauthError('invalid_redirect_uri', `Endereço de retorno não permitido: ${String(bad).slice(0, 200)}`);

  const name = typeof body.client_name === 'string' ? body.client_name.slice(0, 60) : 'Cliente MCP';
  const client_id = seal('client', { r: uris, n: name }, TEN_YEARS);
  return json({
    client_id,
    client_id_issued_at: Math.floor(Date.now() / 1000),
    client_name: name,
    redirect_uris: uris,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
  }, 201);
}

export const OPTIONS = corsPreflight;
