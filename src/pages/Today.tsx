import { inst } from '../lib/instituicao';
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { useAulas, useAvaliacoes, useCalendario, useCampus, useCurrentSubjects, useEu, useFrequencia, useHolidays, useMensagens, useParciais, usePeriod, useTasks, useTurma } from '../lib/data';
import { loadSnapshot, saveSnapshot } from '../lib/news';
import { detectar, type Aviso } from '../lib/novidades';
import { registrarNovidades, useNotificacoes } from '../lib/avisos';
import { classroom } from '../lib/classroom';
import { classesOn, formatDuration, nowMin, toMin, WEEKDAYS, WEEKDAYS_SHORT, type ClassItem } from '../lib/schedule';
import { absenceLevel, hasPartial, overallAverage, passPlan, PASS } from '../lib/grades';
import { stageBrief } from '../components/Partials';
import { canSkip, currentStage, nextHoliday, type SkipVerdict } from '../lib/insights';
import { attendanceFor, markEnded, pollLive, recheckPending, useAttendance, type AttendanceCheck } from '../lib/attendance';
import { noRecordReason } from '../lib/noclass';
import { buildDeadlines, type Deadline } from '../lib/agenda';
import { daysBetween, isoDay, longDate, parseDay, relativeDay, time } from '../lib/dates';
import { useNow } from '../lib/hooks';
import { aulaMatchesSubject, shortName, subjectTone, type Aula, type Subject } from '../lib/suap';
import { TONES, toneFor } from '../lib/tones';
import { Badge, Button, Card, CountUp, cx, EMPHASIZED, Empty, ErrorNote, Icon, Item, levelColor, SectionHeader, Shape, Skeleton, spring, Stagger, Tap } from '../components/ui';
import { Fill } from '../components/Fill';
import { Link } from '../components/Link';
import { Highlights } from '../components/Highlights';
import { SkipHero, VibePrompt } from '../components/Memes';
import { ShiftNotice } from '../components/ShiftNotice';
import { ClassroomGlyph } from '../components/Brand';
import { useVibe, useVoz } from '../lib/vibe';
import { useFerias } from '../lib/season';
import { piada } from '../lib/graca';
import { Ferias } from '../components/Ferias';
import { Chegou } from '../components/Chegou';
import { useEntregues } from '../lib/medalhas';

