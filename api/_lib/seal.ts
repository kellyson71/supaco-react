// Lacre dos códigos e tokens do conector: o conteúdo vai cifrado (AES-256-GCM) dentro do próprio token.
// Assim o servidor não precisa de banco: quem guarda o token é o Claude, e só este servidor consegue abrir.
// Pense num envelope lacrado com cera: qualquer um carrega, só quem tem o sinete abre, e qualquer violação aparece.
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** Chave de 32 bytes derivada da MCP_SECRET do Vercel. Sem ela o conector não funciona. */
function key(): Buffer {
  const secret = process.env.MCP_SECRET;
  if (!secret || secret.length < 32) throw new Error('MCP_SECRET ausente ou curta (mínimo de 32 caracteres).');
  return createHash('sha256').update(secret).digest();
}

const b64url = (b: Buffer) => b.toString('base64url');

/**
 * Lacra `data` com um tipo (`kind`) e uma validade em segundos.
 * O tipo entra como dado autenticado: um código de autorização não serve como access token, e vice-versa.
 */
export function seal(kind: string, data: Record<string, unknown>, ttlSeconds: number): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  cipher.setAAD(Buffer.from(kind));
  const body = JSON.stringify({ ...data, exp: Math.floor(Date.now() / 1000) + ttlSeconds });
  const ct = Buffer.concat([cipher.update(body, 'utf8'), cipher.final()]);
  return b64url(Buffer.concat([iv, ct, cipher.getAuthTag()]));
}

/** Abre um lacre do tipo `kind`. Devolve null se foi alterado, é de outro tipo ou venceu. */
export function unseal<T extends Record<string, unknown>>(kind: string, token: unknown): (T & { exp: number }) | null {
  if (typeof token !== 'string' || token.length < 40 || token.length > 8192) return null;
  try {
    const raw = Buffer.from(token, 'base64url');
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(raw.length - 16);
    const ct = raw.subarray(12, raw.length - 16);
    const decipher = createDecipheriv('aes-256-gcm', key(), iv);
    decipher.setAAD(Buffer.from(kind));
    decipher.setAuthTag(tag);
    const data = JSON.parse(Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8'));
    if (typeof data?.exp !== 'number' || data.exp < Date.now() / 1000) return null;
    return data;
  } catch {
    return null;
  }
}

/** PKCE S256: confere se o verifier que o Claude mandou agora gera o challenge que ele mandou no começo. */
export function pkceMatches(verifier: unknown, challenge: string): boolean {
  if (typeof verifier !== 'string' || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  const a = Buffer.from(createHash('sha256').update(verifier).digest('base64url'));
  const b = Buffer.from(challenge);
  return a.length === b.length && timingSafeEqual(a, b);
}
