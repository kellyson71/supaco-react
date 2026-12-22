import { useMemo } from 'react';
import { useAluno, useAulas, useHistorico, usePeriod, useRequisitos } from './data';
import { conquistas, type Conquista } from './conquistas';
import { escada } from './curso';
import { useAlbum } from './figurinhas';
import { MEMES } from './memes';
import { presenceByDay, streaks } from './semester';
import { memesOn, useVibe } from './vibe';

/** As conquistas da pessoa, ou undefined enquanto falta algum dado (para nada parecer perdido ou novo por engano). */
export function useConquistas(): Conquista[] | undefined {
  const vibe = useVibe();
  const { vistas } = useAlbum();
  const { current, periods } = usePeriod();
  const { data: cursadas } = useHistorico();
  const { data: req } = useRequisitos();
  const { data: aluno } = useAluno();
  const a1 = useAulas(current), a2 = useAulas(periods[1]);
  return useMemo(() => {
    const espera = (a: typeof a1) => !a.data && !a.error;
    if (!cursadas || !req || !periods.length || espera(a1) || (periods[1] && espera(a2))) return undefined;
    const e = escada(cursadas, periods, req, aluno);
    // As aulas dos semestres mais antigos não são baixadas: a sequência vale para os dois últimos
    const seq = Math.max(...[a1.data, a2.data].map((a) => (a ? streaks(presenceByDay(a)).best : 0)));
    const total = Object.keys(MEMES).length;
    return conquistas({
      cursadas, degraus: e.degraus.filter((d) => d.estado !== 'futuro'), sequencia: seq, curso: e.cumprida / e.total,
      album: memesOn(vibe) ? { n: vistas.filter((id) => id in MEMES).length, de: total } : undefined,
    });
  }, [cursadas, req, aluno, periods, a1.data, a2.data, a1.error, a2.error, vibe, vistas]);
}
