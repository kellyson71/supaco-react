import { inst } from '../lib/instituicao';
import { useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { useCalendario, useDisciplinas, usePeriod, useTurma } from '../lib/data';
import { classesOn, formatDuration, nowMin, toMin, WEEKDAYS, WEEKDAYS_SHORT, type ClassItem } from '../lib/schedule';
import { useNow } from '../lib/hooks';
import { shortName, subjectTone, type Subject } from '../lib/suap';
import { TONES, toneFor, type Tone } from '../lib/tones';
import { downloadIcs } from '../lib/ics';
import { contarAcao } from '../lib/uso';
import { parseDay, time } from '../lib/dates';
import { Button, Card, cx, EMPHASIZED, Empty, ErrorNote, Icon, IconButton, SectionHeader, Skeleton, spring, Tap, TopTitle } from '../components/ui';
import { Fill } from '../components/Fill';
import { PeriodSelect } from '../components/PeriodSelect';
import { ShiftNotice } from '../components/ShiftNotice';

type Day = { d: number; items: ClassItem[] };
type ToneOf = (code: string) => Tone;

export function Schedule() {
  const now = useNow();
  const { period, current } = usePeriod();
  const { data, error, loading, refresh } = useDisciplinas(period);
  const { data: cal } = useCalendario(period);
  const isCurrent = period?.label === current?.label;
  const today = now.getDay();
  /** Matéria em destaque na semana: a que está sob o ponteiro ou a que foi tocada na lista. */
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);

  const days = [1, 2, 3, 4, 5, 6].map((d) => ({ d, items: data ? classesOn(data, d) : [] }))
    .filter(({ d, items }) => d <= 5 || items.length > 0);
  const [sel, setSel] = useState(() => String(today >= 1 && today <= 6 ? today : 1));
  const selected = days.find((x) => String(x.d) === sel) ?? days[0];
  const toneOf: ToneOf = (code) => { const s = data?.find((x) => x.code === code); return s ? subjectTone(s) : toneFor(code); };
  const empty = data && days.every((x) => !x.items.length);
  const totalLessons = days.reduce((a, x) => a + x.items.reduce((b, c) => b + c.lessons, 0), 0);

  const exportIcs = () => {
    if (!data) return;
    const end = parseDay(cal?.data_fim) ?? new Date(now.getTime() + 20 * 7 * 86_400_000);
    contarAcao('agenda-exportada');
    downloadIcs(data, end);
  };

  return (
    <>
      <TopTitle title="Horário" sub={data && !empty ? `${totalLessons} aulas por semana` : 'Sua semana de aulas'}
        right={<>
          <PeriodSelect />
          {isCurrent && data && !empty && <IconButton icon="query_stats" variant="tonal" label="Raio-x da semana" to="/semestre" />}
          {data && !empty && (
            <>
              <span className="md:hidden"><IconButton icon="calendar_add_on" variant="tonal" label="Exportar para a agenda do celular" onClick={exportIcs} /></span>
              <span className="max-md:hidden"><Button variant="tonal" icon="calendar_add_on" onClick={exportIcs}>Exportar para agenda</Button></span>
            </>
          )}
        </>} />
      {isCurrent && <ShiftNotice all />}
      {error && !data && <ErrorNote error={error} onRetry={refresh} />}
      {loading && <Skeleton className="h-96" />}
      {empty && <Card className="rounded-2xl"><Empty icon="calendar_view_week" title="Sem horários cadastrados">O {inst.sistema} não informou horários de aula para este período.</Empty></Card>}

      {data && !empty && (
        <>
          <div className="lg:hidden">
            <WeekStrip days={days} sel={String(selected.d)} onSel={setSel} today={isCurrent ? today : -1} now={now} toneOf={toneOf} />
            <AnimatePresence mode="wait" initial={false}>
              <m.div key={selected.d} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22, ease: EMPHASIZED }}>
                <DayTimeline day={selected} isToday={isCurrent && selected.d === today} now={now} toneOf={toneOf} />
              </m.div>
            </AnimatePresence>
          </div>
          <WeekGrid days={days} now={now} showNow={isCurrent} toneOf={toneOf} focus={hover ?? pinned} onHover={setHover} />
          <WeekSubjects subjects={data} pinned={pinned} onPin={setPinned} onHover={setHover} />
        </>
      )}
    </>
  );
}

const isLive = (c: ClassItem, now: Date) => toMin(c.start) <= nowMin(now) && nowMin(now) < toMin(c.end);
const progressOf = (c: ClassItem, now: Date) => (nowMin(now) - toMin(c.start)) / (toMin(c.end) - toMin(c.start));
/** Dia do mês de cada dia desta semana (só faz sentido no período atual). */
const dateOf = (d: number, now: Date) => { const x = new Date(now); x.setDate(now.getDate() + (d - now.getDay())); return x.getDate(); };

