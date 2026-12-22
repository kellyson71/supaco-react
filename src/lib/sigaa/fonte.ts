// Responde pelo SIGAA os mesmos pedidos que lib/suap.ts responde pelo SUAP. Uma leitura completa atende a todos eles.
import { entrarPeloSigaa, session } from '../api';
import type { Aula, Cursada, Fonte, Frequencia, Parcial, Periodo, Requisitos, Subject, Turma } from '../suap';
import { buscarPaginas, SigaaError, type Paginas, type Passo } from './ponte';
import { montar, type Retrato } from './retrato';

/** São dezenas de páginas lidas a cada vez: de hora em hora basta, e o botão de atualizar pede na hora. */
const VALIDADE = 60 * 60_000;
const chave = (user = session.user) => `supaco:sigaa:${user}`;
let lendo: Promise<Retrato> | null = null;
let vencido = false;

const guardado = (): Retrato | null => { try { const r = JSON.parse(localStorage.getItem(chave()) ?? 'null'); return r?.v === 1 ? r : null; } catch { return null; } };
const interpretar = (p: Paginas) => {
  try { return montar(p, (s) => new DOMParser().parseFromString(s, 'text/html')); } catch (e) {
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
  if (atual && !vencido && Date.now() - atual.em < VALIDADE) return Promise.resolve(atual);
  const dono = session.user;
  lendo ??= buscarPaginas().then(interpretar).then((r) => {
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

/** O próximo pedido lê o SIGAA de novo. */
export const vencer = () => { vencido = true; };

/** Primeira leitura: descobre quem é a pessoa e entra com a conta dela. */
export async function conectar(fonte: 'ufersa', passo: (p: Passo) => void) {
  const r = interpretar(await buscarPaginas(passo));
  localStorage.setItem(chave(r.eu.identificacao), JSON.stringify(r));
  avisar(null);
  entrarPeloSigaa(r.eu.identificacao, fonte);
}

/** Lê de novo e baixa só o esqueleto das páginas, para quem quiser ajudar a consertar a leitura. */
export async function baixarEstrutura(passo: (p: Passo) => void) {
  const { estrutura } = await import('./estrutura');
  const url = URL.createObjectURL(new Blob([estrutura(await buscarPaginas(passo), (s) => new DOMParser().parseFromString(s, 'text/html'))], { type: 'text/plain' }));
  Object.assign(document.createElement('a'), { href: url, download: 'sigaa-estrutura.txt' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const de = <T>(f: (r: Retrato) => T) => async () => f(await retrato());
export const sigaa: Partial<Fonte> = {
  eu: de((r) => r.eu), aluno: de((r) => r.aluno), periodos: de((r) => r.periodos), avaliacoes: de((r) => r.avaliacoes), mensagens: async () => [], calendario: async () => null,
  requisitos: async (): Promise<Requisitos> => { const { requisitos } = await retrato(); if (!requisitos) throw new SigaaError('formato', 'O SIGAA não mostrou a carga horária do curso.'); return requisitos; },
  disciplinas: async (p: Periodo): Promise<Subject[]> => (await retrato()).materias[p.label] ?? [],
  historico: async (): Promise<Cursada[]> => (await retrato()).historico,
  parciais: async (): Promise<Record<string, Parcial[]>> => (await retrato()).parciais,
  aulas: async (ano: number, mes: number): Promise<Aula[]> => (await retrato()).aulas.filter((a) => a.data.startsWith(`${ano}-${String(mes).padStart(2, '0')}`)),
  turma: async (code: string): Promise<Turma> => (await retrato()).turmas[code] ?? { professores: [], colegas: [], materiais: [] },
  aulasDiario: async () => [],
  frequencia: async (p: Periodo): Promise<Frequencia> => {
    const r = await retrato(), l = r.periodos[0]?.label === p.label ? r.aulas : [], total = l.reduce((a, x) => a + x.qtd_aulas, 0), faltas = l.reduce((a, x) => a + x.faltas, 0);
    return { total_aulas: total, total_faltas: faltas, total_abonos: 0, percentual_frequencia: total ? Math.round((1 - faltas / total) * 1000) / 10 : 100 };
  },
};