const greeting = (h: number) => (h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite');
const greetingZueira = (h: number) => piada(h < 5 ? 'madrugada' : h < 12 ? 'manha' : h < 18 ? 'tarde' : 'noite');

const MedalhasNovas = lazy(() => import('../components/MedalhasNovas').then((x) => ({ default: x.MedalhasNovas })));

export function Today() {
  // Só para quem já abriu as conquistas: antes disso não há como saber o que é novo
  const medalhas = useEntregues() !== null;
  const now = useNow();
  const { data: eu } = useEu();
  const res = useCurrentSubjects();
  const subjects = res.data;
  const { data: holidays } = useHolidays();
  const holiday = holidays?.find((h) => h.date === isoDay(now));
  const first = eu ? eu.primeiro_nome || eu.nome_usual.split(' ')[0] : '';
  const ferias = useFerias(now);
  useAttendanceWatch(ferias ? undefined : subjects, now);
  const zueira = useVibe().tone === 'zueira';

  // Atalho do app "Posso faltar?" abre em /#posso-faltar
  useEffect(() => {
    if (subjects && window.location.hash === '#posso-faltar') document.getElementById('posso-faltar')?.scrollIntoView({ behavior: 'smooth' });
  }, [subjects]);

  return (
    <>
      <header className="mt-1 mb-4 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 md:mt-0 md:mb-6">
        <div className="min-w-0">
          <p className="text-sm font-medium text-on-surface-variant first-letter:uppercase">{longDate(now)}</p>
          <h1 className="text-[28px] leading-9 font-semibold tracking-tight md:mt-1 md:text-[45px] md:leading-[52px]">
            {(zueira ? greetingZueira : greeting)(now.getHours())}{first && <>, <span className="text-primary">{first}</span></>}
          </h1>
        </div>
        {!ferias && <div className="max-md:hidden"><Stats subjects={subjects} now={now} /></div>}
      </header>

      {res.error && !subjects && <div className="mb-4"><ErrorNote error={res.error} onRetry={res.refresh} /></div>}

      <VibePrompt />
      {!ferias && <ShiftNotice />}
      {subjects && <News subjects={subjects} />}

      {!ferias && subjects && <Volta subjects={subjects} now={now} />}
      {medalhas && <Suspense fallback={null}><MedalhasNovas /></Suspense>}
      {ferias && <Ferias f={ferias} now={now} />}

      {/*
        No celular a ordem é a do que importa primeiro: a aula de agora, quanto falta para passar, se dá para faltar,
        os prazos e só então os números. Em telas maiores vale a ordem do código, numa grade.
      */}
      {!ferias && <Stagger className="grid grid-cols-1 gap-x-4 gap-y-7 md:grid-cols-2 md:gap-y-9 xl:grid-cols-12">
        {zueira && subjects && (
          <Item className="order-3 md:order-none md:col-span-2 xl:col-span-12">
            <div id="posso-faltar" className="scroll-mt-20"><SkipHero subjects={subjects} now={now} holiday={!!holiday} /></div>
          </Item>
        )}
        <Item className="order-1 md:order-none md:col-span-2 xl:col-span-12">
          {subjects ? <Day subjects={subjects} now={now} holiday={holiday?.name} /> : <Skeleton className="h-80 md:h-96" />}
        </Item>
        {/* Logo depois da aula de agora no celular: quanto falta para passar em cada matéria */}
        <Item className="order-2 md:order-none md:col-span-2 xl:col-span-7">{subjects && <PassBoard subjects={subjects} />}</Item>
        {!zueira && (
          <Item className="order-3 md:order-none xl:col-span-5">
            <div id="posso-faltar" className="h-full scroll-mt-20">{subjects ? <SkipCard subjects={subjects} now={now} /> : <Skeleton className="h-72" />}</div>
          </Item>
        )}
        <Item className={cx('order-4 md:order-none', zueira ? 'md:col-span-2 xl:col-span-5' : 'xl:col-span-12')}><Deadlines wide={!zueira} /></Item>
        <Item className="order-5 md:hidden"><Stats subjects={subjects} now={now} /></Item>
      </Stagger>}

      {!ferias && subjects && <div className="mt-8"><Highlights subjects={subjects} /></div>}
    </>
  );
}

/** Na primeira semana de aula, o caminho para conhecer o semestre. */
function Volta({ subjects, now }: { subjects: Subject[]; now: Date }) {
  const { current } = usePeriod();
  const { data: cal } = useCalendario(current);
  const inicio = parseDay(cal?.data_inicio);
  const dia = inicio ? daysBetween(inicio, now) : -1;
  if (!current || dia < 0 || dia > 6) return null;
  return <div className="mb-7"><Chegou subjects={subjects} inicio={inicio} now={now} label={current.label} /></div>;
}

// ---------- Confere falta depois que a aula termina ----------

/** Assim que uma aula termina, marca "aguardando" e reconfere no SUAP até saber se virou falta. */
function useAttendanceWatch(subjects: Subject[] | undefined, now: Date) {
  const aulas = useSemesterAulas();
  useEffect(() => {
    if (!subjects) return;
    const date = isoDay(now);
    const mm = nowMin(now);
    const today = classesOn(subjects, now.getDay());
    today.filter((c) => toMin(c.end) <= mm).forEach((c) => markEnded(c.code, c.subject, date));
    // Aula em andamento: vigia o registro da chamada e as faltas; se mudou, atualiza o histórico de aulas
    const live = today.filter((c) => toMin(c.start) <= mm && mm < toMin(c.end));
    if (live.length) pollLive(subjects, live, date).then((changed) => changed && aulas.refresh());
    recheckPending(subjects).then((changed) => changed && aulas.refresh());
  }, [subjects, now]); // eslint-disable-line react-hooks/exhaustive-deps
}

// ---------- Agora / próxima aula ----------

function nextSchoolDay(subjects: Subject[], from: Date) {
  for (let i = 1; i <= 7; i++) {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    const list = classesOn(subjects, d.getDay());
    if (list.length) return { date: d, first: list[0] };
  }
  return null;
}

/** O dia: a aula de agora (ou a próxima) ampliada e, logo abaixo, a fita com todas as aulas de hoje. */
function Day({ subjects, now, holiday }: { subjects: Subject[]; now: Date; holiday?: string }) {
  const byCode = useMemo(() => new Map(subjects.map((s) => [s.code, s])), [subjects]);
  const today = holiday ? [] : classesOn(subjects, now.getDay());
  const mm = nowMin(now);
  const current = today.find((c) => toMin(c.start) <= mm && mm < toMin(c.end));
  const next = today.find((c) => toMin(c.start) > mm);
  const item = current ?? next;
  if (!item) return <Rest subjects={subjects} now={now} holiday={holiday} over={today.length > 0} />;

  const s = byCode.get(item.code);
  const t = TONES[s ? subjectTone(s) : toneFor(item.code)];
  const wait = toMin(item.start) - mm;
  const left = toMin(item.end) - mm;
  const soon = wait <= 120;

  return (
    <section aria-label="Seu dia">
      <div className={cx('relative overflow-hidden rounded-t-2xl p-5 md:p-8', today.length > 1 ? 'rounded-b-sm' : 'rounded-b-2xl', t.container, t.onContainer)}>
        {/* O cartão enche conforme a aula passa */}
        {current && <Fill value={(mm - toMin(current.start)) / (toMin(current.end) - toMin(current.start))} />}
        <div className="relative flex flex-col gap-x-10 gap-y-6 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0 md:max-w-[62%]">
            <p className="flex items-center gap-2 text-sm font-semibold">
              {current && <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" /><span className="relative size-2.5 rounded-full bg-current" /></span>}
              {current ? 'Aula agora' : 'Próxima aula'}
              <span className="font-medium opacity-80 tabular">{item.start} às {item.end}</span>
            </p>
            <Link to={`/disciplinas/${item.code}`} className="mt-2 block rounded-md">
              <h2 className="text-[clamp(1.875rem,4.2vw,3.5rem)] leading-[1.06] font-semibold tracking-[-0.025em] text-balance">{item.subject}</h2>
            </Link>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] font-medium">
              {item.room && <span className="flex items-center gap-1.5"><Icon name="location_on" size={20} fill />{item.room}</span>}
              <Teacher code={item.code} />
            </div>
          </div>
          <Countdown value={current ? formatDuration(left) : soon ? formatDuration(wait) : item.start} caption={current ? 'para acabar' : soon ? 'para começar' : 'é a hora da próxima'} />
        </div>
        {current && <LiveStatus item={current} subject={s} now={now} />}
      </div>
      {today.length > 1 && <DayTape today={today} main={item} subjects={subjects} now={now} />}
    </section>
  );
}

/** O número que a pessoa veio ver: "38 min" vira um 38 enorme com a unidade pequena ao lado. */
function Countdown({ value, caption }: { value: string; caption: string }) {
  const [n, unit] = value.split(' ');
  return (
    <p className="shrink-0 md:text-right">
      <span className="flex items-baseline gap-2 md:justify-end">
        <span className={cx('num', unit ? 'text-[clamp(5.5rem,11vw,9.5rem)]' : 'text-[clamp(4rem,8vw,7rem)]')}>{n}</span>
        {unit && <span className="num text-2xl md:text-4xl">{unit}</span>}
      </span>
      <span className="mt-2 block text-[15px] font-medium">{caption}</span>
    </p>
  );
}

/** Sem aula pela frente: feriado, dia livre ou aulas encerradas, com a próxima e o que rolou na última. */
function Rest({ subjects, now, holiday, over }: { subjects: Subject[]; now: Date; holiday?: string; over: boolean }) {
  const v = useVoz();
  const upcoming = nextSchoolDay(subjects, now);
  const when = upcoming && (daysBetween(now, upcoming.date) === 1 ? 'amanhã' : WEEKDAYS[upcoming.date.getDay()].toLowerCase());
  return (
    <section className="grid gap-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" aria-label="Seu dia">
      <div className="relative flex min-h-64 flex-col justify-between gap-8 overflow-hidden rounded-2xl bg-tertiary-container p-6 text-on-tertiary-container md:p-8 lg:rounded-r-sm">
        <Shape shape="sunny" size={300} spin className="pointer-events-none absolute -top-24 -right-24 opacity-15" />
        <div className="relative">
          <p className="flex items-center gap-2 text-sm font-semibold"><Icon name={holiday ? 'celebration' : 'weekend'} size={20} fill />{holiday ? v('Feriado', holiday) : over ? 'Por hoje é só' : 'Dia livre'}</p>
          <h2 className="mt-2 text-[clamp(2rem,4.2vw,3.25rem)] leading-[1.06] font-semibold tracking-[-0.025em] text-balance">{v(holiday ?? (over ? 'Aulas encerradas' : 'Sem aulas hoje'), piada(holiday ? 'feriado' : over ? 'encerradas' : 'livre'))}</h2>
        </div>
        {upcoming && (
          <Link to={`/disciplinas/${upcoming.first.code}`} className="relative block w-fit rounded-md">
            <span className="block text-sm font-medium opacity-85">Próxima aula, {when}</span>
            <span className="num mt-3 block text-[3.25rem]">{upcoming.first.start}</span>
            <span className="mt-2.5 block font-semibold">{upcoming.first.subject}</span>
          </Link>
        )}
      </div>
      <div className="rounded-2xl bg-surface-container p-5 md:p-7 lg:rounded-l-sm"><Recap subjects={subjects} now={now} /></div>
    </section>
  );
}

/** Aulas registradas de uma matéria num dia (o SUAP às vezes lança em mais de uma linha). */
function lessonOn(aulas: Aula[] | undefined, s: Subject, date: string) {
  const list = (aulas ?? []).filter((a) => a.data === date && aulaMatchesSubject(a, s));
  if (!list.length) return null;
  return {
    conteudo: [...new Set(list.map((a) => a.conteudo?.trim()).filter(Boolean))].join(' · '),
    qtd: list.reduce((n, a) => n + a.qtd_aulas, 0),
    faltas: list.reduce((n, a) => n + a.faltas, 0),
  };
}

function useSemesterAulas() {
  const { current } = usePeriod();
  return useAulas(current);
}

type LessonState = 'present' | 'absent' | 'none';

/** Junta o que o SUAP lançou no mês com a conferência feita pelo app (mais fresca durante a aula). */
function lessonState(lesson: ReturnType<typeof lessonOn>, check?: AttendanceCheck): { state: LessonState; faltas: number } {
  const faltas = Math.max(lesson?.faltas ?? 0, check?.faltas ?? 0);
  if (faltas > 0 || check?.status === 'absent') return { state: 'absent', faltas: Math.max(faltas, 1) };
  if (lesson || check?.status === 'present') return { state: 'present', faltas: 0 };
  return { state: 'none', faltas: 0 };
}

/** Motivo provável de uma aula não ter registro no SUAP, com os dados que o app já tem. */
function useReasonFor(subjects: Subject[]) {
  const { current } = usePeriod();
  const aulas = useSemesterAulas().data;
  const { data: holidays } = useHolidays();
  const { data: cal } = useCalendario(current);
  const { data: eu } = useEu();
  const { data: campus } = useCampus(eu?.campus);
  return (subject: Subject, date: string) => noRecordReason({ subject, date, subjects, aulas, holidays, cal, eventos: campus?.eventos });
}

const hhmm = (ts?: number) => (ts ? time(new Date(ts)) : '');

/** Acompanha a aula em andamento: esperando a chamada → registrada (todos com presença) → falta lançada. */
function LiveStatus({ item, subject, now }: { item: ClassItem; subject?: Subject; now: Date }) {
  const checks = useAttendance();
  const aulas = useSemesterAulas().data;
  const { data: turma } = useTurma(item.code);
  const date = isoDay(now);
  const check = attendanceFor(item.code, date, checks);
  const { state, faltas } = lessonState(subject ? lessonOn(aulas, subject, date) : null, check);
  const prof = turma?.professores[0] ? shortName(turma.professores[0].nome).split(' ')[0] : 'o professor';
  const v = useVoz();
  const seen = hhmm(state === 'absent' ? check?.absentAt : check?.registeredAt);

  const head = state === 'absent'
    ? { icon: 'cancel', cls: 'bg-error text-on-error', title: 'Você recebeu falta', text: v(`${faltas} ${faltas === 1 ? 'falta lançada' : 'faltas lançadas'} nesta aula no ${inst.sistema}.`, piada('falta', {}, item.code)) }
    : state === 'present'
      ? { icon: 'check', cls: 'bg-success text-on-success', title: 'Você recebeu presença', text: v(`Aula registrada sem falta. Fica assim até aparecer uma falta no ${inst.sistema}.`, piada('presenca', {}, item.code)) }
      : { icon: 'hourglass_empty', cls: 'bg-black/10 dark:bg-white/15', title: 'Aguardando a chamada', text: v(`Quando ${prof} registrar a aula no ${inst.sistema}, você já começa com presença.`, piada('aguardando', {}, item.code)) };

  return (
    <m.div key={state} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EMPHASIZED }}
      className="relative mt-6 flex items-start gap-3 border-t border-current/20 pt-4 md:mt-8 md:items-center">
      <span className={cx('flex size-9 shrink-0 items-center justify-center rounded-full', head.cls)}><Icon name={head.icon} size={20} weight={600} /></span>
      <p className="min-w-0 flex-1 text-sm leading-5"><b className="font-semibold">{head.title}.</b> {head.text}</p>
      {(seen || check?.checkedAt) && <p className="shrink-0 text-xs font-medium opacity-80 tabular max-md:hidden">{state !== 'none' && seen ? `visto às ${seen}` : `conferido às ${hhmm(check?.checkedAt)}`}</p>}
    </m.div>
  );
}

