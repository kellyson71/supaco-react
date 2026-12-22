// Em aula ou de férias? Decide se a tela Hoje mostra o dia de aula ou o descanso até o próximo semestre.
import { useCalendario, useCurrentSubjects, useDisciplinas, usePeriod } from './data';
import { daysBetween, parseDay } from './dates';
import { fim, motivoFerias, seguinte, type Motivo } from './ferias';
import type { Periodo, Subject } from './suap';

export { fechada, passou, seguinte } from './ferias';

export type Ferias = {
  motivo: Motivo;
  /** Semestre dos resultados mostrados, e as matérias dele. */
  periodo: Periodo | undefined;
  subjects: Subject[] | undefined;
  /** Primeiro dia de férias e dia da volta, quando o calendário acadêmico diz. */
  desde: Date | null;
  volta: Date | null;
  /** Matérias do semestre que ainda não começou, se o SUAP já abriu. */
  novas: Subject[] | undefined;
  /** Nome do próximo semestre ("2027.1"). */
  proximo: string;
};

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
    novas: espera && atuais?.length ? atuais : undefined,
    proximo: (prox ?? current).label,
  };
}
