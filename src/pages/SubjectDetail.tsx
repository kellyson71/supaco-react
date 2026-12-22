import { inst, nomeDaProva } from '../lib/instituicao';
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { useAulas, useDisciplinas, useParciais, usePeriod } from '../lib/data';
import { absenceLevel, currentAverage, FINAL_MIN, gradeTone, hasPartial, neededFinal, officialGrades, outlook, passaDireto, passPlan, PASS, porQueVaiParaAProva, weightsFor } from '../lib/grades';
import { WEEKDAYS } from '../lib/schedule';
import { back } from '../lib/router';
import { aulaMatchesSubject, subjectTone, type Aula, type Parcial, type Subject } from '../lib/suap';
import { TONES } from '../lib/tones';
import { longMonth, parseDay } from '../lib/dates';
import { ParcialValue, StageBar, stageItems, stageSentence } from '../components/Partials';
import { Turma } from '../components/Turma';
import { LessonSheet } from '../components/LessonSheet';
import { SemesterTrack } from '../components/SemesterTrack';
import { Fill } from '../components/Fill';
import { Figurinha } from '../components/Figurinha';
import { reacao } from '../lib/graca';
import { useAlbum, viu } from '../lib/figurinhas';
import { aGosto } from '../lib/memes';
import { memesOn, useVibe } from '../lib/vibe';
import { AnimatePresence, m } from 'motion/react';
import { Button, Card, CountUp, cx, EMPHASIZED, Empty, Icon, IconButton, Item, levelColor, SectionHeader, Skeleton, springBouncy, Stagger } from '../components/ui';

export function SubjectDetail({ code }: { code: string }) {
  const { period } = usePeriod();
  const { data, loading } = useDisciplinas(period);
  const s = data?.find((x) => x.code === code);

  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <IconButton icon="arrow_back" label="Voltar" onClick={() => back('/disciplinas')} />
        <span className="text-sm font-medium text-on-surface-variant">Matérias</span>
      </div>
      {loading && <Skeleton className="h-80" />}
      {data && !s && <Card className="rounded-2xl"><Empty icon="search_off" title="Matéria não encontrada neste período" /></Card>}
      {s && <Detail s={s} />}
    </>
  );
}

function Detail({ s }: { s: Subject }) {
  const { period } = usePeriod();
  const parciais = useParciais(period).data?.[s.code];

  return (
    <Stagger className="grid grid-cols-1 gap-x-4 gap-y-8 xl:grid-cols-12 xl:gap-y-10">
      <Item className="xl:col-span-12"><Hero s={s} parciais={parciais} /><Comentario s={s} /></Item>
      <Item className="xl:col-span-7"><Grades s={s} parciais={parciais} /></Item>
      <Item className="xl:col-span-5"><Absences s={s} /></Item>
      <Item className="xl:col-span-12"><Turma code={s.code} /></Item>
      <Item className="xl:col-span-12"><History s={s} /></Item>
    </Stagger>
  );
}

/** No modo zueira, o app comenta a situação da matéria. */
function Comentario({ s }: { s: Subject }) {
  const vibe = useVibe();
  const { nao } = useAlbum();
  const { memes, frase } = reacao(s, outlook(s));
  const [meme] = aGosto(memes, { amei: [], nao, palavrao: vibe.palavrao });
  const mostra = memesOn(vibe);
  useEffect(() => { if (mostra) viu(meme); }, [mostra, meme]);
  if (vibe.tone !== 'zueira') return null;
  return (
    <div className="mt-1 flex items-center gap-5 rounded-2xl bg-surface-container px-5 py-4 md:px-8">
      {mostra && (
        <m.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: -6 }} transition={{ ...springBouncy, delay: 0.25 }} className="-mt-9 shrink-0">
          <Figurinha id={meme} className="size-24 md:size-28" />
        </m.div>
      )}
      <p className="text-xl leading-[1.2] font-semibold tracking-[-0.01em] text-balance md:text-2xl">{frase}</p>
    </div>
  );
}

