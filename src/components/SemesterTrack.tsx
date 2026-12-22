import { useMemo } from 'react';
import { m } from 'motion/react';
import { useAulas, useCalendario, useHolidays, usePeriod } from '../lib/data';
import { aulaMatchesSubject, type Parcial, type Subject } from '../lib/suap';
import { daysBetween, isoDay, parseDay } from '../lib/dates';
import { cx, EMPHASIZED } from './ui';

type Tick = { date: string; lessons: number; state: 'present' | 'absent' | 'next' };

const dm = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');

/**
 * O semestre da matéria numa linha: cada traço é um dia de aula, na posição da data. Presença sobe da linha, falta
 * desce (além da cor), e o que ainda vem fica apagado. As bandeiras são as avaliações, e "hoje" separa o que já foi.
 */
export function SemesterTrack({ s, parciais }: { s: Subject; parciais?: Parcial[] }) {
  const { period, current } = usePeriod();
  const { data: aulas } = useAulas(period);
  const { data: cal } = useCalendario(period);
  const { data: holidays } = useHolidays();
  const now = new Date();
  const today = isoDay(now);
  const isCurrent = period?.label === current?.label;

  const { ticks, from, to } = useMemo(() => {
    const byDay = new Map<string, Tick>();
    (aulas ?? []).filter((a) => aulaMatchesSubject(a, s)).forEach((a) => {
      const t = byDay.get(a.data) ?? { date: a.data, lessons: 0, state: 'present' as const };
      byDay.set(a.data, { date: a.data, lessons: t.lessons + a.qtd_aulas, state: a.faltas > 0 || t.state === 'absent' ? 'absent' : 'present' });
    });
    const start = parseDay(cal?.data_inicio) ?? parseDay([...byDay.keys()].sort()[0]);
    const end = parseDay(cal?.data_fim) ?? parseDay([...byDay.keys()].sort().pop());
    // Daqui até o fim do semestre, pelo horário da matéria, pulando feriados
    if (isCurrent && end) {
      const off = new Set(holidays?.map((h) => h.date));
      for (const d = parseDay(today)!; d <= end; d.setDate(d.getDate() + 1)) {
        const date = isoDay(d);
        const lessons = s.slots.filter((x) => x.day === d.getDay()).reduce((a, x) => a + x.lessons, 0);
        if (lessons && !byDay.has(date) && !off.has(date) && (!start || d >= start)) byDay.set(date, { date, lessons, state: 'next' });
      }
    }
    return { ticks: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)), from: start, to: end };
  }, [aulas, cal, holidays, s, isCurrent, today]);

  if (!from || !to || ticks.length < 2) return null;
  const span = Math.max(1, daysBetween(from, to));
  const x = (d: Date) => Math.max(0, Math.min(100, (daysBetween(from, d) / span) * 100));
  const max = Math.max(...ticks.map((t) => t.lessons));
  const count = (st: Tick['state']) => ticks.filter((t) => t.state === st).length;
  const [present, absent, next] = [count('present'), count('absent'), count('next')];
  const showNow = isCurrent && now >= from && now <= to;

  const flags = (parciais ?? []).filter((p) => p.etapa <= 4 && p.data)
    .map((p) => ({ p, d: parseDay(p.data)! })).filter(({ d }) => d && d >= from && d <= to).sort((a, b) => +a.d - +b.d);
  const stages = ([1, 2, 3, 4] as const).flatMap((n) => {
    const a = parseDay(cal?.[`data_inicio_etapa_${n}`]), b = parseDay(cal?.[`data_fim_etapa_${n}`]);
    return a && b && n <= s.stages ? [{ n, left: x(a), width: x(b) - x(a) }] : [];
  });

  const summary = [`${present} ${present === 1 ? 'dia' : 'dias'} com presença`, absent > 0 && `${absent} com falta`, next > 0 && `${next} por vir`].filter(Boolean).join(', ');

  return (
    <figure className="relative">
      <div className="relative h-[104px]" role="img" aria-label={`Semestre da matéria: ${summary}.`}>
        {/* Avaliações: cheia quando a nota já saiu, vazada quando ainda vem */}
        {flags.map(({ p, d }, i) => {
          const crowded = i > 0 && x(d) - x(flags[i - 1].d) < 7;
          return (
            <span key={`${p.etapa}${p.sigla}`} title={`${p.sigla} (${p.tipo}), N${p.etapa}, ${dm(d)}${p.nota !== null ? `: ${p.nota}` : ''}`} className="absolute top-0 bottom-[42px] w-px bg-current/45" style={{ left: `${x(d)}%` }}>
              <span className={cx('absolute top-0 left-0 rounded-r-[5px] px-1.5 text-[11px] leading-[18px] font-semibold whitespace-nowrap', p.nota !== null ? 'bg-current' : 'ring-1 ring-current ring-inset', crowded && 'max-sm:hidden')}>
                <span className={p.nota !== null ? 'text-[var(--track-bg)]' : undefined}>{p.sigla}</span>
              </span>
            </span>
          );
        })}
        <span className="absolute inset-x-0 bottom-[42px] h-px bg-current/40" />
        {ticks.map((t, i) => {
          const h = 12 + (t.lessons / max) * 20;
          return (
            <m.span key={t.date} title={`${dm(parseDay(t.date)!)}: ${t.state === 'next' ? 'aula prevista' : t.state === 'absent' ? 'falta' : 'presença'}`}
              initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.4, ease: EMPHASIZED, delay: 0.15 + i * 0.012 }}
              className={cx('absolute w-[clamp(3px,0.55%,7px)] -translate-x-1/2 rounded-full', t.state === 'absent' ? 'origin-top bg-error' : 'origin-bottom bg-current', t.state === 'next' && 'opacity-30')}
              style={{ left: `${x(parseDay(t.date)!)}%`, height: t.state === 'absent' ? 18 : h, bottom: t.state === 'absent' ? 22 : 45 }} />
          );
        })}
        {stages.map((e) => (
          <span key={e.n} className="absolute bottom-0 truncate border-l border-current/40 pl-1.5 text-xs leading-4 font-medium opacity-85" style={{ left: `${e.left}%`, width: `${e.width}%` }}>{e.n}ª etapa</span>
        ))}
        {showNow && (
          <span className="absolute top-6 bottom-[22px] z-10 w-0.5 -translate-x-1/2 rounded-full bg-current" style={{ left: `${x(now)}%` }}>
            <span className="absolute bottom-0 left-1.5 text-xs leading-4 font-semibold">hoje</span>
          </span>
        )}
      </div>
      <figcaption className="mt-3 text-sm font-medium opacity-90">{summary}</figcaption>
    </figure>
  );
}
