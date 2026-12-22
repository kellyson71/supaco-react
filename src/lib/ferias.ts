// Regras de férias, sem React: quando o semestre acabou, fechou antes da hora ou ainda não começou.
import { isoDay, parseDay } from './dates';
import { outlook } from './grades';
import type { Calendario, Periodo, Subject } from './suap';

/** `acabou`: o semestre terminou; `fechou`: ainda não terminou, mas toda matéria já tem resultado; `espera`: o novo período não começou. */
export type Motivo = 'acabou' | 'fechou' | 'espera';

export const seguinte = (p: Periodo): Periodo => {
  const [ano, periodo] = p.periodo === 1 ? [p.ano, 2] : [p.ano + 1, 1];
  return { ano, periodo, label: `${ano}.${periodo}` };
};

/** A matéria já tem resultado: pelo SUAP ou pela média com todas as etapas lançadas. */
export const fechada = (s: Subject) => /aprovad|reprovad|cancel|trancad|dispens|transferid/i.test(s.status) || ['passed', 'failed'].includes(outlook(s).kind);
export const passou = (s: Subject) => outlook(s).kind === 'passed' || /dispens/i.test(s.status);

/** Último dia do semestre: o fim das aulas ou o da prova final, o que vier depois. */
export const fim = (cal: Calendario | null | undefined) => {
  const dias = [cal?.data_fim, cal?.data_fim_prova_final].filter((d): d is string => !!d).sort();
  return parseDay(dias[dias.length - 1]);
};

/** `null` = em aula. */
export function motivoFerias(subjects: Subject[], cal: Calendario | null | undefined, now: Date): Motivo | null {
  const inicio = parseDay(cal?.data_inicio), acaba = fim(cal);
  if (acaba && isoDay(now) > isoDay(acaba)) return subjects.length ? 'acabou' : 'espera';
  if (!subjects.length || (inicio && isoDay(now) < isoDay(inicio))) return 'espera';
  return subjects.every(fechada) ? 'fechou' : null;
}