/** Resumo do que foi dado: as aulas que já acabaram hoje, ou as do último dia com aula lançada. */
function Recap({ subjects, now }: { subjects: Subject[]; now: Date }) {
  const aulas = useSemesterAulas().data;
  const checks = useAttendance();
  const reasonFor = useReasonFor(subjects);
  const date = isoDay(now);
  const mm = nowMin(now);
  const byCode = new Map(subjects.map((s) => [s.code, s]));

  type Row = { s: Subject; day: string; lesson: ReturnType<typeof lessonOn>; check?: AttendanceCheck };
  /** Matérias do dia: as do horário mais as que o SUAP lançou nesse dia (reposição, evento, etc.). */
  const rowsFor = (day: string, scheduled: string[]): Row[] => {
    const lançadas = subjects.filter((s) => aulas?.some((a) => a.data === day && aulaMatchesSubject(a, s))).map((s) => s.code);
    return [...new Set([...scheduled, ...lançadas])]
      .map((code) => byCode.get(code))
      .filter((s): s is Subject => !!s)
      .map((s) => ({ s, day, lesson: lessonOn(aulas, s, day), check: attendanceFor(s.code, day, checks) }));
  };

  const endedToday = classesOn(subjects, now.getDay()).filter((c) => toMin(c.end) <= mm).map((c) => c.code);
  let rows = rowsFor(date, endedToday);
  let title = 'O que rolou hoje';

  if (!rows.length) {
    // Último dia com aula: pelo horário ou pelo que foi lançado (inclui aulas que o professor ainda não lançou)
    for (let i = 1; i <= 7 && !rows.length; i++) {
      const d = new Date(now); d.setDate(d.getDate() - i);
      rows = rowsFor(isoDay(d), classesOn(subjects, d.getDay()).map((c) => c.code));
      // Dia sem nada lançado e sem conferência (ex.: feriado) não conta como "última aula"
      if (rows.length && !rows.some((r) => r.lesson || r.check)) rows = [];
      if (rows.length) title = `Última aula · ${relativeDay(d, now)}`;
    }
  }
  if (!rows.length) return <Empty icon="history_edu" title="Nenhuma aula lançada nos últimos dias" />;

  return (
    <div>
      <p className="mb-1 text-lg font-medium first-letter:uppercase">{title}</p>
      <ul className="divide-y divide-outline-variant/50">
        {rows.map(({ s, day, lesson, check }, i) => {
          const { state, faltas } = lessonState(lesson, check);
          return (
          <m.li key={s.code} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, duration: 0.3, ease: EMPHASIZED }}>
            <Tap to={`/disciplinas/${s.code}`} className="flex items-start gap-3 rounded-md py-3.5">
              <span className={cx('mt-1.5 size-2.5 shrink-0 rounded-full', TONES[subjectTone(s)].color)} />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 leading-snug font-medium">{s.name}</p>
                <p className="mt-0.5 line-clamp-3 text-sm text-on-surface-variant">{state !== 'none' ? lesson?.conteudo || 'Conteúdo não informado' : reasonFor(s, day)}</p>
              </div>
              <LessonBadge state={state} faltas={faltas} />
            </Tap>
          </m.li>
          );
        })}
      </ul>
    </div>
  );
}