/** O que falta para passar, em número grande, e o semestre inteiro da matéria embaixo. */
function Hero({ s, parciais }: { s: Subject; parciais?: Parcial[] }) {
  const t = TONES[subjectTone(s)];
  const plan = passPlan(s, parciais);
  const { o, etapa } = plan;
  const avg = currentAverage(s);
  const official = (s.finalAverage ?? s.average) !== null;
  const status = s.status && !/cursando/i.test(s.status) ? s.status : null;
  const left = s.limit - s.absences;

  let big: ReactNode, caption: string, detail: string | null = stageSentence(plan);
  switch (o.kind) {
    case 'needs':
      if (o.needed > 100) {
        big = <Icon name="trending_down" size={96} />;
        caption = `rumo à ${inst.prova}`;
        detail = `${porQueVaiParaAProva(officialGrades(s), o.stagesLeft > 1 ? 'nas etapas que faltam' : `na N${etapa}`)}.`;
      } else {
        big = o.needed;
        caption = o.stagesLeft > 1 ? `em cada uma das ${o.stagesLeft} etapas que faltam` : `na N${etapa} para passar direto`;
      }
      break;
    case 'secured':
      big = <Icon name="verified" size={96} fill />;
      caption = 'média garantida';
      detail = 'Passa mesmo tirando zero no que falta.';
      break;
    case 'empty':
      big = PASS;
      caption = 'de média em cada etapa para passar';
      detail ??= 'Nenhuma nota lançada ainda.';
      break;
    case 'final':
      big = o.needed ?? '–';
      caption = `na ${inst.prova}`;
      detail = `Média ${Math.round(o.average)}. ${inst.explicaFinal}`;
      break;
    case 'passed':
      big = Math.round(o.average);
      caption = 'aprovado, média final';
      detail = null;
      break;
    case 'failed':
      big = <Icon name="cancel" size={96} fill />;
      caption = o.average !== null && o.average < FINAL_MIN ? 'média abaixo de ' + FINAL_MIN + ', sem final' : 'reprovado';
      detail = null;
      break;
  }

  return (
    <div className={cx('relative overflow-hidden rounded-2xl p-5 md:p-8', t.container, t.onContainer)} style={{ '--track-bg': t.varContainer } as CSSProperties}>
      <div className="flex flex-col gap-x-10 gap-y-7 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0 md:max-w-[62%] md:self-stretch">
          <p className="text-sm font-medium opacity-90">{[s.sigla, `${s.workload} aulas`, `${s.stages} ${s.stages === 1 ? 'etapa' : 'etapas'}`, status].filter(Boolean).join(', ')}</p>
          <h1 className="mt-2 text-[clamp(1.875rem,4.6vw,3.75rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-balance">{s.name}</h1>
          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
            <Fact label={official ? 'média' : 'média até agora'}>{hasPartial(s) && avg !== null && <span className="opacity-65">~</span>}<CountUp value={avg !== null ? Math.round(avg) : null} /></Fact>
            {s.limit > 0 && <Fact label={left < 0 ? 'acima do limite' : left === 1 ? 'falta livre' : 'faltas livres'}><CountUp value={Math.abs(left)} /></Fact>}
            <Fact label="presença"><CountUp value={Math.round(s.attendance)} suffix="%" /></Fact>
          </dl>
        </div>
        <div className="shrink-0 md:max-w-[36%] md:text-right">
          <p className="num flex text-[clamp(5.5rem,11vw,9.5rem)] md:justify-end">{big}</p>
          <p className="mt-3 text-lg leading-6 font-semibold text-balance md:text-xl">{caption}</p>
          {detail && <p className="mt-1.5 text-sm leading-5 text-pretty opacity-90">{detail}</p>}
          {plan.stage?.soma && <div className="mt-5"><StageBar plan={plan} /></div>}
          {s.finalExam === null && o.kind === 'needs' && o.stagesLeft > 1 && etapa && <p className="mt-1.5 text-sm opacity-90">Se for melhor numa, pode ir pior na outra: teste no simulador.</p>}
        </div>
      </div>
      <div className="mt-8 border-t border-current/20 pt-5"><SemesterTrack s={s} parciais={parciais} /></div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col-reverse gap-1.5">
      <dt className="text-[13px] font-medium opacity-90">{label}</dt>
      <dd className="num text-[28px] md:text-[34px]">{children}</dd>
    </div>
  );
}

/**
 * Cada etapa é um cartão que enche até a nota dela e tem a largura do peso: a parte cheia é o quanto ela contribui
 * para a média. A linha marca os 60. Nas etapas abertas, o simulador enche o cartão enquanto a pessoa arrasta.
 */
