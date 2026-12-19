// Quem está chamando: a pessoa prova quem é com o próprio token do SUAP, e a função pergunta ao SUAP de quem ele é.
import { SUAP } from './suap.js';

const cache = new Map<string, { matricula: string; until: number }>();

/** Matrícula dona do token, ou null se o SUAP recusou. Lança erro se o SUAP não respondeu. */
export async function matriculaDe(auth: string): Promise<string | null> {
  const hit = cache.get(auth);
  if (hit && hit.until > Date.now()) return hit.matricula;
  const r = await fetch(`${SUAP}/api/rh/eu/`, { headers: { Accept: 'application/json', Authorization: auth }, signal: AbortSignal.timeout(10_000) });
  if (r.status === 401 || r.status === 403) return null;
  if (!r.ok) throw new Error('SUAP indisponível');
  const eu = (await r.json()) as { identificacao?: string; matricula?: string };
  const matricula = String(eu.identificacao ?? eu.matricula ?? '').trim();
  if (!matricula) return null;
  if (cache.size > 200) cache.clear();
  cache.set(auth, { matricula, until: Date.now() + 5 * 60_000 });
  return matricula;
}

/** A matrícula de quem chamou, ou a resposta de erro pronta. */
export async function autenticar(request: Request): Promise<string | Response> {
  const auth = request.headers.get('authorization') ?? '';
  if (!/^Bearer [\w.-]+$/.test(auth)) return Response.json({ detail: 'Unauthorized' }, { status: 401 });
  try {
    return (await matriculaDe(auth)) ?? Response.json({ detail: 'Unauthorized' }, { status: 401 });
  } catch {
    return Response.json({ detail: 'Não foi possível conferir a sessão no SUAP. Tente novamente.' }, { status: 503 });
  }
}
