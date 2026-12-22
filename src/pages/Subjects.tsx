import { inst, nomeDaProva } from '../lib/instituicao';
import { useMemo, useState } from 'react';
import { useAulas, useDisciplinas, useParciais, usePendencias, usePeriod } from '../lib/data';
import { absenceLevel, currentAverage, gradeTone, hasPartial, outlook, passPlan, type GradeOutlook } from '../lib/grades';
import { aulaMatchesSubject, subjectTone, type Aula, type Parcial, type Pendencia, type Subject } from '../lib/suap';
import { parseDay, relativeDay } from '../lib/dates';
import { TONES } from '../lib/tones';
import { Fill } from '../components/Fill';
import { piada } from '../lib/graca';
import { useVoz } from '../lib/vibe';
import { AbsenceMeter, Card, cx, Empty, ErrorNote, Icon, Item, Skeleton, Stagger, Tap } from '../components/ui';
import { Medias } from '../components/Medias';
import { PeriodSelect } from '../components/PeriodSelect';
import { Link } from '../components/Link';
import { ParcialValue, stageItems } from '../components/Partials';

type Sort = 'nome' | 'faltas' | 'media';
type Filter = 'todas' | 'risco' | 'final' | 'ok';

const isRisk = (s: Subject) => { const l = absenceLevel(s); return l === 'critical' || l === 'over' || l === 'caution'; };
const isFinal = (s: Subject) => { const o = outlook(s); return o.kind === 'final' || (o.kind === 'needs' && o.needed > 100); };
const isOk = (s: Subject) => { const o = outlook(s); return o.kind === 'passed' || o.kind === 'secured'; };

const ORDENS: Record<Sort, string> = { nome: 'A–Z', media: 'Menor média', faltas: 'Mais faltas' };
const FILTROS: { id: Exclude<Filter, 'todas'>; rotulo: () => string; cor: string }[] = [
  { id: 'risco', rotulo: () => 'Muitas faltas', cor: 'bg-error text-on-error' },
  { id: 'final', rotulo: () => `Rumo à ${inst.prova === 'prova final' ? 'final' : inst.prova}`, cor: 'bg-warning-container text-on-warning-container' },
  { id: 'ok', rotulo: () => 'Garantidas', cor: 'bg-primary text-on-primary' },
];

export function Subjects() {
  const v = useVoz();
  const { period, current } = usePeriod();
  const pending = usePendencias();
  const { data, error, loading, refresh } = useDisciplinas(period);
  const { data: aulas } = useAulas(period);
  const { data: parciais } = useParciais(period);
  const [sort, setSort] = useState<Sort>('nome');
  const [filter, setFilter] = useState<Filter>('todas');

  const counts = useMemo(() => {
    const l = data ?? [];
    return {
      risco: l.filter(isRisk).length,
      final: l.filter(isFinal).length,
      ok: l.filter(isOk).length,
    };
  }, [data]);

  const dentro = (s: Subject) => filter === 'todas' || (filter === 'risco' ? isRisk(s) : filter === 'final' ? isFinal(s) : isOk(s));
  const ordenadas = useMemo(() => {
    const l = [...(data ?? [])];
    if (sort === 'faltas') l.sort((a, b) => (a.limit - a.absences) - (b.limit - b.absences));
    if (sort === 'media') l.sort((a, b) => (currentAverage(a) ?? 101) - (currentAverage(b) ?? 101));
    return l;
  }, [data, sort]);
  const list = ordenadas.filter(dentro);
  // O que ainda falta refazer vem antes das matérias; o que já está sendo refeito é só lembrete e vai para o fim
  const devendo = !!pending?.some((p) => p.status === 'devendo');
  const pendentes = period?.label === current?.label && pending && pending.length > 0 ? <Pending list={pending} /> : null;

  return (
    <>
      <header className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-[min(9.4vw,40px)] leading-none font-bold tracking-[-0.045em] md:text-[56px]">Matérias</h1>
        <PeriodSelect />
      </header>

      {loading && <Skeleton className="mb-6 h-80" />}
      {data && data.length > 0 && (
        <section aria-label="Médias" className="mb-6 rounded-[32px] bg-surface-container p-4 pt-5 sm:p-6">
          <Medias list={ordenadas} dentro={dentro} />
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {FILTROS.filter((f) => counts[f.id] > 0).map((f) => {
              const on = filter === f.id;
              return (
                <button key={f.id} type="button" aria-pressed={on} onClick={() => setFilter(on ? 'todas' : f.id)}
                  className={cx('state flex h-11 items-center gap-2 rounded-full pr-4 pl-1.5 text-sm font-semibold transition-colors', on ? 'bg-on-surface text-surface' : 'bg-surface-container-highest text-on-surface')}>
                  <span className={cx('num grid size-8 place-items-center rounded-full text-base', f.cor)}>{counts[f.id]}</span>
                  {f.rotulo()}{on && <Icon name="close" size={18} />}
                </button>
              );
            })}
            <label className="state relative ml-auto inline-flex h-11 items-center gap-1 rounded-full pr-2 pl-3 text-sm font-semibold text-on-surface-variant">
              {ORDENS[sort]}<Icon name="arrow_drop_down" size={20} />
              <span className="sr-only">Ordenar por</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="absolute inset-0 w-full cursor-pointer opacity-0">
                {(Object.keys(ORDENS) as Sort[]).map((o) => <option key={o} value={o}>{ORDENS[o]}</option>)}
              </select>
            </label>
          </div>
        </section>
      )}

      {devendo && pendentes}

      {error && !data && <ErrorNote error={error} onRetry={refresh} />}
      {loading && <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-96" />)}</div>}
      {data && list.length === 0 && <Card className="rounded-2xl"><Empty icon="school" title={data.length ? v('Nenhuma matéria nesse filtro', piada('semMateria')) : 'Nenhuma matéria neste período'} /></Card>}

      {list.length > 0 && (
        <Stagger key={sort + filter + (period?.label ?? '')} className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => <Item key={s.code}><SubjectCard s={s} last={aulas?.find((a) => aulaMatchesSubject(a, s))} parciais={parciais?.[s.code]} /></Item>)}
        </Stagger>
      )}
      {!devendo && pendentes && <div className="mt-6">{pendentes}</div>}
    </>
  );
}