function LessonBadge({ state, faltas }: { state: LessonState; faltas: number }) {
  if (state === 'absent') return <Badge tone="error"><Icon name="cancel" size={14} fill />{faltas}<span className="hidden sm:inline"> {faltas === 1 ? 'falta' : 'faltas'}</span></Badge>;
  if (state === 'present') return <Badge tone="success"><Icon name="check_circle" size={14} fill /><span className="hidden sm:inline">presente</span></Badge>;
  return <Badge tone="warning"><Icon name="help" size={14} /><span className="hidden sm:inline">sem registro</span></Badge>;
}

/** Professor da aula, com a foto (vem do cache da turma; some se não houver). */
function Teacher({ code }: { code: string }) {
  const { data } = useTurma(code);
  const p = data?.professores[0];
  if (!p) return null;
  return (
    <span className="flex items-center gap-1.5">
      {p.foto ? <img src={p.foto} alt="" width={28} height={28} className="size-7 rounded-full object-cover object-top" /> : <Icon name="person" size={20} fill />}
      {shortName(p.nome)}{data!.professores.length > 1 && ` +${data!.professores.length - 1}`}
    </span>
  );
}

const ATTENDANCE_BADGE: Record<AttendanceCheck['status'], { icon: string; label: string; fill?: boolean }> = {
  pending: { icon: 'help', label: 'sem registro' },
  present: { icon: 'check_circle', label: 'presença', fill: true },
  absent: { icon: 'cancel', label: 'falta', fill: true },
  unregistered: { icon: 'help', label: 'Aula não lançada' },
};

/** Janela longa entre aulas não toma a fita inteira: conta no máximo isto (em minutos de largura). */
const MAX_GAP = 50;

/**
 * As aulas de hoje numa fita, na proporção do tempo: a largura de cada bloco é a duração, os vãos são os intervalos
 * e a etiqueta marca a hora de agora. No celular a fita fica de pé, em linhas, sem repetir a aula do cartão (`main`).
 */
