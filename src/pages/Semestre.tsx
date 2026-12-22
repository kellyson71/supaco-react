import { inst } from '../lib/instituicao';
import type { ReactNode } from 'react';
import { m } from 'motion/react';
import { useCalendario, useCurrentSubjects, useDisciplinas, usePendencias, usePeriod, useTurmas } from '../lib/data';
import { daysBetween, longDate, parseDay } from '../lib/dates';
import { useNow } from '../lib/hooks';
import { previa, type Previa } from '../lib/previa';
import { formatDuration, shortRoom, toMin, WEEKDAYS, WEEKDAYS_SHORT } from '../lib/schedule';
import { shortName, subjectTone, type Subject } from '../lib/suap';
import { TONES } from '../lib/tones';
import { useVoz } from '../lib/vibe';
import { Card, cx, EMPHASIZED, Empty, Icon, SectionHeader, Shape, Skeleton, Tap } from '../components/ui';

/** A chegada do semestre: quem vem aí, com quem e onde, e como a semana vai ficar. Depois das primeiras semanas, vira o raio-x da grade. */
export function Semestre() {
  const now = useNow(60_000);
  const v = useVoz();
  const { current, periods } = usePeriod();
  const { data: subjects } = useCurrentSubjects();
  const { data: cal } = useCalendario(current);
  const { data: anteriores } = useDisciplinas(periods[1]);
  if (!subjects || !current) return <Skeleton className="h-[34rem]" />;
  if (!subjects.length) {
    return <Card className="rounded-2xl"><Empty icon="hourglass_empty" title={`As matérias de ${current.label} ainda não saíram`}>Assim que o {inst.sistema} abrir o semestre, elas aparecem aqui com professor, sala e a prévia da grade.</Empty></Card>;
  }
  const inicio = parseDay(cal?.data_inicio);
  const faltam = inicio ? daysBetween(now, inicio) : null;
  const novo = faltam !== null && faltam > -21;
  const p = previa(subjects);
  const antes = anteriores?.length ? previa(anteriores).aulas : null;

  return (
    <div className="flex flex-col gap-10">
      <section className="relative isolate flex min-h-[22rem] flex-col justify-between overflow-hidden rounded-2xl bg-tertiary-container p-6 text-on-tertiary-container md:min-h-[27rem] md:p-10">
        {subjects.slice(0, 7).map((s, i) => (
          // Cada matéria entra como uma peça; juntas, elas montam o semestre
          <m.span key={s.code} aria-hidden initial={{ y: -420, rotate: -60 }} animate={{ y: 0, rotate: [-14, 9, -5, 17, -11, 6, -18][i] }} transition={{ type: 'spring', stiffness: 90, damping: 13, delay: 0.15 + i * 0.1 }}
            className={cx('absolute -z-10', TONES[subjectTone(s)].text)} style={{ right: `${[2, 21, 9, 33, -3, 26, 42][i]}%`, bottom: `${[6, 2, 38, 30, 64, 60, 5][i]}%` }}>
            <Shape shape={(['cookie', 'flower', 'clover', 'sunny', 'soft'] as const)[i % 5]} size={[190, 150, 170, 120, 150, 110, 100][i]} className="max-md:scale-60 max-md:opacity-25" />
          </m.span>
        ))}
        <div className="max-w-[44rem]">
          <p className="text-sm font-semibold">{novo ? (faltam! > 0 ? 'Semestre novo' : 'Primeiras semanas') : 'Sua semana neste semestre'}</p>
          <h1 className="num mt-4 text-[clamp(4.5rem,15vw,12rem)]">{current.label}</h1>
        </div>
        <p className="max-w-[30rem] text-xl leading-7 font-semibold text-balance md:text-3xl md:leading-9">
          {subjects.length} {subjects.length === 1 ? 'matéria' : 'matérias'}, {p.aulas} aulas por semana.{' '}
          {faltam !== null && faltam > 0
            ? v(`Começa em ${faltam} ${faltam === 1 ? 'dia' : 'dias'}, ${longDate(inicio!)}.`, `${faltam} ${faltam === 1 ? 'dia' : 'dias'} pra fingir que não viu isso.`)
            : novo ? v('Boa volta às aulas.', 'esse vai ser diferente. você disse isso no outro também') : antes !== null && antes !== p.aulas ? v(`${Math.abs(p.aulas - antes)} ${p.aulas > antes ? 'a mais' : 'a menos'} que no semestre passado.`, p.aulas > antes ? `${p.aulas - antes} a mais que antes. força` : `${antes - p.aulas} a menos que antes. suspeito`) : ''}
        </p>
      </section>
      {p.aulas > 0 && <Grade p={p} subjects={subjects} />}
      <Materias subjects={subjects} anteriores={anteriores} />
    </div>
  );
}