/** Matérias reprovadas em períodos anteriores que ainda não têm aprovação: o que falta refazer e o que já está sendo refeito. */
function Pending({ list }: { list: Pendencia[] }) {
  const owing = list.filter((p) => p.status === 'devendo').length;
  return (
    <section className="mb-5 rounded-2xl bg-surface-container p-5">
      <h2 className="flex items-center gap-2 font-medium">
        <Icon name="history_edu" size={20} className="text-warning" />
        {owing > 0 ? `${owing} ${owing === 1 ? 'matéria para refazer' : 'matérias para refazer'}` : 'Reprovações que você já está refazendo'}
      </h2>
      <ul className="mt-2 divide-y divide-outline-variant/50">
        {list.map((p) => {
          const body = (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{p.name}</span>
                <span className="block text-xs text-on-surface-variant">Reprovada em {p.periodo}{/falta/i.test(p.situacao) ? ' · por falta' : p.media !== null && ` · média ${Math.round(p.media)}`}</span>
              </span>
              <span className={cx('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium', p.status === 'refazendo' ? 'bg-primary-container text-on-primary-container' : 'bg-warning-container text-on-warning-container')}>
                {p.status === 'refazendo' ? 'refazendo agora' : 'falta refazer'}
              </span>
            </>
          );
          const cls = 'flex items-center gap-3 rounded-md py-3';
          return (
            <li key={p.code}>
              {p.atual ? <Link to={`/disciplinas/${p.atual}`} label={p.name} className={cx('state', cls)}>{body}</Link> : <div className={cls}>{body}</div>}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-on-surface-variant">Pelo seu boletim de todos os períodos. Se a matéria mudou de código na matriz, confira no {inst.sistema}.</p>
    </section>
  );
}

export function outlookLabel(o: GradeOutlook, etapa?: number | null): { text: string; tone: string; icon: string } {
  switch (o.kind) {
    case 'passed': return { text: 'Aprovado', tone: 'text-success', icon: 'verified' };
    case 'failed': return { text: 'Reprovado', tone: 'text-error', icon: 'cancel' };
    case 'final': return { text: nomeDaProva(), tone: 'text-warning', icon: 'edit_note' };
    case 'secured': return { text: 'Média garantida', tone: 'text-success', icon: 'verified' };
    case 'needs': return o.needed > 100
      ? { text: `Vai para a ${inst.prova === 'prova final' ? 'final' : inst.prova}`, tone: 'text-error', icon: 'trending_down' }
      : { text: `Precisa de ${o.needed} ${o.stagesLeft > 1 ? 'por etapa' : etapa ? `na N${etapa}` : 'na próxima'}`, tone: o.needed > 75 ? 'text-warning' : 'text-on-surface-variant', icon: 'target' };
    default: return { text: 'Sem notas ainda', tone: 'text-on-surface-variant', icon: 'hourglass_empty' };
  }
}

/**
 * A matéria num cartão: em cima, o cartão cheio até a média; embaixo, cada etapa com as avaliações dela e as faltas.
 * Horário, sala e carga horária ficam na tela da matéria.
 */
function SubjectCard({ s, last, parciais }: { s: Subject; last?: Aula; parciais?: Parcial[] }) {
  const lastDay = parseDay(last?.data);
  const t = TONES[subjectTone(s)];
  const plan = passPlan(s, parciais);
  // As etapas abertas já entram em `grades` como nota até agora (marcadas em `partial`)
  const avg = currentAverage(s);
  const label = outlookLabel(plan.o, plan.etapa);
  const etapas = [
    ...s.grades.map((nota, i) => ({ nome: `N${i + 1}`, nota, parcial: !!s.partial?.[i], itens: stageItems(parciais, i + 1) })),
    ...(s.finalExam !== null ? [{ nome: 'Final', nota: s.finalExam, parcial: false, itens: stageItems(parciais, 5) }] : []),
  ];

  return (
    <Tap to={`/disciplinas/${s.code}`} className="flex h-full flex-col rounded-2xl bg-surface-container">
      <div className={cx('relative flex min-h-44 flex-col justify-between gap-5 overflow-hidden p-5', t.container, t.onContainer)}>
        {avg !== null && <Fill value={avg / 100} />}
        <h2 className="relative line-clamp-3 text-[22px] leading-[1.1] font-semibold tracking-[-0.015em] text-balance">{s.name}</h2>
        <div className="relative flex items-end justify-between gap-4">
          <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold"><Icon name={label.icon} size={20} fill />{label.text}</p>
          {avg !== null && (
            <p className="shrink-0 text-right">
              <span className="num block text-[3.25rem]">{hasPartial(s) && <span className="opacity-60">~</span>}{Math.round(avg)}</span>
              <span className="mt-1.5 block text-xs font-medium">{plan.o.kind === 'passed' || plan.o.kind === 'failed' ? 'média final' : 'média até agora'}</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-5 p-5">
        <dl className={cx('grid gap-x-6 gap-y-4', etapas.length > 3 ? 'grid-cols-4 gap-x-3' : etapas.length === 3 ? 'grid-cols-3 gap-x-4' : 'grid-cols-2')}>
          {etapas.map((e) => (
            <div key={e.nome} className="min-w-0">
              <dt className="text-xs font-medium text-on-surface-variant">{e.nome}{e.parcial && ', parcial'}</dt>
              <dd>
                <span className={cx('num mt-1.5 block text-[26px]', e.nota === null ? 'text-outline-variant' : gradeTone(e.nota))}>{e.nota === null ? '–' : Math.round(e.nota)}</span>
                {e.itens.length > 0 && (
                  <ul className="mt-2.5 flex flex-col gap-1 text-[13px]">
                    {e.itens.map((x) => (
                      <li key={x.sigla} className="flex items-baseline gap-2">
                        <span className="min-w-0 flex-1 truncate text-on-surface-variant">{x.tipo}</span>
                        <ParcialValue x={x} />
                      </li>
                    ))}
                  </ul>
                )}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-auto flex flex-col gap-4">
          {last && (
            <p className="line-clamp-2 text-[13px] leading-[1.35] text-on-surface-variant">
              <span className={cx('font-medium first-letter:uppercase', last.faltas > 0 ? 'text-error' : 'text-on-surface')}>{lastDay ? relativeDay(lastDay) : 'última aula'}{last.faltas > 0 && `, ${last.faltas} ${last.faltas === 1 ? 'falta' : 'faltas'}`}. </span>
              {last.conteudo || 'Conteúdo não informado'}
            </p>
          )}
          <AbsenceMeter used={s.absences} limit={s.limit} level={absenceLevel(s)} />
        </div>
      </div>
    </Tap>
  );
}