function DayTape({ today, main, subjects, now }: { today: ClassItem[]; main: ClassItem; subjects: Subject[]; now: Date }) {
  const mm = nowMin(now);
  const byCode = new Map(subjects.map((s) => [s.code, s]));
  const checks = useAttendance();
  const aulas = useSemesterAulas().data;
  const reasonFor = useReasonFor(subjects);
  const date = isoDay(now);

  // Trechos da fita em ordem: aula, intervalo, aula... `w` é a largura relativa
  const parts: { from: number; to: number; w: number; item?: ClassItem }[] = [];
  today.forEach((c, i) => {
    const from = toMin(c.start), to = toMin(c.end), prev = i ? toMin(today[i - 1].end) : from;
    if (from > prev) parts.push({ from: prev, to: from, w: Math.min(from - prev, MAX_GAP) });
    parts.push({ from, to, w: to - from, item: c });
  });
  const total = parts.reduce((a, p) => a + p.w, 0);
  const at = parts.reduce((a, p) => a + p.w * Math.max(0, Math.min(1, (mm - p.from) / (p.to - p.from))), 0) / total;

  return (
    <div className="relative mt-1">
      <ol className="flex flex-col gap-1 max-md:overflow-hidden max-md:rounded-b-2xl md:flex-row md:gap-0" aria-label="Aulas de hoje">
        {parts.map((p, i) => {
          const c = p.item;
          if (!c) {
            const gap = p.to - p.from;
            return (
              <li key={i} style={{ flexGrow: p.w }} className={cx('min-w-1 basis-0 items-center justify-center text-center text-xs text-on-surface-variant max-md:hidden md:flex', gap < 40 && 'text-transparent')} aria-label={`${formatDuration(gap)} de intervalo`}>
                {gap >= 40 && <span>{formatDuration(gap)}<br />livre</span>}
              </li>
            );
          }
          const s = byCode.get(c.code);
          const t = TONES[s ? subjectTone(s) : toneFor(c.code)];
          const past = p.to <= mm;
          const live = p.from <= mm && mm < p.to;
          const lesson = (past || live) && s ? lessonOn(aulas, s, date) : null;
          const check = past || live ? attendanceFor(c.code, date, checks) : undefined;
          const { state } = lessonState(lesson, check);
          // Aula em andamento só ganha selo quando já foi registrada; depois de acabar, sem registro também aparece
          const status: AttendanceCheck['status'] | undefined = state !== 'none' ? (state === 'absent' ? 'absent' : 'present') : past ? (check?.status === 'unregistered' ? 'unregistered' : 'pending') : undefined;
          const badge = status && ATTENDANCE_BADGE[status];
          const detail = lesson?.conteudo || (past && state === 'none' && s ? reasonFor(s, date) : c.room || 'Sala não informada');
          return (
            <li key={i} style={{ flexGrow: p.w }} className={cx('min-w-0 md:basis-0', c === main && 'max-md:hidden')}>
              <Tap to={`/disciplinas/${c.code}`} className={cx('flex h-full items-center gap-x-4 rounded-sm px-5 py-3 md:min-h-32 md:flex-col md:items-stretch md:gap-1 md:p-4',
                i === parts.length - 1 && 'md:rounded-br-2xl', i === 0 && 'md:rounded-bl-2xl',
                live ? cx(t.color, t.on) : past ? 'bg-surface-container text-on-surface-variant' : cx(t.container, t.onContainer))}>
                {live && <Fill value={(mm - p.from) / (p.to - p.from)} />}
                <p className="flex w-11 shrink-0 items-center justify-between text-sm font-semibold tabular md:w-auto">
                  {c.start}
                  {badge && <span className="flex items-center gap-1 text-xs font-medium max-md:hidden"><Icon name={badge.icon} size={18} fill={badge.fill} className={status === 'absent' ? 'text-error' : status === 'present' && !live ? 'text-success' : undefined} />{badge.label}</span>}
                </p>
                <div className="min-w-0 flex-1 md:flex md:flex-col">
                  <p className="truncate leading-snug font-semibold md:line-clamp-2 md:text-[17px] md:whitespace-normal">{c.subject}</p>
                  <p className={cx('text-xs leading-4 font-medium opacity-85 md:mt-auto md:line-clamp-2 md:pt-2', past ? 'line-clamp-2' : 'truncate')}>{detail}</p>
                </div>
                {badge && <span title={badge.label} className="md:hidden"><Icon name={badge.icon} size={20} fill={badge.fill} className={status === 'absent' ? 'text-error' : status === 'present' && !live ? 'text-success' : undefined} /><span className="sr-only">{badge.label}</span></span>}
              </Tap>
            </li>
          );
        })}
      </ol>
      {at > 0 && at < 1 && (
        <span className="pointer-events-none absolute top-full z-10 -mt-3 -translate-x-1/2 rounded-full bg-on-surface px-2 py-0.5 text-xs font-semibold text-surface ring-4 ring-surface tabular max-md:hidden" style={{ left: `${at * 100}%` }} aria-hidden>{time(now)}</span>
      )}
    </div>
  );
}

// ---------- Posso faltar? ----------

const VERDICT: Record<SkipVerdict, { title: string; icon: string; shape: 'flower' | 'cookie' | 'clover' | 'sunny'; bg: string; fg: string }> = {
  yes: { title: 'Pode faltar', icon: 'check', shape: 'flower', bg: 'text-success', fg: 'text-on-success' },
  tight: { title: 'Pode, mas no limite', icon: 'priority_high', shape: 'clover', bg: 'text-warning', fg: 'text-on-warning' },
  no: { title: 'Melhor não faltar', icon: 'close', shape: 'cookie', bg: 'text-error', fg: 'text-on-error' },
  noclass: { title: 'Não tem aula', icon: 'weekend', shape: 'sunny', bg: 'text-outline-variant', fg: 'text-on-surface' },
};
/** Os mesmos veredictos no modo zueira. */
const VERDICT_ZUEIRA: Record<SkipVerdict, string> = { yes: 'pode, vai com deus', tight: 'pode, mas reflita', no: 'não. senta lá', noclass: 'nem tem aula, relaxa' };

