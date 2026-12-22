// Junta os dados da retrospectiva do ano: os semestres letivos dele, as aulas, as frequências, os feriados e os professores.
import { useMemo } from 'react';
import { useAulas, useCalendario, useDisciplinas, useFrequencia, useHolidays, usePeriod, useTurmas } from './data';
import { session } from './api';
import { isoDay, parseDay } from './dates';
import { roteiro, type Cena } from './retro';
import { useFerias } from './season';

export function useRetro(now: Date): { ano: number | undefined; cenas: Cena[] | null | undefined } {
  const { current, periods } = usePeriod();
  const { data: cal } = useCalendario(current);
  const { data: atuais } = useDisciplinas(current);
  const ferias = useFerias(now);
  // O semestre que ainda não começou não tem o que contar: a história é a do ano anterior
  const inicio = parseDay(cal?.data_inicio);
  const espera = atuais?.length === 0 || (!!inicio && isoDay(now) < isoDay(inicio));
  const ano = (espera ? periods[1] : current)?.ano;
  const doAno = periods.filter((p) => p.ano === ano && !(espera && p === current)).sort((a, b) => a.periodo - b.periodo);
  const [p1, p2] = doAno;
  const s1 = useDisciplinas(p1), s2 = useDisciplinas(p2);
  const a1 = useAulas(p1), a2 = useAulas(p2);
  const f1 = useFrequencia(p1), f2 = useFrequencia(p2);
  const { data: feriados } = useHolidays();
  const codes = useMemo(() => [...(s1.data ?? []), ...(s2.data ?? [])].map((s) => s.code), [s1.data, s2.data]);
  const pronto = !!p1 && !!s1.data && (!p2 || !!s2.data);
  const { data: turmas } = useTurmas(pronto ? codes : undefined);

  const cenas = useMemo(() => {
    if (!ano || !pronto || a1.loading || (p2 && a2.loading)) return undefined;
    const semestres = [{ p: p1, s: s1, a: a1, f: f1 }, { p: p2, s: s2, a: a2, f: f2 }].filter((x) => x.p)
      .map(({ p, s, a, f }) => ({ label: p.label, subjects: s.data ?? [], aulas: a.data ?? [], freq: f.data }));
    return roteiro({
      ano, semestres, semente: `${session.user}:${ano}`, feriados: feriados?.filter((h) => h.date.startsWith(String(ano))) ?? [], ferias: !!ferias,
      professores: Object.fromEntries(Object.entries(turmas ?? {}).map(([code, t]) => [code, t.professores.map(({ nome, foto }) => ({ nome, foto }))])),
    });
  }, [ano, pronto, s1.data, s2.data, a1.data, a2.data, a1.loading, a2.loading, f1.data, f2.data, feriados, turmas, !!ferias]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ano, cenas };
}
