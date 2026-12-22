// De onde a pessoa é: IFRN (SUAP), UFRN ou UFERSA (SIGAA). Muda as regras de nota, a grade de horários e o nome do sistema nos textos.
import { onSessionChange, session } from './api';

export type SigaaId = 'ufrn' | 'ufersa';
export type Instituicao = {
  id: 'ifrn' | SigaaId;
  sigla: string;
  /** "no IFRN", "na UFERSA". */
  em: string;
  /** Média para passar, escrita como a instituição escreve. */
  media: string;
  minutosAula: number;
  sistema: string;
  site: string;
  /** Tudo na escala de 0 a 100 do app; as universidades usam de 0 a 10. */
  passa: number;
  minimoFinal: number;
  /** Nota mínima em cada unidade para passar direto; 0 se só a média conta. */
  minimoUnidade: number;
  /** Como a instituição chama a última prova. */
  prova: string;
  /** Peso de cada etapa, pelo número de etapas. */
  pesos: (etapas: number) => number[];
  /** Como a prova final entra na conta, dito para o aluno. */
  explicaFinal: string;
  /** A média depois da prova final já aprova? */
  final: (media: number, prova: number, trocandoEtapa: () => number) => boolean;
};

const IFRN: Instituicao = {
  id: 'ifrn', sigla: 'IFRN', em: 'no IFRN', media: '60', minutosAula: 45, sistema: 'SUAP', site: 'https://suap.ifrn.edu.br', passa: 60, minimoFinal: 20, minimoUnidade: 0, prova: 'prova final',
  pesos: (n) => ({ 1: [1], 2: [2, 3], 4: [2, 2, 3, 3] } as Record<number, number[]>)[n] ?? Array(n).fill(1),
  explicaFinal: 'A média final é a maior entre (média + final) ÷ 2 e a média trocando a pior etapa pela final.',
  final: (md, naf, trocando) => Math.max((md + naf) / 2, trocando()) >= 60,
};
/** Resolução CONSEPE/UFERSA nº 004/2018, artigos 11 a 16. */
const UFERSA: Instituicao = {
  id: 'ufersa', sigla: 'UFERSA', em: 'na UFERSA', media: '7,0', minutosAula: 55, sistema: 'SIGAA', site: 'https://sigaa.ufersa.edu.br', passa: 70, minimoFinal: 35, minimoUnidade: 0, prova: 'prova final',
  pesos: (n) => Array(n).fill(1),
  explicaFinal: 'Na conta final, a média vale 6 e a prova vale 4: o resultado precisa chegar a 50.',
  final: (mp, af) => mp * 6 + af * 4 >= 500 - 1e-6,
};

/** Regulamento dos Cursos de Graduação da UFRN (Resolução nº 016/2023-CONSEPE), artigos 102 a 117. */
const UFRN: Instituicao = {
  id: 'ufrn', sigla: 'UFRN', em: 'na UFRN', media: '6,0', minutosAula: 50, sistema: 'SIGAA', site: 'https://sigaa.ufrn.br', passa: 60, minimoFinal: 30, minimoUnidade: 40, prova: 'reposição',
  pesos: (n) => Array(n).fill(1),
  explicaFinal: 'A reposição substitui a sua menor unidade. Precisa de pelo menos 40 nela, e a média nova tem que chegar a 50.',
  final: (_mp, rep, trocando) => rep >= 40 && trocando() >= 50 - 1e-6,
};
export const UNIVERSIDADES = [UFRN, UFERSA];

export const instituicaoDe = (id: string | null): Instituicao => UNIVERSIDADES.find((u) => u.id === id) ?? IFRN;
/** A última prova com inicial maiúscula, para títulos. */
export const nomeDaProva = () => inst.prova[0].toUpperCase() + inst.prova.slice(1);
/** A instituição de quem está usando o app agora. */
export let inst: Instituicao = instituicaoDe(session.fonte);
export const ehSigaa = () => inst.sistema === 'SIGAA';
onSessionChange(() => { inst = instituicaoDe(session.fonte); });

/** Telas que dependem de serviços do IFRN ou de uma conta do SUAP no servidor. */
const SO_IFRN = /^\/(servidores|campus|mensagens|notificacoes|conector|diagnostico|admin|atividades|pessoal|calculadora|faltas)(\/|$)/;
export const temTela = (path: string) => !ehSigaa() || !SO_IFRN.test(path);