function SkipCard({ subjects, now }: { subjects: Subject[]; now: Date }) {
  const options = useMemo(() => {
    const out: { key: string; label: string; day: number }[] = [];
    const todayOver = !classesOn(subjects, now.getDay()).some((c) => toMin(c.end) > nowMin(now));
    for (let i = todayOver ? 1 : 0; out.length < 6 && i < 10; i++) {
      const d = new Date(now); d.setDate(d.getDate() + i);
      if (d.getDay() === 0) continue;
      out.push({ key: isoDay(d), label: i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : WEEKDAYS_SHORT[d.getDay()], day: d.getDay() });
    }
    return out;
  }, [subjects, now]);
  const [sel, setSel] = useState(options[0]?.key);
  const opt = options.find((o) => o.key === sel) ?? options[0];
  const { verdict, items } = canSkip(subjects, opt.day);
  const v = VERDICT[verdict];
  const zueira = useVibe().tone === 'zueira';
  const worst = items[0];

  return (
    <section className="flex h-full flex-col">
      <SectionHeader title="Posso faltar?" />
      <Card className="flex flex-1 flex-col rounded-2xl p-3 md:p-4">
        {/* A resposta de cada dia já aparece aqui, sem precisar tocar */}
        <div className="grid grid-cols-6 gap-1" role="group" aria-label="Escolha o dia">
          {options.map((o) => {
            const vd = VERDICT[canSkip(subjects, o.day).verdict];
            const on = o.key === opt.key;
            return (
              <button key={o.key} onClick={() => setSel(o.key)} aria-pressed={on} aria-label={`${o.label}: ${vd.title}`}
                className="state relative flex flex-col items-center gap-2 rounded-lg pt-2.5 pb-3">
                {on && <m.span layoutId="skip-day" transition={spring} className="absolute inset-0 -z-10 rounded-lg bg-surface-container-highest" />}
                <span className={cx('text-xs font-medium', on ? 'text-on-surface' : 'text-on-surface-variant')}>{o.label}</span>
                <Shape shape={vd.shape} size={36} className={vd.bg}><Icon name={vd.icon} size={20} weight={600} className={vd.fg} /></Shape>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <m.div key={opt.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2, ease: EMPHASIZED }} className="flex flex-1 flex-col px-2 pt-5 pb-1">
            <p className="text-[36px] leading-10 font-semibold tracking-tight md:text-[44px] md:leading-[48px]">{zueira ? VERDICT_ZUEIRA[verdict] : v.title}</p>
            <p className="mt-2 text-base text-on-surface-variant">
              {verdict === 'noclass' ? `${opt.label === 'Hoje' || opt.label === 'Amanhã' ? opt.label : WEEKDAYS[opt.day]} está livre.`
                : verdict === 'no' ? `${worst.s.name} passaria do limite.`
                : verdict === 'tight' ? `${worst.s.name} ficaria com ${worst.leftAfter} ${worst.leftAfter === 1 ? 'falta livre' : 'faltas livres'}.`
                : `Todas as matérias do dia continuam com folga.`}
            </p>
            {items.length > 0 && (
              <ul className="mt-6 divide-y divide-outline-variant/50 border-t border-outline-variant/50">
                {items.map(({ s, lessons, leftAfter }) => (
                  <li key={s.code} className="flex items-center gap-3 py-3 text-sm">
                    <span className={cx('size-2.5 shrink-0 rounded-full', TONES[subjectTone(s)].color)} />
                    <span className="min-w-0 flex-1 truncate">{s.name}</span>
                    <span className="text-on-surface-variant tabular max-sm:hidden">{lessons} {lessons === 1 ? 'aula' : 'aulas'}</span>
                    <span className={cx('w-20 text-right font-semibold tabular', leftAfter < 0 ? 'text-error' : leftAfter <= 2 ? 'text-warning' : 'text-success')}>
                      {leftAfter < 0 ? `estoura ${-leftAfter}` : `sobram ${leftAfter}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </m.div>
        </AnimatePresence>
      </Card>
    </section>
  );
}

// ---------- Números ----------

function Stats({ subjects, now }: { subjects?: Subject[]; now: Date }) {
  const { current } = usePeriod();
  const { data: freq } = useFrequencia(current);
  const { data: cal } = useCalendario(current);
  const { data: holidays } = useHolidays();
  const avg = subjects ? overallAverage(subjects) : null;
  const estimated = !!subjects?.some(hasPartial);
  const stage = currentStage(cal, subjects, now);
  const hol = nextHoliday(holidays, now);
  const low = avg !== null && avg < PASS;
  const freqLow = !!freq && freq.percentual_frequencia < 75;
  const days = <span className="num ml-1 text-sm">d</span>;

  return (
    <dl className="grid grid-cols-4 divide-x divide-outline-variant/60 md:flex">
      <Figure label="Média geral" hint={low ? `abaixo de ${PASS}` : estimated ? 'com parciais' : 'até agora'} tone={low ? 'text-warning' : undefined}>
        {estimated && avg !== null && <span className="opacity-60">~</span>}<CountUp value={avg !== null ? Math.round(avg) : null} />
      </Figure>
      <Figure label="Presença" hint={freq ? `${freq.total_faltas} faltas` : ' '} tone={freqLow ? 'text-error' : undefined}>
        <CountUp value={freq?.percentual_frequencia ?? null} suffix="%" />
      </Figure>
      <Figure label={stage ? `${stage.n}ª etapa` : 'Etapa'} hint={stage?.end ? `até ${stage.end.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')}` : stage ? 'em andamento' : 'sem calendário'}>
        {stage?.daysLeft !== null && stage?.daysLeft !== undefined ? <><CountUp value={stage.daysLeft} />{days}</> : stage ? `${stage.n}ª` : '–'}
      </Figure>
      <Figure label="Feriado" hint={hol ? hol.name : 'nenhum no ano'}>
        {hol ? hol.days === 0 ? 'Hoje' : <><CountUp value={hol.days} />{days}</> : '–'}
      </Figure>
    </dl>
  );
}

function Figure({ label, hint, tone, children }: { label: string; hint: string; tone?: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 px-3 first:pl-0 last:pr-0 md:w-36 md:px-5">
      <dt className="truncate text-xs font-medium text-on-surface-variant">{label}</dt>
      <dd className={cx('num text-[26px] whitespace-nowrap md:text-[34px]', tone)}>{children}</dd>
      <dd className="truncate text-xs text-on-surface-variant" title={hint}>{hint}</dd>
    </div>
  );
}

// ---------- Para passar ----------

/**
 * Quanto falta para passar em cada matéria, da que pede mais para a que já está garantida: a barra é a nota que
 * falta tirar, de 0 a 100. As faltas livres vêm junto e ganham cor quando estão acabando.
 */
function PassBoard({ subjects }: { subjects: Subject[] }) {
  const v = useVoz();
  const { current } = usePeriod();
  const { data: parciais } = useParciais(current);
  const rows = subjects.map((s) => ({ s, plan: passPlan(s, parciais?.[s.code]) }));
  const weight = ({ plan: { o } }: (typeof rows)[number]) =>
    o.kind === 'final' ? 300 + (o.needed ?? 0) : o.kind === 'needs' ? (o.needed > 100 ? 250 : o.needed) : o.kind === 'empty' ? 60 : o.kind === 'secured' ? -1 : o.kind === 'failed' ? -3 : -2;
  rows.sort((a, b) => weight(b) - weight(a));
  if (!rows.length) return null;

  return (
    <section className="flex h-full flex-col">
      <SectionHeader title={v('Para passar', 'pra se livrar')} action={<Button variant="text" size="sm" to="/disciplinas">Ver matérias</Button>} />
      <Card className="flex flex-1 flex-col divide-y divide-outline-variant/50 overflow-hidden rounded-2xl">
        {rows.map(({ s, plan }, i) => {
          const { o, etapa } = plan;
          const t = TONES[subjectTone(s)];
          let big: ReactNode = '–', caption = '', tone = 'text-on-surface', bar: number | null = null;
          switch (o.kind) {
            case 'needs':
              if (o.needed > 100) { big = <Icon name="trending_down" size={30} />; caption = `rumo à ${inst.prova}`; tone = 'text-error'; bar = 100; }
              else { big = o.needed; caption = o.stagesLeft > 1 ? 'em cada etapa' : `na N${etapa}`; tone = o.needed > 75 ? 'text-warning' : 'text-on-surface'; bar = o.needed; }
              break;
            case 'final': big = o.needed ?? '–'; caption = `na ${inst.prova}`; tone = 'text-warning'; bar = o.needed; break;
            case 'secured': big = <Icon name="verified" size={30} fill />; caption = 'garantida'; tone = 'text-success'; break;
            case 'passed': big = Math.round(o.average); caption = 'aprovado'; tone = 'text-success'; break;
            case 'failed': big = <Icon name="cancel" size={30} fill />; caption = 'reprovado'; tone = 'text-error'; break;
            case 'empty': big = PASS; caption = 'em cada etapa'; bar = PASS; break;
          }
          const brief = stageBrief(plan) ?? (o.kind === 'passed' || o.kind === 'secured' ? 'nada mais a fazer nas notas' : o.kind === 'final' ? `média ${Math.round(o.average)}` : null);
          const lvl = absenceLevel(s);
          const left = s.limit - s.absences;
          return (
            <div key={s.code} className="flex-1">
              <Tap to={`/disciplinas/${s.code}`} className="flex h-full items-center gap-4 rounded-none px-4 py-3.5 md:px-5">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 leading-snug font-medium">{s.name}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[13px] text-on-surface-variant">
                    {brief && <span>{brief}</span>}
                    {s.limit > 0 && (
                      <span className={cx('flex items-center gap-1', lvl === 'safe' ? 'max-md:hidden' : cx('font-semibold', levelColor[lvl].text))}>
                        {lvl !== 'safe' && <Icon name="warning" size={15} fill />}
                        {left < 0 ? `${-left} ${left === -1 ? 'falta' : 'faltas'} acima do limite` : left === 0 ? 'no limite de faltas' : `${left} ${left === 1 ? 'falta livre' : 'faltas livres'}`}
                      </span>
                    )}
                  </p>
                  {bar !== null && (
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-surface-container-highest" aria-hidden>
                      <m.div className={cx('h-full rounded-full', t.color)} initial={{ width: 0 }} animate={{ width: `${bar}%` }} transition={{ duration: 0.9, ease: EMPHASIZED, delay: 0.1 + i * 0.06 }} />
                    </div>
                  )}
                </div>
                <div className={cx('w-24 shrink-0 text-right', tone)}>
                  <p className="num flex justify-end text-[34px]">{big}</p>
                  <p className="mt-1.5 text-xs font-medium whitespace-nowrap text-on-surface-variant">{caption}</p>
                </div>
              </Tap>
            </div>
          );
        })}
      </Card>
    </section>
  );
}

// ---------- Novidades desde a última visita ----------

let celebrated = false;

/**
 * Compara o SUAP de agora com o retrato da última abertura, manda as novidades para a lista de notificações
 * e mostra só uma linha com quantas há: a lista completa fica em /notificacoes.
 */
function News({ subjects }: { subjects: Subject[] }) {
  const { data: msgs, error: msgsError } = useMensagens();
  const { data: pagina } = useNotificacoes();
  const [local, setLocal] = useState<Aviso[]>([]);
  const msgsReady = msgs !== undefined || !!msgsError;

  useEffect(() => {
    if (!msgsReady) return;
    const prev = loadSnapshot();
    saveSnapshot(subjects, msgs);
    // Primeira visita: guarda o retrato em silêncio, sem inventar novidades
    const found = prev ? detectar(prev, subjects, msgs) : [];
    if (found.length) setLocal((l) => [...found, ...l.filter((a) => !found.some((f) => f.chave === a.chave))]);
    // Também tenta de novo o que ficou na fila de uma vez sem internet
    void registrarNovidades(found);
  }, [subjects, msgs, msgsReady]);

  useEffect(() => {
    if (celebrated || !local.some((n) => (n.tipo === 'nota' && Number(n.corpo.replace(/\D+/g, '')) >= 90) || (n.tipo === 'situacao' && /aprovad/i.test(n.titulo)))) return;
    celebrated = true;
    import('canvas-confetti').then(({ default: confetti }) => confetti({ particleCount: 90, spread: 70, origin: { y: 0.2 }, disableForReducedMotion: true }));
  }, [local]);

  const unread = pagina ? pagina.naoLidas : local.length;
  const first = pagina ? pagina.itens.find((n) => !n.lida)?.titulo : local[0]?.titulo;

  return (
    <AnimatePresence initial={false}>
      {unread > 0 && (
        <m.div key="news" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3, ease: EMPHASIZED }} className="mb-4 overflow-hidden">
          <Tap to="/notificacoes" label="Ver notificações" className="flex min-h-14 items-center gap-3 rounded-xl bg-secondary-container px-4 py-2.5 text-on-secondary-container">
            <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-on-secondary">
              <Icon name="notifications" size={20} fill />
            </span>
            <span className="min-w-0 flex-1 truncate text-[15px]">
              <b className="font-semibold">{unread} {unread === 1 ? 'novidade' : 'novidades'}</b>
              {first && <span> · {first}</span>}
            </span>
            <Icon name="chevron_right" size={20} />
          </Tap>
        </m.div>
      )}
    </AnimatePresence>
  );
}

// ---------- Prazos ----------

function Deadlines({ wide }: { wide?: boolean }) {
  const v = useVoz();
  const linked = classroom.linked;
  const { data: avaliacoes, loading } = useAvaliacoes();
  const { data: tasks } = useTasks(linked && classroom.tokenValid);
  const { data: eu } = useEu();
  const { data: campus } = useCampus(eu?.campus);
  const now = new Date();
  const list = buildDeadlines(avaliacoes, tasks, campus?.eventos)
    .filter((d) => d.date && daysBetween(now, d.date) >= (d.late ? -3 : 0) && daysBetween(now, d.date) <= 14)
    .slice(0, 5);

  return (
    <section>
      <SectionHeader title={v('Próximos prazos', 'bombas a caminho')} action={<Button variant="text" size="sm" to="/agenda">Ver agenda</Button>} />
      {loading ? <Skeleton className="h-40" /> : list.length === 0 ? (
        <Card variant="filled" className="rounded-2xl">
          <Empty icon="event_available" title={v('Nada nos próximos 14 dias', piada('semPrazo'))} action={!linked && <Button variant="tonal" size="sm" icon="add_link" to="/agenda">Conectar Classroom</Button>} />
        </Card>
      ) : (
        <>
          <div className={cx('flex flex-col gap-1 overflow-hidden rounded-2xl', wide && 'xl:hidden')}>{list.map((d) => <DeadlineRow key={d.id} d={d} />)}</div>
          {wide && (
            <ol className="relative hidden gap-5 xl:grid" style={{ gridTemplateColumns: `repeat(${Math.max(list.length, 4)}, minmax(0, 1fr))` }}>
              <span className="absolute inset-x-1 top-[7px] h-0.5 rounded-full bg-outline-variant/60" aria-hidden />
              {list.map((d) => <DeadlineStop key={d.id} d={d} now={now} />)}
            </ol>
          )}
        </>
      )}
    </section>
  );
}

/** Uma parada na linha dos próximos dias (telas largas). */
function DeadlineStop({ d, now }: { d: Deadline; now: Date }) {
  const n = daysBetween(now, d.date!);
  const urgent = n <= 1;
  const tone = d.late ? 'text-error' : urgent ? 'text-warning' : 'text-on-surface-variant';
  const body = (
    <>
      <span className={cx('block size-4 rounded-full ring-4 ring-surface', d.late ? 'bg-error' : urgent ? 'bg-warning' : 'bg-primary')} />
      <span className="mt-4 flex items-end gap-2.5">
        <span className="num text-[44px]">{d.date!.getDate()}</span>
        <span className="text-[13px] leading-[1.15] font-medium">
          <span className="block text-on-surface-variant">{d.date!.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</span>
          <span className={cx('block font-semibold', tone)}>{d.late ? 'atrasada' : relativeDay(d.date!, now)}{d.hasTime && !d.late && `, ${time(d.date!)}`}</span>
        </span>
      </span>
      <span className="mt-3 line-clamp-3 block leading-[1.35] font-medium">{d.title}</span>
      <span className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[13px] text-on-surface-variant">
        {d.source === 'classroom' ? <ClassroomGlyph size={15} className="shrink-0" /> : <Icon name={d.icon} size={16} className="shrink-0" />}
        <span className="truncate">{d.source === 'suap' && `${d.kind}, `}{d.subject}</span>
      </span>
    </>
  );
  return <li className="relative">{d.link ? <a href={d.link} target="_blank" rel="noreferrer" className="block rounded-md transition-opacity hover:opacity-80">{body}</a> : body}</li>;
}

/**
 * Um prazo: o dia em destaque, o título e de onde ele vem. Tarefa do Google Sala de Aula leva a marca do
 * Classroom; avaliação do SUAP diz se é prova, trabalho ou seminário.
 */
export function DeadlineRow({ d }: { d: Deadline }) {
  const now = new Date();
  const n = d.date ? daysBetween(now, d.date) : null;
  const urgent = d.late || (n !== null && n <= 1);
  const body = (
    <div className="flex items-center gap-3 rounded-sm bg-surface-container px-3.5 py-3 md:px-4">
      <div className={cx('flex size-12 shrink-0 flex-col items-center justify-center rounded-lg leading-none', d.late ? 'bg-error-container text-on-error-container' : urgent ? 'bg-warning-container text-on-warning-container' : 'bg-secondary-container text-on-secondary-container')}>
        {d.date ? (
          <>
            <span className="text-lg font-semibold tabular">{d.date.getDate()}</span>
            <span className="mt-0.5 text-[10px] font-medium uppercase">{d.date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</span>
          </>
        ) : <Icon name="event_busy" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 leading-5 font-medium">{d.title}</p>
        <p className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-on-surface-variant">
          {d.source === 'classroom' ? <ClassroomGlyph size={15} className="shrink-0" /> : <Icon name={d.icon} size={15} className="shrink-0" />}
          <span className="truncate">{d.source === 'suap' && <b className="font-medium text-on-surface">{d.kind} · </b>}{d.subject}</span>
        </p>
      </div>
      <div className="shrink-0 text-right text-xs">
        <p className={cx('font-medium', d.late ? 'text-error' : urgent ? 'text-warning' : 'text-on-surface-variant')}>{d.late ? 'atrasada' : d.date ? relativeDay(d.date, now) : 'sem data'}</p>
        {d.hasTime && d.date && !d.late && <p className="text-on-surface-variant tabular">{time(d.date)}</p>}
        {d.late && d.date && <p className="text-on-surface-variant">{relativeDay(d.date, now)}</p>}
      </div>
    </div>
  );
  return d.link ? <Tap href={d.link} className="rounded-sm">{body}</Tap> : body;
}