function Grades({ s, parciais }: { s: Subject; parciais?: Parcial[] }) {
  const w = weightsFor(s.stages);
  const tone = TONES[subjectTone(s)];
  const official = officialGrades(s);
  const missing = official.map((g, i) => (g === null ? i : -1)).filter((i) => i >= 0);
  const [sim, setSim] = useState<Record<number, number>>(() => Object.fromEntries(missing.map((i) => [i, s.grades[i] ?? PASS])));
  const [touched, setTouched] = useState(false);
  const closed = /aprovad|reprovad/i.test(s.status);
  const grades = official.map((g, i) => g ?? sim[i] ?? 0);
  const simAvg = grades.reduce((a, g, i) => a + g * w[i], 0) / w.reduce((a, b) => a + b, 0);
  const many = s.stages > 2;

  return (
    <section className="flex h-full flex-col">
      <SectionHeader title="Notas" action={<span className="text-sm text-on-surface-variant">passa com média {PASS}</span>} />
      <div className={cx('grid flex-1 gap-1 overflow-hidden rounded-2xl', many && 'max-sm:!grid-cols-2')}
        style={{ gridTemplateColumns: [...w.map((x) => `minmax(0, ${x}fr)`), ...(s.finalExam !== null ? ['minmax(0, 2fr)'] : [])].join(' ') }}>
        {s.grades.map((g, i) => {
          const items = stageItems(parciais, i + 1);
          const part = !!s.partial?.[i];
          const open = official[i] === null && !closed;
          const level = open && touched ? sim[i] : g;
          return (
            <div key={i} className="relative flex min-h-64 flex-col overflow-hidden rounded-sm bg-surface-container p-4">
              <span className={tone.text}>{level !== null && <Fill key={touched ? 'sim' : 'nota'} still={touched} value={level / 100} dir="up" className={open ? 'opacity-[.16]' : 'opacity-[.3]'} />}</span>
              {/* A linha da média atravessa todos os cartões na mesma altura */}
              <span className="absolute inset-x-0 border-t-2 border-on-surface/35" style={{ bottom: `${PASS}%` }} aria-hidden>
                {i === 0 && <span className="absolute right-2 bottom-0.5 text-[11px] font-semibold text-on-surface-variant">{PASS}</span>}
              </span>
              <p className="relative text-[13px] font-medium text-on-surface-variant">N{i + 1}, peso {w[i]}</p>
              <p className={cx('num relative mt-2.5 text-[40px] md:text-[48px]', gradeTone(g))}>{g === null ? '–' : <>{part && <span className="opacity-60">~</span>}{g}</>}</p>
              <div className="relative mt-auto pt-10">
                {part && <p className="mb-1.5 text-xs font-medium text-on-surface-variant">até agora</p>}
                {items.length > 0 ? (
                  <ul className="flex flex-col gap-1.5">
                    {items.map((x) => {
                      const d = x.nota === null ? parseDay(x.data) : null;
                      return (
                        <li key={x.sigla} className="flex items-baseline gap-2 text-sm">
                          <span className="shrink-0 font-semibold">{x.sigla}</span>
                          <span className="min-w-0 flex-1 truncate text-[13px] text-on-surface-variant" title={x.tipo}>
                            {x.tipo}{d && `, ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')}`}
                          </span>
                          <ParcialValue x={x} />
                        </li>
                      );
                    })}
                  </ul>
                ) : g === null && <p className="text-[13px] text-on-surface-variant">nada lançado</p>}
              </div>
            </div>
          );
        })}
        {s.finalExam !== null && (
          <div className="relative flex min-h-64 flex-col overflow-hidden rounded-sm bg-warning-container p-4 text-on-warning-container">
            <Fill value={s.finalExam / 100} dir="up" />
            <p className="relative text-[13px] font-medium">{nomeDaProva()}</p>
            <p className="num relative mt-2.5 text-[40px] md:text-[48px]">{s.finalExam}</p>
          </div>
        )}
      </div>

      {missing.length > 0 && !closed && (
        <div className="mt-1 flex flex-col gap-x-8 gap-y-2 rounded-2xl bg-surface-container p-4 sm:flex-row sm:items-center md:px-5">
          <div className="min-w-0 flex-1">
            <p className="font-medium">E se eu tirar…</p>
            {missing.map((i) => (
              <label key={i} className="flex items-center gap-3">
                <span className="w-7 text-sm font-semibold text-on-surface-variant">N{i + 1}</span>
                <input type="range" min={0} max={100} value={sim[i]} onChange={(e) => { setTouched(true); setSim({ ...sim, [i]: Number(e.target.value) }); }}
                  className="slider min-w-0 flex-1" style={{ '--v': `${sim[i]}%`, '--slider': tone.varColor } as CSSProperties} aria-label={`Nota simulada da N${i + 1}`} />
                <span className="num w-14 text-right text-[26px]">{sim[i]}</span>
              </label>
            ))}
          </div>
          <p className="shrink-0 sm:w-40 sm:border-l sm:border-outline-variant/60 sm:pl-6" aria-live="polite">
            <span className="block text-[13px] text-on-surface-variant">a média fica em</span>
            <span className={cx('num mt-2 block text-[44px]', passaDireto(simAvg, grades) ? 'text-success' : simAvg >= FINAL_MIN ? 'text-warning' : 'text-error')}>{Math.round(simAvg)}</span>
            <span className="mt-2 block text-sm font-medium">{passaDireto(simAvg, grades) ? 'passa direto' : simAvg >= FINAL_MIN ? `na ${inst.prova}, precisa de ${neededFinal({ ...s, grades })}` : `sem direito à ${inst.prova}`}</span>
          </p>
        </div>
      )}
    </section>
  );
}

