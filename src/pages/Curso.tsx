import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { m } from 'motion/react';
import { useAluno, useHistorico, usePeriod, useRequisitos } from '../lib/data';
import { aprovada, escada, reprovada, type Degrau, type Escada } from '../lib/curso';
import { graduationForecast } from '../lib/semester';
import type { Cursada } from '../lib/suap';
import { TONES, toneFor } from '../lib/tones';
import { useVoz } from '../lib/vibe';
import { Avatar } from '../components/Avatar';
import { Fill } from '../components/Fill';
import { CountUp, cx, EMPHASIZED, ErrorNote, Icon, SectionHeader, Skeleton, Tap, TopTitle } from '../components/ui';

/** O curso inteiro numa escada: cada semestre é um degrau feito das matérias aprovadas nele, até a formatura no alto. */
export function Curso() {
  const { data: hist, error, refresh } = useHistorico();
  const { data: req } = useRequisitos();
  const { data: aluno } = useAluno();
  const { periods } = usePeriod();
  const v = useVoz();
  const e = useMemo(() => (hist && req && periods.length ? escada(hist, periods, req, aluno) : null), [hist, req, periods, aluno]);
  const f = req && periods.length ? graduationForecast(req, periods, aluno) : null;
  const [sel, setSel] = useState<string | null>(null);
  const atual = e?.degraus.find((d) => d.estado === 'atual');
  const aberto = e?.degraus.find((d) => d.label === sel && d.estado !== 'futuro') ?? atual;

  return (
    <>
      <TopTitle sub="Você" title="Linha do tempo do curso" />
      {error && !hist && <ErrorNote error={error} onRetry={refresh} />}
      {!e ? !error && <Skeleton className="h-[34rem]" /> : (
        <>
          <section aria-label="Escada do curso" className="overflow-hidden rounded-2xl bg-surface-container-low">
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 p-5 md:p-8 md:pb-0">
              <p>
                <span className="num text-[clamp(4.5rem,11vw,9rem)]"><CountUp value={Math.round((e.cumprida / e.total) * 100)} suffix="%" /></span>
                <span className="mt-3 block max-w-[24rem] text-[17px] leading-6 font-medium text-pretty">{v(`${e.cumprida} de ${e.total} horas do curso`, `${e.total - e.cumprida} horas pra nunca mais ouvir falar de chamada`)}</span>
              </p>
              <dl className="flex flex-wrap gap-x-9 gap-y-3">
                {e.formatura && <Dado label="formatura prevista">{e.formatura}</Dado>}
                {f && <Dado label="horas por semestre">{f.pace}</Dado>}
                {e.melhor && <Dado label="melhor semestre">{e.melhor}</Dado>}
              </dl>
            </div>
            <Degraus e={e} sel={aberto?.label} onSel={setSel} />
          </section>
          {aberto && <Semestre key={aberto.label} d={aberto} melhor={e.melhor === aberto.label} />}
          {e.outras > 0 && <p className="mt-5 max-w-2xl text-sm leading-5 text-on-surface-variant">A faixa na base são {e.outras} horas que não vieram de matérias do boletim, como seminários, extensão e aproveitamentos. A previsão de formatura segue o seu ritmo até aqui.</p>}
        </>
      )}
    </>
  );
}

const Dado = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-col-reverse"><dt className="mt-1.5 text-[13px] font-medium text-on-surface-variant">{label}</dt><dd className="num text-[28px] md:text-[36px]">{children}</dd></div>
);

