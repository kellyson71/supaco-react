// Responde pelo SIGAA os mesmos pedidos que lib/suap.ts responde pelo SUAP. Uma leitura completa atende a todos eles.
import { entrarPeloSigaa, session } from '../api';
import type { SigaaId } from '../instituicao';
import type { Aula, Cursada, Fonte, Frequencia, Parcial, Periodo, Requisitos, Subject, Turma } from '../suap';
import { buscarPaginas, SigaaError, type Paginas, type Passo } from './ponte';
import { frequenciaDe, montar, type Retrato } from './retrato';

/** São dezenas de páginas lidas a cada vez: de hora em hora basta, e o botão de atualizar pede na hora. */
const VALIDADE = 60 * 60_000, DIA = 24 * VALIDADE;
const chave = (user = session.user) => `supaco:sigaa:${user}`;
let lendo: Promise<Retrato> | null = null;
let vencido = false;

const guardado = (): Retrato | null => { try { const r = JSON.parse(localStorage.getItem(chave()) ?? 'null'); return r?.v === 2 ? r : null; } catch { return null; } };
const turmasGuardadas = (r: Retrato | null) => (r?.anteriores ?? []).map((a) => `${a.periodo} ${a.sigla}`);
/** As últimas páginas lidas, só na memória: servem para baixar a estrutura quando algo vem errado. */
let ultimas: Paginas | null = null;
const interpretar = (p: Paginas, fonte: SigaaId, antes: Retrato | null = null) => {
  ultimas = p;
  try { return montar(p, (s) => new DOMParser().parseFromString(s, 'text/html'), new Date(), antes, fonte); } catch (e) {
    console.error('SIGAA: página em formato desconhecido', e);
    throw new SigaaError('formato', 'O SIGAA respondeu, mas numa página que o Supaco ainda não sabe ler.');
  }
};

// Só um aviso por vez: a tela mostra que a sessão acabou enquanto os dados guardados continuam valendo
let problema: SigaaError | null = null;
const subs = new Set<() => void>();
const avisar = (e: SigaaError | null) => { problema = e; subs.forEach((f) => f()); };
export const problemaDoSigaa = { ler: () => problema, ouvir: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; } };

function retrato(): Promise<Retrato> {
  const atual = guardado();
  if (atual?.favorito) {
    if ((vencido || Date.now() - atual.em > DIA) && problema?.motivo !== 'favorito') avisar(new SigaaError('favorito', `Seus dados são de ${new Date(atual.em).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}. Para atualizar, abra o SIGAA e clique no favorito “Levar ao Supaco”.`));
    vencido = false;
    return Promise.resolve(atual);
  }
  if (atual && !vencido && Date.now() - atual.em < VALIDADE) return Promise.resolve(atual);
  const dono = session.user;
  lendo ??= buscarPaginas(session.fonte as SigaaId, undefined, turmasGuardadas(atual)).then((p) => interpretar(p, session.fonte as SigaaId, atual)).then((r) => {
    if (r.eu.identificacao !== dono) throw new SigaaError('login', 'O SIGAA está aberto na conta de outra pessoa.');
    localStorage.setItem(chave(), JSON.stringify(r));
    vencido = false;
    avisar(null);
    return r;
  }).catch((e: SigaaError) => {
    // Sem conseguir ler agora, vale o último retrato; só volta a tentar quando a pessoa pedir ou a hora passar
    vencido = false;
    avisar(e);
    if (!atual) throw e;
    const r = { ...atual, em: Date.now() - VALIDADE + 10 * 60_000 };
    if (session.user === dono) localStorage.setItem(chave(), JSON.stringify(r));
    return r;
  }).finally(() => { lendo = null; });
  return lendo;
}

/** Quando os dados na tela foram lidos no SIGAA. */
export const ultimaLeitura = () => guardado()?.em ?? null;
/** O próximo pedido lê o SIGAA de novo. */
export const vencer = () => { vencido = true; };

/** Primeira leitura: descobre quem é a pessoa e entra com a conta dela. */
export async function conectar(fonte: SigaaId, passo: (p: Passo) => void) {
  const r = interpretar(await buscarPaginas(fonte, passo), fonte);
  localStorage.setItem(chave(r.eu.identificacao), JSON.stringify(r));
  avisar(null);
  entrarPeloSigaa(r.eu.identificacao, fonte);
}

/** O que pedir ao favorito: as turmas fechadas que já estão guardadas não precisam ser lidas de novo. */
export const pedidoDoFavorito = (fonte: SigaaId) => { const jaLidas = session.fonte === fonte ? turmasGuardadas(guardado()) : []; return { anteriores: !jaLidas.length, jaLidas }; };
/** A última leitura foi de um favorito ou de uma extensão antiga, que não abre o semestre que acabou de fechar? */
export const leitorAntigo = () => { const r = guardado(); return !!r && (r.leitor ?? 1) < 2; };
/** Leitura que chegou pelo favorito: entra com a conta, ou atualiza a de quem já entrou. */
export function receber(p: Paginas, fonte: SigaaId) {
  const mesma = session.fonte === fonte, r = interpretar(p, fonte, mesma ? guardado() : null);
  localStorage.setItem(chave(r.eu.identificacao), JSON.stringify({ ...r, favorito: true }));
  vencido = false;
  avisar(null);
  if (!mesma || session.user !== r.eu.identificacao) entrarPeloSigaa(r.eu.identificacao, fonte);
}

/** Lê de novo e baixa só o esqueleto das páginas, para quem quiser ajudar a consertar a leitura. */
export async function baixarEstrutura(passo: (p: Passo) => void) {
  if (!ultimas && guardado()?.favorito) throw new SigaaError('favorito', 'Clique antes no favorito, lá no SIGAA, e depois volte aqui.');
  const { estrutura } = await import('./estrutura');
  const url = URL.createObjectURL(new Blob([estrutura(ultimas ?? await buscarPaginas(session.fonte as SigaaId, passo), (s) => new DOMParser().parseFromString(s, 'text/html'))], { type: 'text/plain' }));
  Object.assign(document.createElement('a'), { href: url, download: 'sigaa-estrutura.txt' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const de = <T>(f: (r: Retrato) => T) => async () => f(await retrato());
export const sigaa: Partial<Fonte> = {
  eu: de((r) => r.eu), aluno: de((r) => r.aluno), periodos: de((r) => r.periodos), avaliacoes: de((r) => r.avaliacoes), mensagens: async () => [], calendario: async (p: Periodo) => (await retrato()).calendarios[p.label] ?? null,
  requisitos: async (): Promise<Requisitos> => { const { requisitos } = await retrato(); if (!requisitos) throw new SigaaError('formato', 'O SIGAA não mostrou a carga horária do curso.'); return requisitos; },
  disciplinas: async (p: Periodo): Promise<Subject[]> => (await retrato()).materias[p.label] ?? [],
  historico: async (): Promise<Cursada[]> => (await retrato()).historico,
  parciais: async (): Promise<Record<string, Parcial[]>> => (await retrato()).parciais,
  aulas: async (ano: number, mes: number): Promise<Aula[]> => (await retrato()).aulas.filter((a) => a.data.startsWith(`${ano}-${String(mes).padStart(2, '0')}`)),
  turma: async (code: string): Promise<Turma> => (await retrato()).turmas[code] ?? { professores: [], colegas: [], materiais: [] },
  aulasDiario: async () => [],
  frequencia: async (p: Periodo): Promise<Frequencia> => frequenciaDe(await retrato(), p.label),
};
