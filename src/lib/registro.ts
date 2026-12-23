// Quando cada aula entrou no diário. O SUAP não informa a hora, mas numera os registros em sequência, para a instituição inteira:
// a maioria dos professores lança a aula no próprio dia, então esses números viram um calendário, e dele sai a época das outras.
// Tudo aqui é por baixo: o atraso (e o adiantamento) de verdade é igual ou maior.
import { parseDay } from './dates';
import type { Aula } from './suap';

export type Lancamento = {
  aula: Aula;
  /** O dia em que ela entrou no diário, o mais perto possível do dia da aula. */
  dia: string;
  /** Dias entre a aula e o registro: positivo se veio depois, negativo se veio antes de a aula acontecer. */
  atraso: number;
  /** Registros feitos em seguida, na mesma matéria, têm o mesmo lote. */
  lote: number;
  /** Entre que dias o registro foi feito. */
  de: string; ate: string;
};

export const entre = (a: string, b: string) => Math.round((parseDay(b)!.getTime() - parseDay(a)!.getTime()) / 86_400_000);
/** Dois registros da mesma matéria com até tantos números de distância saíram um atrás do outro: o SUAP faz uns 1.500 por dia. */
const VIZINHO = 20;
/** Com poucas aulas em dia, o calendário não é confiável. */
const MINIMO = 12;

/** `null` quando não dá para saber: SIGAA (que não numera), aula sem número ou poucos registros. */
export function lancamentos(aulas: Aula[], hoje: string): Lancamento[] | null {
  const l = [...aulas].sort((a, b) => a.id - b.id);
  if (l.some((a, i) => !a.id || a.id === l[i - 1]?.id || !parseDay(a.data))) return null;
  const ultimo = new Map<string, { id: number; lote: number }>(), lotes: Aula[][] = [];
  const doLote = l.map((a) => {
    const u = ultimo.get(a.disciplina), lote = u && a.id - u.id <= VIZINHO ? u.lote : lotes.push([]) - 1;
    lotes[lote].push(a);
    ultimo.set(a.disciplina, { id: a.id, lote });
    return lote;
  });
  // Os registros em dia são a maior fila em que o número e a data crescem juntos. Quem lançou vários dias de uma vez não conta
  const base = l.filter((a, i) => a.data <= hoje && lotes[doLote[i]].every((x) => x.data === a.data));
  const tam = base.map(() => 1), antes = base.map(() => -1);
  base.forEach((a, i) => { for (let j = 0; j < i; j++) if (base[j].data <= a.data && tam[j] + 1 > tam[i]) { tam[i] = tam[j] + 1; antes[i] = j; } });
  const fila: Aula[] = [];
  for (let i = tam.indexOf(Math.max(...tam)); i >= 0 && base[i]; i = antes[i]) fila.unshift(base[i]);
  if (fila.length < MINIMO) return null;
  return l.map((aula, i) => {
    const primeiro = lotes[doLote[i]][0].id;
    // O vizinho mais próximo pode ser uma aula lançada antes da hora ou com atraso, sozinha: vale o segundo, que é mais seguro
    const de = fila.filter((x) => x.id <= primeiro).slice(-2)[0]?.data ?? fila[0].data, ate = fila.filter((x) => x.id >= primeiro)[1]?.data ?? hoje;
    const dia = aula.data < de ? de : aula.data > ate ? ate : aula.data;
    return { aula, dia, atraso: entre(aula.data, dia), lote: doLote[i], de, ate };
  });
}
