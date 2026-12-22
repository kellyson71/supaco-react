// Função serverless (Vercel): notificações do Supaco, guardadas no Postgres por matrícula.
// Quem chama prova quem é com o próprio token do SUAP (Authorization: Bearer ...).
//
//   GET  /api/notificacoes?limite=20&antes=<id>   página da lista (da mais nova para a mais antiga)
//        &prefs=<versao>                          e as preferências, se forem mais novas que essa versão
//   GET  /api/notificacoes?op=config              chave pública do push e se o servidor confere o SUAP sozinho
//   POST /api/notificacoes                        grava novidades que o app viu {avisos: Aviso[]} e manda o push
//   POST /api/notificacoes?op=lidas               marca como lidas {ids?: number[]} (sem ids: todas)
//   POST /api/notificacoes?op=prefs               guarda as preferências que mudaram {base: versao, dados}
//   POST /api/notificacoes?op=inscrever           guarda a inscrição de push deste navegador
//   POST /api/notificacoes?op=desinscrever        apaga a inscrição {endpoint}
//   POST /api/notificacoes?op=conta               liga a conferência pelo servidor {password, manter, retrato}
//   POST /api/notificacoes?op=sair                desliga a conferência e apaga a sessão guardada
import { TIPOS, type Aviso, type Retrato } from '../src/lib/novidades.js';
import { validarPreferencias } from '../src/lib/preferencias.js';
import { desinscrever, inscrever, inserir, listar, marcarLidas, removerConta, salvarConta, salvarPreferencias, temConta } from './_lib/db.js';
import { autenticar, matriculaDe } from './_lib/quem.js';
import { chavePublica, enviar } from './_lib/push.js';
import { seal } from './_lib/seal.js';
import { pair, SuapAuthError } from './_lib/suap.js';

const noStore = { 'Cache-Control': 'no-store' };
const ok = (data: unknown, status = 200) => Response.json(data, { status, headers: noStore });
const bad = (detail: string, status = 400) => Response.json({ detail }, { status, headers: noStore });

/** Só o que vale um aviso no celular, decidido aqui e não por quem mandou. */
export const PUSH: ReadonlySet<string> = new Set(['nota', 'final', 'limite', 'situacao']);
const ANO = 365 * 24 * 3600;

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Confere cada novidade que o app mandou. O app só grava para a própria matrícula, mas nada entra sem forma certa. */
export function validar(raw: unknown): Aviso[] | null {
  if (!Array.isArray(raw) || raw.length > 40) return null;
  const out: Aviso[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    const tipo = str(r?.tipo, 20) as Aviso['tipo'];
    const titulo = str(r?.titulo, 160);
    const chave = str(r?.chave, 160);
    const link = str(r?.link, 200);
    if (!TIPOS.includes(tipo) || !titulo || !/^[a-z]+:\S/.test(chave)) return null;
    if (link && (!link.startsWith('/') || link.startsWith('//'))) return null;
    out.push({ tipo, titulo, corpo: str(r?.corpo, 300), link: link || '/notificacoes', chave, push: PUSH.has(tipo) });
  }
  return out;
}

/** Versão vinda de fora: inteiro que cabe na coluna, ou 0. */
const inteiro = (v: unknown) => { const n = Number(v); return Number.isInteger(n) && n > 0 && n < 2 ** 31 - 1 ? n : 0; };

async function body(request: Request): Promise<Record<string, unknown>> {
  try { const b = await request.json(); return b && typeof b === 'object' ? b : {}; } catch { return {}; }
}

export async function GET(request: Request) {
  const who = await autenticar(request);
  if (who instanceof Response) return who;
  const url = new URL(request.url);

  if (url.searchParams.get('op') === 'config') {
    return ok({ vapid: chavePublica(), conta: await temConta(who) });
  }

  const limite = Math.min(50, Math.max(1, Number(url.searchParams.get('limite')) || 20));
  const antes = Number(url.searchParams.get('antes')) || undefined;
  const versao = url.searchParams.get('prefs');
  const { itens, naoLidas, prefs } = await listar(who, limite + 1, antes, versao === null ? undefined : inteiro(versao));
  const pagina = itens.slice(0, limite);
  return ok({ itens: pagina, naoLidas, proximo: itens.length > limite ? pagina[pagina.length - 1].id : null, ...(versao === null ? {} : { prefs }) });
}

export async function POST(request: Request) {
  const who = await autenticar(request);
  if (who instanceof Response) return who;
  const op = new URL(request.url).searchParams.get('op') ?? '';
  const b = await body(request);

  switch (op) {
    case '': {
      const avisos = validar(b.avisos);
      if (!avisos) return bad('Novidades em formato inválido.');
      const novas = await inserir(who, avisos);
      const enviados = await enviar(who, novas, str(b.exceto, 1000) || null).catch(() => 0);
      return ok({ novas: novas.length, enviados });
    }
    case 'lidas': {
      const ids = Array.isArray(b.ids) ? b.ids.map(Number).filter(Number.isSafeInteger).slice(0, 200) : undefined;
      await marcarLidas(who, ids);
      return ok({ ok: true });
    }
    case 'prefs': {
      const dados = validarPreferencias(b.dados);
      if (!dados) return bad('Preferências em formato inválido.');
      return ok(await salvarPreferencias(who, dados, inteiro(b.base)));
    }
    case 'inscrever': {
      const sub = b as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
      const endpoint = str(sub.endpoint, 1000), p256dh = str(sub.keys?.p256dh, 200), auth = str(sub.keys?.auth, 100);
      if (!/^https:\/\//.test(endpoint) || !p256dh || !auth) return bad('Inscrição de push inválida.');
      await inscrever(who, { endpoint, p256dh, auth });
      return ok({ ok: true });
    }
    case 'desinscrever': {
      const endpoint = str(b.endpoint, 1000);
      if (endpoint) await desinscrever(who, endpoint);
      return ok({ ok: true });
    }
    case 'conta': {
      // O servidor abre a própria sessão no SUAP: usar o mesmo refresh token do app derrubaria a sessão
      // de um dos dois quando o SUAP trocasse o token.
      const password = typeof b.password === 'string' ? b.password : '';
      if (!password || password.length > 200) return bad('Informe a senha do SUAP.');
      let tokens;
      try { tokens = await pair(who, password); }
      catch (e) { return bad(e instanceof SuapAuthError ? 'Senha incorreta.' : 'O SUAP não respondeu. Tente de novo.', e instanceof SuapAuthError ? 400 : 503); }
      if (!tokens.refresh || (await matriculaDe(`Bearer ${tokens.access}`)) !== who) return bad('Não foi possível abrir a sessão no SUAP.', 503);
      const sessao = seal('conta', { u: who, f: tokens.refresh, ...(b.manter === true ? { p: password } : {}) }, ANO);
      const okRetrato = b.retrato && typeof b.retrato === 'object' && 'subjects' in (b.retrato as object) && JSON.stringify(b.retrato).length < 100_000;
      const retrato = okRetrato ? (b.retrato as Retrato) : null;
      await salvarConta(who, sessao, retrato);
      return ok({ conta: await temConta(who) });
    }
    case 'sair': {
      await removerConta(who);
      return ok({ conta: await temConta(who) });
    }
    default:
      return bad('Operação desconhecida.', 404);
  }
}
