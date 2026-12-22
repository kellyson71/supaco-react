// De onde a pessoa é: IFRN (SUAP) ou UFERSA (SIGAA). Muda as regras de nota, a grade de horários e o nome do sistema nos textos.
import { onSessionChange, session } from './api';

export type Instituicao = {
  id: 'ifrn' | 'ufersa';
  sigla: string;
  sistema: string;
  site: string;
  /** Tudo na escala de 0 a 100 do app; a UFERSA usa de 0 a 10. */
  passa: number;
  minimoFinal: number;
  /** Peso de cada etapa, pelo número de etapas. */
  pesos: (etapas: number) => number[];
  /** Como a prova final entra na conta, dito para o aluno. */
  explicaFinal: string;
  /** A média depois da prova final já aprova? */
  final: (media: number, prova: number, trocandoEtapa: () => number) => boolean;
};

const IFRN: Instituicao = {
  id: 'ifrn', sigla: 'IFRN', sistema: 'SUAP', site: 'https://suap.ifrn.edu.br', passa: 60, minimoFinal: 20,
  pesos: (n) => ({ 1: [1], 2: [2, 3], 4: [2, 2, 3, 3] } as Record<number, number[]>)[n] ?? Array(n).fill(1),
  explicaFinal: 'A média final é a maior entre (média + final) ÷ 2 e a média trocando a pior etapa pela final.',
  final: (md, naf, trocando) => Math.max((md + naf) / 2, trocando()) >= 60,
};
/** Resolução CONSEPE/UFERSA nº 004/2018, artigos 11 a 16. */
const UFERSA: Instituicao = {
  id: 'ufersa', sigla: 'UFERSA', sistema: 'SIGAA', site: 'https://sigaa.ufersa.edu.br', passa: 70, minimoFinal: 35,
  pesos: (n) => Array(n).fill(1),
  explicaFinal: 'Na conta final, a média vale 6 e a prova vale 4: o resultado precisa chegar a 50.',
  final: (mp, af) => mp * 6 + af * 4 >= 500 - 1e-6,
};

export const instituicaoDe = (id: string | null): Instituicao => (id === 'ufersa' ? UFERSA : IFRN);
/** A instituição de quem está usando o app agora. */
export let inst: Instituicao = instituicaoDe(session.fonte);
export const ehSigaa = () => inst.sistema === 'SIGAA';
onSessionChange(() => { inst = instituicaoDe(session.fonte); });

/** Telas que dependem de serviços do IFRN ou de uma conta do SUAP no servidor. */
const SO_IFRN = /^\/(servidores|campus|mensagens|notificacoes|conector|diagnostico|admin|atividades|pessoal|calculadora|faltas)(\/|$)/;
export const temTela = (path: string) => !ehSigaa() || !SO_IFRN.test(path);
