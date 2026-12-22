// Em aula ou de férias? Decide se a tela Hoje mostra o dia de aula ou o descanso até o próximo semestre.
import { useCalendario, useCurrentSubjects, useDisciplinas, usePeriod } from './data';
import { daysBetween, isoDay, parseDay } from './dates';
import { outlook } from './grades';
import type { Calendario, Periodo, Subject } from './suap';

export type Ferias = {
  /** `acabou`: o semestre terminou; `fechou`: ainda não terminou, mas toda matéria já tem resultado; `espera`: o novo período não começou. */
  motivo: 'acabou' | 'fechou' | 'espera';
  /** Semestre dos resultados mostrados, e as matérias dele. */
  periodo: Periodo | undefined;
  subjects: Subject[] | undefined;
  /** Primeiro dia de férias e dia da volta, quando o calendário acadêmico diz. */
  desde: Date | null;
  volta: Date | null;
  /** Nome do próximo semestre ("2027.1"). */
  proximo: string;
};

export const seguinte = (p: Periodo): Periodo => {
  const [ano, periodo] = p.periodo === 1 ? [p.ano, 2] : [p.ano + 1, 1];
  return { ano, periodo, label: `${ano}.${periodo}` };
};

/** A matéria já tem resultado: pelo SUAP ou pela média com todas as etapas lançadas. */
export const fechada = (s: Subject) => /aprovad|reprovad|cancel|trancad|dispens|transferid/i.test(s.status) || ['passed', 'failed'].includes(outlook(s).kind);
export const passou = (s: Subject) => outlook(s).kind === 'passed' || /dispens/i.test(s.status);

/** Último dia do semestre: o fim das aulas ou o da prova final, o que vier depois. */
const fim = (cal: Calendario | null | undefined) => {
  const dias = [cal?.data_fim, cal?.data_fim_prova_final].filter((d): d is string => !!d).sort();
  return parseDay(dias[dias.length - 1]);
};

/** `null` = em aula. */
export function motivoFerias(subjects: Subject[], cal: Calendario | null | undefined, now: Date): Ferias['motivo'] | null {
  const inicio = parseDay(cal?.data_inicio), acaba = fim(cal);
  if (acaba && isoDay(now) > isoDay(acaba)) return subjects.length ? 'acabou' : 'espera';
  if (!subjects.length || (inicio && isoDay(now) < isoDay(inicio))) return 'espera';
  return subjects.every(fechada) ? 'fechou' : null;
}

/** Férias de agora, ou null durante as aulas (e enquanto os dados não chegam). */
export function useFerias(now: Date): Ferias | null {
  const { current, periods } = usePeriod();
  const { data: atuais } = useCurrentSubjects();
  const { data: cal } = useCalendario(current);
  const motivo = atuais && current ? motivoFerias(atuais, cal, now) : null;

  const espera = motivo === 'espera';
  const anterior = espera ? periods[1] : undefined;
  const { data: passadas } = useDisciplinas(anterior);
  const { data: calPassado } = useCalendario(anterior);
  // Já em férias, vale perguntar se o SUAP publicou o calendário do próximo semestre
  const prox = motivo && current && !espera ? seguinte(current) : undefined;
  const { data: calProx } = useCalendario(prox);
  if (!motivo || !current) return null;

  const ultimo = fim(espera ? calPassado : cal);
  const volta = parseDay((espera ? cal : calProx)?.data_inicio);
  const desde = ultimo && motivo !== 'fechou' ? new Date(ultimo.getFullYear(), ultimo.getMonth(), ultimo.getDate() + 1) : null;
  return {
    motivo,
    periodo: espera ? anterior : current,
    subjects: espera ? passadas : atuais,
    desde,
    volta: volta && daysBetween(now, volta) > 0 ? volta : null,
    proximo: (prox ?? current).label,
  };
}