/** Primeira e última hora com aula na semana, em minutos. */
function bounds(days: Day[]) {
  const all = days.flatMap((x) => x.items);
  return { from: Math.min(...all.map((c) => toMin(c.start))), to: Math.max(...all.map((c) => toMin(c.end))) };
}

/** A semana inteira em miniatura: cada dia mostra as aulas na altura e na duração em que acontecem. */
function WeekStrip({ days, sel, onSel, today, now, toneOf }: { days: Day[]; sel: string; onSel: (d: string) => void; today: number; now: Date; toneOf: ToneOf }) {
  const { from, to } = bounds(days);
  const pct = (min: number) => `${((min - from) / (to - from)) * 100}%`;
  return (
    <div role="tablist" aria-label="Dia da semana" className="mb-6 grid gap-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
      {days.map(({ d, items }) => {
        const on = String(d) === sel;
        return (
          <button key={d} role="tab" aria-selected={on} aria-label={`${WEEKDAYS[d]}${d === today ? ', hoje' : ''}, ${items.length} ${items.length === 1 ? 'matéria' : 'matérias'}`} onClick={() => onSel(String(d))}
            className="state relative flex flex-col items-center gap-1.5 rounded-xl px-1.5 pt-2.5 pb-2">
            {on && <m.span layoutId="week-day" transition={spring} className="absolute inset-0 -z-10 rounded-xl bg-surface-container-highest" />}
            <span className={cx('text-xs font-medium', on ? 'text-on-surface' : 'text-on-surface-variant')}>{WEEKDAYS_SHORT[d]}</span>
            {today >= 0 && <span className={cx('flex h-8 min-w-8 items-center justify-center rounded-full text-lg font-semibold tabular', d === today ? 'bg-primary text-on-primary' : 'text-on-surface')}>{dateOf(d, now)}</span>}
            <span className="relative mt-1 h-20 w-full" aria-hidden>
              {items.map((c) => (
                <span key={c.code + c.start} className={cx('absolute inset-x-0 rounded-[5px] transition-opacity', TONES[toneOf(c.code)].color, !on && 'opacity-55')}
                  style={{ top: pct(toMin(c.start)), height: `calc(${((toMin(c.end) - toMin(c.start)) / (to - from)) * 100}% - 2px)` }} />
              ))}
              {!items.length && <span className="absolute inset-x-0 top-1/2 mx-auto h-0.5 w-4 rounded-full bg-outline-variant" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** As aulas de um dia na proporção do tempo, com os intervalos entre elas e o que está rolando agora. */
function DayTimeline({ day, isToday, now, toneOf }: { day: Day; isToday: boolean; now: Date; toneOf: ToneOf }) {
  const { d, items } = day;
  if (!items.length) return <Card className="rounded-2xl"><Empty icon="weekend" title={`${WEEKDAYS[d]} livre`}>Nenhuma aula nesse dia.</Empty></Card>;
  const lessons = items.reduce((a, c) => a + c.lessons, 0);
  return (
    <>
      <h2 className="text-[26px] leading-8 font-semibold tracking-tight">{WEEKDAYS[d]}{isToday && <span className="text-primary">, hoje</span>}</h2>
      <p className="mt-0.5 mb-4 text-[15px] text-on-surface-variant tabular">{lessons} aulas, das {items[0].start} às {items[items.length - 1].end}</p>
      <ol className="flex flex-col">
        {items.map((c, i) => {
          const gap = i > 0 ? toMin(c.start) - toMin(items[i - 1].end) : 0;
          return (
            <li key={c.code + c.start}>
              {gap >= 10 && (
                <p className={cx('grid grid-cols-[3.25rem_minmax(0,1fr)] items-center gap-3 text-[13px] text-on-surface-variant', gap > 30 ? 'py-5' : 'py-2')}>
                  <span />
                  <span className="pl-4">{gap <= 30 ? 'intervalo' : 'janela'} de {formatDuration(gap)}</span>
                </p>
              )}
              {gap > 0 && gap < 10 && <span className="block h-2" />}
              <ClassRow c={c} tone={toneOf(c.code)} now={isToday ? now : null} />
            </li>
          );
        })}
      </ol>
    </>
  );
}

function ClassRow({ c, tone, now }: { c: ClassItem; tone: Tone; now: Date | null }) {
  const t = TONES[tone];
  const { data: turma } = useTurma(c.code);
  const prof = turma?.professores[0];
  const mm = now ? nowMin(now) : -1;
  const live = now ? isLive(c, now) : false;
  const past = mm >= 0 && toMin(c.end) <= mm;
  // Aula mais longa ocupa mais altura, até um teto para não empurrar as outras para fora da tela
  const minHeight = Math.min(190, Math.max(84, (toMin(c.end) - toMin(c.start)) * 1.1));
  return (
    <div className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-3">
      <div className={cx('flex flex-col justify-between py-3 text-right leading-tight tabular', past && 'opacity-60')}>
        <p className={cx('text-base font-semibold', live && 'text-primary')}>{c.start}</p>
        <p className="text-[13px] text-on-surface-variant">{c.end}</p>
      </div>
      <Tap to={`/disciplinas/${c.code}`} className={cx('flex h-full flex-col rounded-xl px-4 py-3.5', past ? 'bg-surface-container text-on-surface-variant' : cx(t.container, t.onContainer))}>
        {live && now && <Fill value={progressOf(c, now)} />}
        <div className="relative flex flex-1 flex-col" style={{ minHeight: minHeight - 28 }}>
          <p className="text-lg leading-6 font-semibold text-balance">{c.subject}</p>
          {live && <p className="mt-1 flex items-center gap-1.5 text-sm font-medium"><span className="size-2 animate-pulse rounded-full bg-current" />agora, faltam {formatDuration(toMin(c.end) - mm)}</p>}
          <p className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-0.5 pt-3 text-sm font-medium opacity-90">
            {c.room && <span className="flex items-center gap-1"><Icon name="location_on" size={17} fill />{c.room}</span>}
            {prof && <span className="flex items-center gap-1"><Icon name="person" size={17} fill />{shortName(prof.nome)}</span>}
          </p>
        </div>
      </Tap>
    </div>
  );
}

function WeekGrid({ days, now, showNow, toneOf, focus, onHover }: { days: Day[]; now: Date; showNow: boolean; toneOf: ToneOf; focus: string | null; onHover: (code: string | null) => void }) {
  const b = bounds(days);
  const start = Math.floor(b.from / 60) * 60;
  const end = Math.ceil(b.to / 60) * 60;
  // Semana de um turno só ganha altura para respirar; a que vai de manhã à noite fica mais compacta
  const scale = Math.max(1.15, Math.min(1.9, 580 / (end - start)));
  const y = (min: number) => (min - start) * scale;
  const hours = Array.from({ length: (end - start) / 60 + 1 }, (_, i) => start + i * 60);
  const today = now.getDay();
  const mm = nowMin(now);
  const inRange = showNow && mm >= start && mm <= end && days.some((x) => x.d === today);
  const cols = `3.25rem repeat(${days.length}, minmax(0, 1fr))`;

  return (
    <div className="hidden lg:block">
      <div className="grid gap-2" style={{ gridTemplateColumns: cols }}>
        <div />
        {days.map(({ d, items }) => {
          const on = showNow && d === today;
          return (
            <div key={d} className={cx('flex items-end gap-3 rounded-t-xl px-3.5 pt-3.5 pb-3', on && 'bg-surface-container')}>
              {showNow && <span className={cx('num text-[40px]', on ? 'text-primary' : d < today && 'text-on-surface-variant')}>{dateOf(d, now)}</span>}
              <span className="leading-tight">
                <span className="block text-[15px] font-semibold">{WEEKDAYS[d]}</span>
                <span className="block text-[13px] text-on-surface-variant">{items.length ? `${items.reduce((a, c) => a + c.lessons, 0)} aulas` : 'livre'}</span>
              </span>
            </div>
          );
        })}
      </div>
      <div className="relative grid gap-2" style={{ gridTemplateColumns: cols, height: y(end) + 14 }}>
        {/* A coluna de hoje desce até o fim da grade */}
        <div />
        {days.map(({ d }) => <div key={d} className={cx('rounded-b-xl', showNow && d === today && 'bg-surface-container')} />)}
        {hours.map((h) => (
          <div key={h} className="pointer-events-none absolute right-0 left-[3.25rem] border-t border-outline-variant/40" style={{ top: y(h) }}>
            {/* A hora cede o lugar à etiqueta de agora quando as duas se encostam */}
            <span className={cx('absolute -top-2.5 right-full mr-2.5 text-xs font-medium text-on-surface-variant tabular', inRange && Math.abs(y(h) - y(mm)) < 20 && 'invisible')}>{h / 60}h</span>
          </div>
        ))}
        <div className="absolute inset-0 grid gap-2" style={{ gridTemplateColumns: cols }}>
          <div />
          {days.map(({ d, items }) => (
            <div key={d} className="relative">
              {items.map((c, i) => {
                const t = TONES[toneOf(c.code)];
                const live = showNow && d === today && isLive(c, now);
                const min = toMin(c.end) - toMin(c.start);
                const gap = i > 0 ? toMin(c.start) - toMin(items[i - 1].end) : 0;
                return (
                  <div key={c.code + c.start}>
                    {gap >= 60 && <p className="absolute inset-x-0 text-center text-xs text-on-surface-variant" style={{ top: y(toMin(c.start) - gap / 2) - 8 }}>{formatDuration(gap)} livre</p>}
                    <m.div className="absolute inset-x-1" onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(c.code)} onPointerLeave={() => onHover(null)}
                      initial={{ opacity: 0, y: 16 }} animate={{ opacity: focus && focus !== c.code ? 0.28 : 1, y: 0 }} transition={{ ...spring, delay: focus ? 0 : 0.02 * (d * 2 + i) }}
                      style={{ top: y(toMin(c.start)) + 1, height: min * scale - 2 }}>
                      <Tap to={`/disciplinas/${c.code}`} className={cx('flex h-full flex-col rounded-lg p-3', live ? cx(t.color, t.on) : cx(t.container, t.onContainer))}>
                        {live && <Fill value={progressOf(c, now)} dir="down" />}
                        <p className="relative text-xs font-semibold tabular">{c.start} às {c.end}</p>
                        <p className={cx('relative mt-0.5 text-[17px] leading-[1.2] font-semibold', min < 90 ? 'line-clamp-1' : 'line-clamp-3')}>{c.subject}</p>
                        {c.room && min >= 60 && <p className="relative mt-auto flex items-center gap-1 truncate pt-1 text-[13px] font-medium opacity-90"><Icon name="location_on" size={16} fill />{c.room}</p>}
                      </Tap>
                    </m.div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {inRange && (
          <div className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: y(mm) }} aria-hidden>
            <span className="absolute right-[calc(100%-3.1rem)] rounded-full bg-error px-1.5 py-0.5 text-[11px] font-semibold text-on-error tabular">{time(now)}</span>
            <span className="absolute right-0 left-[3.25rem] h-px bg-error/60" />
          </div>
        )}
      </div>
    </div>
  );
}

/** As matérias da semana, da que tem mais aulas para a que tem menos; tocar numa destaca as aulas dela na grade. */
function WeekSubjects({ subjects, pinned, onPin, onHover }: { subjects: Subject[]; pinned: string | null; onPin: (code: string | null) => void; onHover: (code: string | null) => void }) {
  const rows = subjects.map((s) => ({ s, n: s.slots.reduce((a, x) => a + x.lessons, 0) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  return (
    <section className="mt-10 max-lg:hidden">
      <SectionHeader title="Matérias da semana" action={pinned ? <Button variant="text" size="sm" icon="close" onClick={() => onPin(null)}>Mostrar todas</Button> : <span className="text-sm text-on-surface-variant">Toque para destacar na grade</span>} />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2">
        {rows.map(({ s, n }) => <WeekSubject key={s.code} s={s} n={n} on={pinned === s.code} onPin={() => onPin(pinned === s.code ? null : s.code)} onHover={onHover} />)}
      </div>
    </section>
  );
}

function WeekSubject({ s, n, on, onPin, onHover }: { s: Subject; n: number; on: boolean; onPin: () => void; onHover: (code: string | null) => void }) {
  const t = TONES[subjectTone(s)];
  const { data: turma } = useTurma(s.code);
  const prof = turma?.professores[0];
  const days = [...new Set(s.slots.map((x) => x.day))].sort().map((d) => WEEKDAYS_SHORT[d].toLowerCase()).join(', ');
  return (
    <button aria-pressed={on} onClick={onPin} onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(s.code)} onPointerLeave={() => onHover(null)}
      className={cx('state flex flex-col items-start rounded-xl p-4 text-left transition-colors', on ? cx(t.container, t.onContainer) : 'bg-surface-container')}>
      {/* Um traço por aula na semana */}
      <span className="mb-3 flex gap-1" aria-hidden>{Array.from({ length: n }, (_, i) => <span key={i} className={cx('h-1.5 w-4 rounded-full', t.color)} />)}</span>
      <span className="leading-snug font-semibold">{s.name}</span>
      <span className={cx('mt-1 text-[13px]', on ? 'opacity-90' : 'text-on-surface-variant')}>{n} aulas, {days}{prof && <><br />{shortName(prof.nome)}</>}</span>
    </button>
  );
}