/** Cada marca é uma falta do limite: acesa enquanto está livre, apagada depois de usada. Tocar num dia mostra quantas ele gastaria. */
function Absences({ s }: { s: Subject }) {
  const lvl = absenceLevel(s);
  const c = levelColor[lvl];
  const left = s.limit - s.absences;
  const [day, setDay] = useState<number | null>(null);
  const perDay = new Map<number, number>();
  s.slots.forEach((sl) => perDay.set(sl.day, (perDay.get(sl.day) ?? 0) + sl.lessons));
  const spend = day !== null ? perDay.get(day) ?? 0 : 0;
  const after = left - spend;

  return (
    <section className="flex h-full flex-col">
      <SectionHeader title="Faltas" action={<span className="text-sm text-on-surface-variant">limite de 25%</span>} />
      <Card className="flex flex-1 flex-col rounded-2xl p-5">
        <div className="flex items-end gap-4">
          <p className={cx('num text-[72px]', spend ? (after < 0 ? 'text-error' : after <= 2 ? 'text-warning' : 'text-on-surface') : c.text)}>{spend ? Math.abs(after) : <CountUp value={Math.abs(left)} />}</p>
          <p className="pb-0.5 leading-5 font-medium">
            {after < 0 ? <>{after === -1 ? 'falta' : 'faltas'} acima<br />do limite</> : after === 1 ? <>falta<br />livre</> : <>faltas<br />livres</>}
          </p>
        </div>

        {s.limit > 0 && (
          <>
            <div className="mt-6 grid gap-1" style={{ gridTemplateColumns: `repeat(${Math.min(s.limit, s.limit > 24 ? 15 : 10)}, minmax(0, 1fr))` }} role="img" aria-label={`${Math.max(left, 0)} faltas livres de ${s.limit}`}>
              {Array.from({ length: s.limit }, (_, i) => {
                const used = i < s.absences;
                const would = !used && i < s.absences + spend;
                return (
                  <m.span key={i} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25, ease: EMPHASIZED, delay: i * 0.012 }}
                    className={cx('h-7 rounded-xs transition-colors duration-200', would && 'animate-pulse')} style={{ background: used ? 'var(--md-surface-container-highest)' : would ? 'var(--c-warning)' : c.bar }} />
                );
              })}
            </div>
            <p className="mt-2.5 text-sm text-on-surface-variant tabular">{s.absences} de {s.limit} usadas, {s.workloadDone} de {s.workload} aulas dadas</p>
          </>
        )}

        {perDay.size > 0 && (
          <div className="mt-auto pt-6">
            <p className="mb-2.5 font-medium">E se eu faltar um dia inteiro?</p>
            <div className="flex gap-1">
              {[...perDay.entries()].sort((a, b) => a[0] - b[0]).map(([d, n]) => {
                const on = day === d;
                const times = Math.floor(Math.max(left, 0) / n);
                return (
                  <button key={d} onClick={() => setDay(on ? null : d)} aria-pressed={on}
                    className={cx('state min-w-0 flex-1 rounded-lg px-3 py-2.5 text-left transition-colors', on ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high')}>
                    <span className="block truncate font-semibold">{WEEKDAYS[d]}</span>
                    <span className={cx('block text-[13px]', on ? 'opacity-90' : 'text-on-surface-variant')}>gasta {n}</span>
                    <span className={cx('mt-1 block text-[13px] font-semibold', on ? undefined : left - n < 0 ? 'text-error' : left - n <= 2 ? 'text-warning' : 'text-success')}>{left - n < 0 ? 'estoura' : `ainda dá ${times}×`}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}

/** Histórico de aulas do SUAP (minhas-aulas), por mês: o que foi dado e em quais dias você faltou. */
function History({ s }: { s: Subject }) {
  const { period } = usePeriod();
  const { data, loading, error } = useAulas(period);
  const [onlyAbsent, setOnlyAbsent] = useState(false);
  const [open, setOpen] = useState<Aula | null>(null);

  const mine = useMemo(() => (data ?? []).filter((a: Aula) => aulaMatchesSubject(a, s)), [data, s]);
  const list = onlyAbsent ? mine.filter((a) => a.faltas > 0) : mine;
  const absentDays = mine.filter((a) => a.faltas > 0).length;
  const months = useMemo(() => {
    const out = new Map<string, Aula[]>();
    list.slice(0, 40).forEach((a) => out.set(a.data.slice(0, 7), [...(out.get(a.data.slice(0, 7)) ?? []), a]));
    return [...out.entries()];
  }, [list]);

  return (
    <section>
      <SectionHeader title="Histórico de aulas"
        action={mine.length > 0 && (
          <Button variant={onlyAbsent ? 'tonal' : 'outlined'} size="sm" icon={onlyAbsent ? 'check' : 'filter_list'} onClick={() => setOnlyAbsent(!onlyAbsent)} className="shrink-0 whitespace-nowrap">
            Só faltas ({absentDays})
          </Button>
        )} />
      {loading ? <Skeleton className="h-40" /> : error && !data ? (
        <p className="px-1 text-sm text-on-surface-variant">Não foi possível carregar o histórico.</p>
      ) : list.length === 0 ? (
        <Card className="rounded-2xl"><Empty icon="menu_book" title={onlyAbsent ? 'Nenhuma falta registrada' : 'Sem aulas registradas ainda'}>O {inst.sistema} mostra aqui o conteúdo de cada aula lançada pelo professor.</Empty></Card>
      ) : (
        <div className="grid grid-cols-1 items-start gap-x-8 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
          {months.map(([ym, aulas]) => (
            <section key={ym}>
              <h3 className="border-b-2 border-on-surface/70 px-1 pb-2 text-lg font-semibold first-letter:uppercase">{longMonth(ym).split(' de ')[0]}</h3>
              <ol className="divide-y divide-outline-variant/50">
                {aulas.map((a) => {
                  const d = parseDay(a.data);
                  const missed = a.faltas > 0;
                  return (
                    <li key={a.id}>
                      <button onClick={() => setOpen(a)} className="state flex w-full items-start gap-4 rounded-md px-1 py-3 text-left">
                        <span className={cx('num w-11 shrink-0 pt-1 text-[24px]', missed && 'text-error')}>{d?.getDate() ?? '–'}</span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-[15px] leading-5">{a.conteudo || 'Sem conteúdo informado'}</span>
                          <span className={cx('mt-1 flex items-center gap-1 text-[13px]', missed ? 'font-semibold text-error' : 'text-on-surface-variant')}>
                            {missed && <Icon name="cancel" size={15} fill />}{missed ? `${a.faltas} ${a.faltas === 1 ? 'falta' : 'faltas'} em ` : ''}{a.qtd_aulas} {a.qtd_aulas === 1 ? 'aula' : 'aulas'}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
      <AnimatePresence>
        {open && data && <LessonSheet key={open.id} date={open.data} only={open} aulas={data} subjects={[s]} onClose={() => setOpen(null)} />}
      </AnimatePresence>
    </section>
  );
}