function Degraus({ e, sel, onSel }: { e: Escada; sel: string | undefined; onSel: (l: string) => void }) {
  const pct = (h: number) => `${(h / e.total) * 100}%`;
  const rolo = useRef<HTMLDivElement>(null);
  // Em tela estreita a escada rola: começa no semestre de agora
  useEffect(() => {
    const el = rolo.current, aqui = el?.querySelector<HTMLElement>('[data-atual]');
    if (el && aqui) el.scrollLeft = aqui.offsetLeft - el.clientWidth / 2 + aqui.clientWidth / 2;
  }, []);
  return (
    <div ref={rolo} className="no-scrollbar relative overflow-x-auto">
      <ol className="flex min-w-full gap-[3px] px-5 pt-24 md:px-8">
        {e.degraus.map((d, i) => {
          const futuro = d.estado === 'futuro', atual = d.estado === 'atual', on = d.label === sel;
          const feitas = d.materias.filter(aprovada);
          const cursando = d.materias.filter((c) => !aprovada(c) && !reprovada(c)).reduce((a, c) => a + c.ch, 0);
          // As camadas de antes continuam por baixo, apagadas: dá para seguir cada matéria até o fim da escada
          const antes = e.degraus.slice(0, i).flatMap((x) => x.materias.filter(aprovada));
          const ultimo = i === e.degraus.length - 1;
          const conteudo = (
            <>
              <span className="relative block h-[19rem] md:h-[24rem]">
                {/* O que já estava feito antes deste semestre */}
                <span aria-hidden className={cx('absolute inset-x-0 bottom-0 flex flex-col-reverse gap-[2px] overflow-hidden rounded-b-sm transition-opacity duration-300', futuro ? 'opacity-[.16]' : on ? 'opacity-60' : 'opacity-35')} style={{ height: pct(d.base) }}>
                  {e.outras > 0 && <span className="min-h-0 basis-0 bg-outline" style={{ flexGrow: e.outras }} />}
                  {antes.map((c) => <span key={c.code} className={cx('min-h-0 basis-0', TONES[toneFor(c.sigla || c.code)].color)} style={{ flexGrow: c.ch || 1 }} />)}
                  {/* Nos degraus que ainda vêm, o que falta fazer até ali */}
                  {futuro && <span className="min-h-0 basis-0" style={{ flexGrow: Math.max(0, d.base - e.outras - antes.reduce((a, c) => a + c.ch, 0)) }} />}
                </span>
                {futuro ? (
                  <span aria-hidden className="absolute inset-x-0 rounded-t-xl border-2 border-dashed border-outline-variant" style={{ bottom: pct(d.base), height: pct(d.topo - d.base) }} />
                ) : (
                  <m.span aria-hidden initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.7, ease: EMPHASIZED, delay: 0.1 + i * 0.12 }}
                    className="absolute inset-x-0 flex origin-bottom flex-col-reverse gap-[2px] overflow-hidden rounded-t-xl pt-0" style={{ bottom: `calc(${pct(d.base)} + 2px)`, height: pct(d.topo - d.base) }}>
                    {feitas.map((c) => <span key={c.code} className={cx('min-h-0 basis-0', TONES[toneFor(c.sigla || c.code)].color)} style={{ flexGrow: c.ch || 1 }} />)}
                  </m.span>
                )}
                {atual && cursando > 0 && <span aria-hidden className="absolute inset-x-0 rounded-t-xl bg-primary/20" style={{ bottom: `calc(${pct(d.topo)} + 2px)`, height: pct(cursando) }} />}
                <span className="absolute inset-x-0 flex flex-col items-center gap-1.5 pb-2.5" style={{ bottom: `calc(${pct(d.topo + (atual ? cursando : 0))} + 2px)` }}>
                  {atual && <Avatar size={44} link={false} />}
                  {ultimo && futuro && <Icon name="school" size={34} fill className="text-primary" />}
                  {d.media !== null && <span className="num text-[22px] md:text-[30px]">{Math.round(d.media)}</span>}
                </span>
              </span>
              <span className={cx('relative block pt-3 pb-4 text-center text-[13px] font-semibold tabular md:text-sm', futuro && 'font-medium text-on-surface-variant', on && 'text-primary')}>
                {d.label}
                <span className="block text-xs font-medium text-on-surface-variant">{atual ? 'agora' : ultimo && futuro ? 'formatura' : d.reprovadas ? `${d.reprovadas} para refazer` : '\u00a0'}</span>
              </span>
            </>
          );
          return (
            <li key={d.label} data-atual={atual || undefined} className="min-w-[4.75rem] flex-1">
              {futuro ? <div>{conteudo}</div> : (
                <button type="button" aria-pressed={on} onClick={() => onSel(d.label)} aria-label={`${d.label}: ${d.aprovadas} aprovadas${d.media !== null ? `, média ${Math.round(d.media)}` : ''}`} className="block w-full cursor-pointer rounded-xl outline-offset-4">{conteudo}</button>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** O degrau aberto: os números do semestre e cada matéria cheia até a média. */
function Semestre({ d, melhor }: { d: Degrau; melhor: boolean }) {
  const { setPeriod } = usePeriod();
  const lista = [...d.materias].sort((a, b) => (b.media ?? -1) - (a.media ?? -1));
  const situacao = (c: Cursada) => (aprovada(c) ? 'aprovado' : reprovada(c) ? 'reprovado' : 'cursando');
  return (
    <m.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EMPHASIZED }} className="mt-9">
      <SectionHeader title={`${d.label}${melhor ? ', seu melhor semestre' : d.estado === 'atual' ? ', agora' : ''}`} />
      <dl className="mb-5 flex flex-wrap gap-x-10 gap-y-3">
        {d.media !== null && <Dado label="média geral"><CountUp value={Math.round(d.media)} /></Dado>}
        {d.presenca !== null && <Dado label="presença"><CountUp value={Math.round(d.presenca * 100)} suffix="%" /></Dado>}
        <Dado label={d.faltas === 1 ? 'falta' : 'faltas'}><CountUp value={d.faltas} /></Dado>
        <Dado label="aprovadas"><CountUp value={d.aprovadas} /><span className="ml-1 text-lg opacity-60">/{d.materias.length}</span></Dado>
        {d.topo > d.base && <Dado label="horas somadas"><CountUp value={d.topo - d.base} /></Dado>}
      </dl>
      <ul className="grid gap-1 overflow-hidden rounded-2xl md:grid-cols-2">
        {lista.map((c) => {
          const s = situacao(c), t = TONES[toneFor(c.sigla || c.code)];
          return (
            <li key={c.code} onClickCapture={() => setPeriod(c.periodo)}>
              <Tap to={`/disciplinas/${c.code}`} className={cx('flex h-full min-h-24 items-center justify-between gap-4 rounded-sm p-4 md:px-5', s === 'reprovado' ? 'bg-error-container text-on-error-container' : cx(t.container, t.onContainer))}>
                {c.media !== null && <Fill value={c.media / 100} />}
                <span className="relative min-w-0">
                  <span className="line-clamp-2 leading-5 font-semibold text-balance">{c.name}</span>
                  <span className="mt-1 flex items-center gap-1 text-[13px] font-medium"><Icon name={s === 'aprovado' ? 'check' : s === 'reprovado' ? 'close' : 'hourglass_top'} size={16} weight={700} />{s}, {c.ch} h{c.faltas > 0 && `, ${c.faltas} ${c.faltas === 1 ? 'falta' : 'faltas'}`}</span>
                </span>
                <span className="num relative text-[2.5rem]">{c.media !== null ? Math.round(c.media) : '–'}</span>
              </Tap>
            </li>
          );
        })}
      </ul>
    </m.section>
  );
}
