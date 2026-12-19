// Documentos de descoberta do OAuth. O vercel.json aponta para cá:
//   /.well-known/oauth-protected-resource   → ?kind=resource  (o recurso /mcp e quem dá o acesso)
//   /.well-known/oauth-authorization-server → ?kind=server    (onde entrar, onde trocar o código, onde se cadastrar)
import { corsPreflight, json, mcpUrl, origin, SCOPE } from '../_lib/oauth.js';

export function GET(request: Request) {
  const base = origin(request);
  const kind = new URL(request.url).searchParams.get('kind');
  if (kind === 'resource') {
    return json({
      resource: mcpUrl(request),
      authorization_servers: [base],
      scopes_supported: [SCOPE],
      bearer_methods_supported: ['header'],
      resource_name: 'Supaco',
      resource_documentation: `${base}/`,
    });
  }
  return json({
    issuer: base,
    authorization_endpoint: `${base}/api/oauth/authorize`,
    token_endpoint: `${base}/api/oauth/token`,
    registration_endpoint: `${base}/api/oauth/register`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [SCOPE],
    service_documentation: `${base}/`,
  });
}

export const OPTIONS = corsPreflight;
