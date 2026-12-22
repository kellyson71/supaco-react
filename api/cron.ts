// Função serverless (Vercel): confere o SUAP de quem ligou "avisar com o app fechado" e manda as novidades.
// Chamada pelo cron da Vercel (uma vez por dia no plano grátis) e pelo GitHub Actions (.github/workflows/conferir-suap.yml),
// que roda mais vezes. As duas provam que são o agendador com a CRON_SECRET.
import { detectar, retratoDe, type Retrato } from '../src/lib/novidades.js';
import { atualizarConta, contasParaConferir, inserir, limparUso, type Conta as ContaDb } from './_lib/db.js';
import { enviar } from './_lib/push.js';
import { seal, unseal } from './_lib/seal.js';
import { Conta, pair, refreshPair, SuapAuthError } from './_lib/suap.js';

const ANO = 365 * 24 * 3600;
const PRAZO_MS = 45_000;
const POR_VEZ = 4;

type Sessao = { u: string; f: string; p?: string };
export type Resultado = { matricula: string; novas: number; enviados: number; erro?: string };

/** Renova a sessão do servidor no SUAP; com a senha guardada, entra de novo se o refresh tiver vencido. */
async function abrir(s: Sessao): Promise<{ access: string; sessao: Sessao }> {
  try {
    const t = await refreshPair(s.f);
    return { access: t.access, sessao: { ...s, f: t.refresh ?? s.f } };
  } catch (e) {
    if (!(e instanceof SuapAuthError) || !s.p) throw e;
    const t = await pair(s.u, s.p);
    return { access: t.access, sessao: { ...s, f: t.refresh ?? s.f } };
  }
}

export async function conferir(c: ContaDb): Promise<Resultado> {
  const base = { matricula: c.matricula, novas: 0, enviados: 0 };
  const s = unseal<Sessao>('conta', c.sessao);
  if (!s || s.u !== c.matricula) {
    await atualizarConta(c.matricula, { erro: 'sessao' });
    return { ...base, erro: 'sessao' };
  }
  let aberta;
  try { aberta = await abrir(s); }
  catch (e) {
    // Senha trocada ou sessão vencida sem senha guardada: para de tentar até a pessoa ligar de novo
    if (e instanceof SuapAuthError) { await atualizarConta(c.matricula, { erro: 'sessao' }); return { ...base, erro: 'sessao' }; }
    return { ...base, erro: 'suap' };
  }
  const sessao = seal('conta', aberta.sessao, ANO);
  try {
    const suap = new Conta(aberta.access);
    const [periodo] = await suap.periodos();
    if (!periodo) { await atualizarConta(c.matricula, { sessao }); return base; }
    const [subjects, msgs] = await Promise.all([
      suap.disciplinas(periodo),
      suap.mensagens('nao_lidas').catch(() => undefined),
    ]);
    const prev = c.retrato as Retrato | null;
    const retrato = retratoDe(subjects, msgs, prev);
    // Primeira conferência: só guarda o retrato, sem inventar novidades
    const avisos = prev ? detectar(prev, subjects, msgs) : [];
    const novas = await inserir(c.matricula, avisos);
    const enviados = await enviar(c.matricula, novas).catch(() => 0);
    await atualizarConta(c.matricula, { sessao, retrato });
    return { ...base, novas: novas.length, enviados };
  } catch {
    // O SUAP falhou no meio: guarda a sessão renovada e tenta de novo na próxima rodada
    await atualizarConta(c.matricula, { sessao }).catch(() => {});
    return { ...base, erro: 'suap' };
  }
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 });
  const inicio = Date.now();
  const fila = await contasParaConferir(200);
  const resultados: Resultado[] = [];
  // Algumas contas por vez, até o prazo: as que sobrarem ficam para a próxima rodada (as mais antigas vão primeiro)
  while (fila.length && Date.now() - inicio < PRAZO_MS) {
    resultados.push(...await Promise.all(fila.splice(0, POR_VEZ).map(conferir)));
  }
  await limparUso().catch(() => { /* fica para a próxima rodada */ });
  const soma = (k: 'novas' | 'enviados') => resultados.reduce((a, r) => a + r[k], 0);
  return Response.json({
    conferidas: resultados.length, restantes: fila.length,
    novas: soma('novas'), enviados: soma('enviados'), erros: resultados.filter((r) => r.erro).length,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
