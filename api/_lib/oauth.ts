// Peças comuns do login do conector (OAuth 2.1 com PKCE e cadastro dinâmico de cliente, como o Claude espera).
import { createHash } from 'node:crypto';
import { seal } from './seal.js';

export const origin = (request: Request) => new URL(request.url).origin;

/** Endereço que se cola no Claude. /mcp é reescrito para /api/mcp no vercel.json. */
export const mcpUrl = (request: Request) => `${origin(request)}/mcp`;

export const SCOPE = 'suap';

/** Sites para onde o código de login pode voltar: Claude, ChatGPT e o retorno do VS Code. */
const HOSTS = ['claude.ai', 'claude.com', 'chatgpt.com', 'chat.openai.com', 'vscode.dev', 'insiders.vscode.dev'];

/**
 * Para onde o código de login pode voltar: os sites acima, programas na própria máquina (Claude Code, VS Code)
 * e o endereço próprio do Cursor (cursor://anysphere...). O PKCE garante que só quem pediu consegue trocar o código.
 */
export function redirectAllowed(uri: unknown): uri is string {
  if (typeof uri !== 'string' || uri.length > 500) return false;
  let u: URL;
  try { u = new URL(uri); } catch { return false; }
  if (u.username || u.password || u.hash) return false;
  if (u.protocol === 'http:') return u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  if (u.protocol === 'cursor:') return u.hostname.startsWith('anysphere.');
  if (u.protocol !== 'https:') return false;
  const extra = (process.env.MCP_REDIRECT_HOSTS ?? '').split(',').map((h) => h.trim()).filter(Boolean);
  return [...HOSTS, ...extra].includes(u.hostname);
}

/** O client_id é longo (vem lacrado); nos tokens guardamos só o hash dele. */
export const clientHash = (clientId: string) => createHash('sha256').update(clientId).digest('base64url').slice(0, 22);

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', ...headers },
  });

export const oauthError = (error: string, description: string, status = 400) =>
  json({ error, error_description: description }, status);

/** Lê o corpo como formulário ou JSON (o padrão é formulário; alguns clientes mandam JSON). */
export async function readBody(request: Request): Promise<Record<string, string>> {
  const type = request.headers.get('content-type') ?? '';
  const text = await request.text();
  if (type.includes('application/json')) {
    try {
      const data = JSON.parse(text);
      return Object.fromEntries(Object.entries(data ?? {}).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
    } catch { return {}; }
  }
  return Object.fromEntries(new URLSearchParams(text));
}

export const corsPreflight = () => new Response(null, {
  status: 204,
  headers: {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Mcp-Protocol-Version, Mcp-Session-Id',
    'Access-Control-Max-Age': '86400',
  },
});

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** O pedido do Claude, lacrado para atravessar o formulário sem ser alterado. */
export type Pedido = { c: string; r: string; ch: string; s: string | null; n: string };


/** Devolve ao Claude o código com as credenciais do SUAP lacradas dentro. */
export function concluir(request: Request, p: Pedido, conta: { a: string; f?: string; u: string; m: 'senha' | 'suap'; p?: string; ttl?: number }) {
  const code = seal('code', { c: p.c, r: p.r, ch: p.ch, ...conta }, 300);
  const to = new URL(p.r);
  to.searchParams.set('code', code);
  if (p.s) to.searchParams.set('state', p.s);
  to.searchParams.set('iss', origin(request));
  return new Response(null, { status: 302, headers: { Location: to.toString(), 'Cache-Control': 'no-store' } });
}