// ---------- Prévia da grade ----------

function Grade({ p, subjects }: { p: Previa; subjects: Subject[] }) {
  const v = useVoz();
  const cheios = p.dias.filter((d) => d.items.length);
  const de = Math.floor(Math.min(...cheios.map((d) => d.inicio)) / 60) * 60, ate = Math.ceil(Math.max(...cheios.map((d) => d.fim)) / 60) * 60;
  const y = (min: number) => `${((min - de) / (ate - de)) * 100}%`;
  const horas = Array.from({ length: (ate - de) / 60 + 1 }, (_, i) => de + i * 60).filter((_, i, l) => l.length <= 8 || i % 2 === 0);
  const tom = (code: string) => TONES[subjectTone(subjects.find((s) => s.code === code)!)];
  const dia = (d: number) => WEEKDAYS[d];
  const hhmm = (min: number) => `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`;
  const maior = [...p.janelas].sort((a, b) => b.min - a.min)[0];

  const fatos: { icon: string; titulo: string; sub: string; cls: string }[] = [
    ...(p.livres.length ? [{ icon: 'weekend', titulo: p.livres.length === 1 ? `${dia(p.livres[0])} livre` : `${p.livres.length} dias livres`, sub: v(p.livres.length === 1 ? 'Nenhuma aula o dia todo.' : p.livres.map(dia).join(', '), 'já pode marcar compromisso com o sofá'), cls: 'bg-success-container text-on-success-container' }] : []),
    ...(p.pesado ? [{ icon: 'bolt', titulo: `${dia(p.pesado.d)} é o dia pesado`, sub: v(`${p.pesado.aulas} aulas, das ${hhmm(p.pesado.inicio)} às ${hhmm(p.pesado.fim)}.`, `${p.pesado.aulas} aulas. leva lanche e um motivo`), cls: 'bg-error-container text-on-error-container' }] : []),
    ...(p.tarde ? [{ icon: 'bedtime', titulo: `Durma mais ${p.tarde.d === 6 ? 'no' : 'na'} ${dia(p.tarde.d).toLowerCase()}`, sub: v(`A primeira aula é só às ${hhmm(p.tarde.inicio)}.`, `só começa às ${hhmm(p.tarde.inicio)}. o despertador também merece folga`), cls: 'bg-secondary-container text-on-secondary-container' }] : []),
    ...(maior ? [{ icon: 'coffee', titulo: `Janela de ${formatDuration(maior.min)}`, sub: v(`${dia(maior.d)}, das ${hhmm(toMin(maior.de))} às ${hhmm(toMin(maior.ate))}${p.janelas.length > 1 ? `, e mais ${p.janelas.length - 1} na semana` : ''}.`, `${dia(maior.d).toLowerCase()}, das ${hhmm(toMin(maior.de))} às ${hhmm(toMin(maior.ate))}. dá pra estudar. não vai`), cls: 'bg-tertiary-container text-on-tertiary-container' }] : []),
  ];

  return (
    <section>
      <SectionHeader title="Como fica a semana" />
      {fatos.length > 0 && (
        <ul className="mb-1 grid grid-cols-2 gap-1 overflow-hidden rounded-t-2xl xl:auto-cols-fr xl:grid-flow-col">
          {fatos.map((f) => (
            <li key={f.icon} className={cx('flex min-h-36 flex-col justify-between gap-5 rounded-sm p-4 last:odd:max-xl:col-span-2 md:p-5', f.cls)}>
              <Icon name={f.icon} size={30} fill />
              <span><span className="block text-xl leading-6 font-semibold tracking-tight text-balance">{f.titulo}</span><span className="mt-1.5 block text-sm leading-5 font-medium text-pretty">{f.sub}</span></span>
            </li>
          ))}
        </ul>
      )}
      <div className={cx('bg-surface-container-low p-3 md:p-6', fatos.length ? 'rounded-t-sm rounded-b-2xl' : 'rounded-2xl')}>
        <div className="flex gap-1.5 pl-9 md:gap-2 md:pl-14">
          {p.dias.map((d) => <p key={d.d} className={cx('flex-1 pb-3 text-center text-sm font-semibold', !d.items.length && 'text-on-surface-variant')}><span className="md:hidden">{WEEKDAYS_SHORT[d.d]}</span><span className="max-md:hidden">{WEEKDAYS[d.d]}</span></p>)}
        </div>
        <div className="relative flex h-[26rem] gap-1.5 pl-9 md:h-[32rem] md:gap-2 md:pl-14">
          {horas.map((h) => <span key={h} aria-hidden className="absolute inset-x-0 border-t border-outline-variant/40 text-xs font-medium text-on-surface-variant tabular" style={{ top: y(h) }}><span className="absolute -top-2 left-0 bg-surface-container-low pr-1.5">{h / 60}h</span></span>)}
          {p.dias.map((d, n) => (
            <ol key={d.d} aria-label={WEEKDAYS[d.d]} className="relative flex-1">
              {!d.items.length && <li className="absolute inset-0 flex items-center justify-center rounded-xl bg-success-container/50 text-center text-sm font-semibold text-on-success-container [writing-mode:vertical-rl] md:[writing-mode:horizontal-tb]">livre</li>}
              {p.janelas.filter((j) => j.d === d.d).map((j) => (
                <li key={j.de} className="absolute inset-x-0 flex items-center justify-center rounded-lg border-2 border-dashed border-outline-variant text-center text-xs font-medium text-on-surface-variant" style={{ top: `calc(${y(toMin(j.de))} + 3px)`, bottom: `calc(100% - ${y(toMin(j.ate))} + 3px)` }}><span className="max-md:hidden">{formatDuration(j.min)} de janela</span></li>
              ))}
              {d.items.map((c, i) => (
                <m.li key={c.code + c.start} initial={{ scaleY: 0, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }} transition={{ duration: 0.5, ease: EMPHASIZED, delay: 0.1 + n * 0.07 + i * 0.05 }}
                  title={`${c.subject}, ${c.start} às ${c.end}`} style={{ top: y(toMin(c.start)), height: `calc(${y(toMin(c.end))} - ${y(toMin(c.start))} - 2px)` }}
                  className={cx('absolute inset-x-0 origin-top overflow-hidden rounded-lg p-1.5 max-md:flex max-md:items-start max-md:justify-center md:rounded-xl md:p-2.5', tom(c.code).color, tom(c.code).on)}>
                  <span className="text-[13px] leading-[1.15] font-semibold max-md:max-h-full max-md:[writing-mode:vertical-rl] md:line-clamp-3 md:text-sm md:leading-[1.2]">{shortName(c.subject)}</span>
                  <span className="mt-0.5 block text-xs font-medium tabular max-md:hidden">{c.start}</span>
                </m.li>
              ))}
            </ol>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------- Matérias ----------

function Materias({ subjects, anteriores }: { subjects: Subject[]; anteriores: Subject[] | undefined }) {
  const v = useVoz();
  const { data: turmas } = useTurmas(subjects.map((s) => s.code));
  const { data: antigas } = useTurmas(anteriores?.map((s) => s.code));
  const pend = usePendencias();
  const conhecidos = new Set(Object.values(antigas ?? {}).flatMap((t) => t.professores.map((p) => p.matricula)));
  const colegas = new Set(Object.values(antigas ?? {}).flatMap((t) => t.colegas.map((p) => p.matricula)));
  return (
    <section>
      <SectionHeader title={v('Quem vem aí', 'os envolvidos')} />
      <ul className="grid gap-1 overflow-hidden rounded-2xl md:grid-cols-2 xl:grid-cols-3">
        {subjects.map((s) => {
          const t = TONES[subjectTone(s)], turma = turmas?.[s.code];
          const prof = turma?.professores[0];
          const iguais = turma?.colegas.filter((p) => colegas.has(p.matricula)).length ?? 0;
          const refaz = pend?.some((x) => x.sigla && x.sigla === s.sigla);
          const dias = [...new Set(s.slots.map((x) => WEEKDAYS_SHORT[x.day].toLowerCase()))].join(', ');
          return (
            <li key={s.code}>
              <Tap to={`/disciplinas/${s.code}`} className={cx('flex h-full min-h-60 flex-col justify-between gap-6 rounded-sm p-5', t.container, t.onContainer)}>
                <span>
                  <span className="block text-2xl leading-7 font-semibold tracking-tight text-balance">{s.name}</span>
                  {prof && <span className="mt-2 block leading-5 font-medium">com {prof.nome}</span>}
                </span>
                <span className="flex flex-col gap-1.5 text-sm font-medium">
                  {refaz && <Linha icon="event_repeat">{v('Segunda chance nesta matéria', 'a revanche')}</Linha>}
                  {prof && conhecidos.has(prof.matricula) && <Linha icon="history_edu">{v('Já deu aula para você', 'vocês já se conhecem')}</Linha>}
                  {iguais > 1 && <Linha icon="groups">{iguais - 1} colegas do semestre passado</Linha>}
                  <Linha icon="schedule">{dias ? `${dias}, ${s.workload} h no total` : `${s.workload} h no total`}</Linha>
                  {s.rooms[0] && <Linha icon="location_on">{shortRoom(s.rooms[0])}</Linha>}
                </span>
              </Tap>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const Linha = ({ icon, children }: { icon: string; children: ReactNode }) => <span className="flex items-start gap-2"><Icon name={icon} size={18} fill className="mt-px" /><span>{children}</span></span>;
