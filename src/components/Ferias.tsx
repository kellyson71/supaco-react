import { inst } from '../lib/instituicao';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { m } from 'motion/react';
import { useFrequencia, usePendencias, usePeriod, useRequisitos } from '../lib/data';
import { daysBetween, longDate } from '../lib/dates';
import { viu } from '../lib/figurinhas';
import { piada } from '../lib/graca';
import { currentAverage, outlook, overallAverage, PASS } from '../lib/grades';
import { fechada, passou, type Ferias as Dados } from '../lib/season';
import { session } from '../lib/api';
import type { Subject } from '../lib/suap';
import { memesOn, useVibe, useVoz } from '../lib/vibe';
import { Chegou } from './Chegou';
import { Fill } from './Fill';
import { Figurinha } from './Figurinha';
import { CountUp, cx, EMPHASIZED, Icon, SectionHeader, Shape, Tap } from './ui';

/** A tela Hoje sem aula nenhuma pela frente: praia, o placar do semestre e o que espera na volta. */
export function Ferias({ f, now }: { f: Dados; now: Date }) {
  const lista = f.subjects ?? [];
  return (
    <div className="flex flex-col gap-9">
      {f.novas && <Chegou subjects={f.novas} inicio={f.volta} now={now} label={f.proximo} />}
      <Praia f={f} now={now} />
      <Retro f={f} />
      {lista.length > 0 && <Placar f={f} lista={lista} />}
      <Depois f={f} />
    </div>
  );
}

/** Céu, sol (ou lua) e mar. O sol anda com a hora do dia, e a maré sobe conforme a volta às aulas chega perto. */
function Praia({ f, now }: { f: Dados; now: Date }) {
  const vibe = useVibe();
  const zueira = vibe.tone === 'zueira';
  const lista = f.subjects ?? [];
  const abertas = lista.filter((s) => !fechada(s)).length;
  const reprovadas = lista.filter((s) => fechada(s) && outlook(s).kind === 'failed').length;
  const tudo = lista.length > 0 && !abertas && !reprovadas;
  const faltam = f.volta ? daysBetween(now, f.volta) : null;
  const dia = f.desde ? daysBetween(f.desde, now) + 1 : null;
  const total = f.volta && f.desde ? daysBetween(f.desde, f.volta) : null;
  const mare = faltam !== null && total ? 0.42 + 0.07 * (1 - faltam / total) : 0.42;

  const hora = now.getHours() + now.getMinutes() / 60;
  const noite = hora < 5.5 || hora >= 18;
  // Das 5h30 às 18h o sol cruza o céu; de noite a lua fica parada no alto
  const arco = noite ? 0.72 : (hora - 5.5) / 12.5;
  const alto = noite ? 0.75 : Math.sin(arco * Math.PI);

  const titulo = tudo ? 'Você passou em tudo' : f.motivo === 'espera' && !lista.length ? 'As aulas ainda não começaram' : 'Você está de férias';
  const frase = !zueira
    ? abertas ? `${abertas === 1 ? 'Uma nota ainda não fechou' : `${abertas} notas ainda não fecharam`}: a gente avisa quando sair.`
      : reprovadas ? `${reprovadas === 1 ? 'Uma matéria ficou' : `${reprovadas} matérias ficaram`} para refazer. O resto é descanso.`
      : 'Nenhuma aula, nenhuma falta, nenhum prazo. Aproveite.'
    : abertas ? piada('esperandoNota', { n: abertas })
      : faltam !== null && faltam <= 10 ? piada('quaseVoltando', { n: faltam })
      : reprovadas ? piada('repetiu', { n: reprovadas, proximo: f.proximo })
      : tudo && (dia ?? 0) <= 5 ? piada('passou')
      : faltam !== null && now.getDate() % 3 === 0 ? piada('contagem', { n: faltam })
      : piada('ferias');

  // Aprovação em tudo ganha festa uma vez por semestre
  const chave = `supaco:festa:${session.user}:${f.periodo?.label}`;
  useEffect(() => {
    if (!tudo) return;
    try { if (localStorage.getItem(chave)) return; localStorage.setItem(chave, '1'); } catch { return; }
    void import('canvas-confetti').then(({ default: confetti }) => {
      const tiro = (x: number, angle: number) => confetti({ particleCount: 90, spread: 75, angle, origin: { x, y: 0.45 }, disableForReducedMotion: true });
      tiro(0.1, 60); setTimeout(() => tiro(0.9, 120), 220);
    });
  }, [tudo, chave]);

  const meme = memesOn(vibe) ? (tudo ? 'arrogante' : 'baixo-em-disposicao') : null;
  useEffect(() => { if (meme) viu(meme); }, [meme]);

  return (
    <section aria-label="Férias" className="relative isolate flex min-h-[34rem] flex-col justify-between overflow-hidden rounded-2xl bg-tertiary-container p-6 text-on-tertiary-container dark:bg-surface-container dark:text-on-surface md:min-h-[37rem] md:p-10">
      <Astro arco={arco} alto={alto} noite={noite} />
      {/* Três ondas, da mais funda à mais rasa */}
      <span aria-hidden className="absolute inset-0 -z-10 text-tertiary dark:text-tertiary-container"><Fill value={mare + 0.12} dir="up" className="opacity-30" /></span>
      <span aria-hidden className="ferias-onda absolute inset-0 -z-10 text-tertiary dark:text-tertiary-container"><Fill value={mare + 0.06} dir="up" className="opacity-40" /></span>
      <span aria-hidden className="absolute inset-0 -z-10 text-tertiary dark:text-tertiary-container"><Fill value={mare} dir="up" className="opacity-100" /></span>

      <div className="max-w-[46rem]">
        <p className="flex items-center gap-2 text-sm font-semibold"><Icon name="beach_access" size={20} fill />{f.periodo ? `${f.periodo.label} acabou para você` : `Antes de ${f.proximo}`}</p>
        <h2 className="mt-2 text-[clamp(2.25rem,6vw,5rem)] leading-[0.98] font-semibold tracking-[-0.035em] text-balance">{zueira && tudo ? 'passou em tudo' : zueira && lista.length ? 'férias' : titulo}</h2>
        <p className="mt-3 max-w-[34rem] text-[17px] leading-6 font-medium text-pretty md:text-xl md:leading-7">{frase}</p>
      </div>

      {meme && (
        <m.div initial={{ y: 40, opacity: 0, rotate: -14 }} animate={{ y: 0, opacity: 1, rotate: -7 }} transition={{ type: 'spring', stiffness: 160, damping: 15, delay: 0.35 }}
          className="absolute right-[7%] bottom-[16%] max-md:right-5 max-md:bottom-[9.5rem]">
          <div className="boia"><Figurinha id={meme} className="size-28 md:size-56" /></div>
        </m.div>
      )}

      <div className="mt-16 text-on-tertiary dark:text-on-tertiary-container">
        {faltam !== null ? (
          <Numero n={faltam} unidade={faltam === 1 ? 'dia' : 'dias'}>até {f.proximo} começar, {longDate(f.volta!)}</Numero>
        ) : dia !== null && dia > 0 ? (
          <Numero n={dia} unidade={dia === 1 ? 'dia' : 'dias'}>de férias. {f.proximo} ainda não tem data no {inst.sistema}; quando tiver, a contagem aparece aqui.</Numero>
        ) : lista.length > 0 ? (
          <Numero n={lista.filter(passou).length} unidade={`de ${lista.length}`}>matérias aprovadas. {f.proximo} aparece aqui quando o {inst.sistema} abrir.</Numero>
        ) : <p className="max-w-md font-medium">Suas matérias de {f.proximo} aparecem aqui assim que o {inst.sistema} abrir.</p>}
      </div>
    </section>
  );
}

function Numero({ n, unidade, children }: { n: number; unidade: string; children: ReactNode }) {
  return (
    <p>
      <span className="flex items-baseline gap-2.5"><span className="num text-[clamp(5rem,10vw,8.5rem)]"><CountUp value={n} /></span><span className="num text-2xl md:text-4xl">{unidade}</span></span>
      <span className="mt-2.5 block max-w-[19rem] text-[15px] leading-5 font-medium text-pretty md:max-w-md">{children}</span>
    </p>
  );
}

/** O sol nasce à esquerda e se põe à direita; tocar nele faz girar. */
function Astro({ arco, alto, noite }: { arco: number; alto: number; noite: boolean }) {
  const [giros, setGiros] = useState(0);
  return (
    <m.button onClick={() => setGiros((n) => n + 1)} aria-label={noite ? 'Lua' : 'Sol'} tabIndex={-1}
      initial={{ y: 160 }} animate={{ y: 0, rotate: giros * 120 }} transition={{ duration: 1.1, ease: EMPHASIZED }}
      style={{ left: `${58 + arco * 22}%`, '--y': 1 - alto } as CSSProperties} className="absolute top-[calc(33%+var(--y)*12%)] -z-10 cursor-pointer text-[oklch(from_var(--c-warning)_0.82_calc(c*1.7)_h)] max-md:-translate-x-1/3 md:top-[calc(10%+var(--y)*32%)]">
      {noite ? (
        <svg viewBox="0 0 100 100" className="size-28 fill-current md:size-44" aria-hidden><path d="M62 6A46 46 0 1 0 94 64 38 38 0 0 1 62 6Z" /></svg>
      ) : (
        <>
          <Shape shape="sunny" size={176} spin className="max-md:hidden" />
          <Shape shape="sunny" size={116} spin className="md:hidden" />
        </>
      )}
    </m.button>
  );
}

/** Cada matéria é um copo cheio até a média final; a linha tracejada é o 60. */
function Placar({ f, lista }: { f: Dados; lista: Subject[] }) {
  const { data: freq } = useFrequencia(f.periodo);
  const { setPeriod } = usePeriod();
  const ordenadas = [...lista].sort((a, b) => (currentAverage(b) ?? -1) - (currentAverage(a) ?? -1));
  const ok = lista.filter(passou).length;
  const media = overallAverage(lista);
  return (
    <section>
      <SectionHeader title={`Como terminou ${f.periodo?.label ?? ''}`} />
      <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-1 overflow-x-auto px-4 md:mx-0 md:px-0">
        {ordenadas.map((s, i) => {
          const nota = currentAverage(s);
          const o = outlook(s);
          const situacao = !fechada(s) ? 'falta fechar' : o.kind === 'failed' ? 'reprovado' : 'aprovado';
          return (
            // O semestre mostrado pode ser o anterior: a tela da matéria precisa abrir nele
            <div key={s.code} onClickCapture={() => f.periodo && setPeriod(f.periodo.label)} className="min-w-36 flex-1 snap-start">
              <Tap to={`/disciplinas/${s.code}`} label={`${s.name}: ${nota !== null ? `média ${Math.round(nota)}, ` : ''}${situacao}`}
                className={cx('flex h-72 flex-col justify-between p-4 md:h-80', i === 0 ? 'rounded-l-2xl' : 'rounded-l-sm', i === ordenadas.length - 1 ? 'rounded-r-2xl' : 'rounded-r-sm', situacao === 'reprovado' ? 'bg-surface-container text-on-error-container' : 'bg-surface-container text-on-tertiary-container')}>
                {/* Todos na cor do mar; só o que não passou muda de cor */}
                <span aria-hidden className={cx('absolute inset-0', situacao === 'reprovado' ? 'text-error-container' : 'text-tertiary-container')}><Fill value={(nota ?? 0) / 100} dir="up" className="opacity-100" /></span>
                <span aria-hidden className="absolute inset-x-0 border-t-2 border-dashed border-current opacity-25" style={{ bottom: `${PASS}%` }} />
                <span className="relative block"><span className="num block text-[3.25rem]">{nota !== null ? Math.round(nota) : '–'}</span>
                  <span className="mt-2 flex items-center gap-1 text-[13px] font-semibold"><Icon name={situacao === 'aprovado' ? 'check' : situacao === 'reprovado' ? 'close' : 'hourglass_empty'} size={16} weight={700} />{situacao}</span></span>
                <span className="relative line-clamp-4 text-[15px] leading-[1.2] font-semibold text-balance">{s.name}</span>
              </Tap>
            </div>
          );
        })}
      </div>
      <dl className="mt-5 grid grid-cols-4 gap-x-3 md:flex md:gap-x-10">
        <Total label={ok === 1 ? 'aprovada' : 'aprovadas'}><CountUp value={ok} /><span className="ml-1 text-lg opacity-60">/{lista.length}</span></Total>
        <Total label="média geral"><CountUp value={media !== null ? Math.round(media) : null} /></Total>
        <Total label="presença"><CountUp value={freq?.percentual_frequencia ?? null} suffix="%" /></Total>
        <Total label="faltas"><CountUp value={freq?.total_faltas ?? lista.reduce((a, s) => a + s.absences, 0)} /></Total>
      </dl>
    </section>
  );
}

const Total = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-col-reverse"><dt className="mt-1.5 text-[13px] font-medium text-on-surface-variant">{label}</dt><dd className="num text-[24px] md:text-[34px]">{children}</dd></div>
);

/** A história do ano, já pronta para tocar. */
function Retro({ f }: { f: Dados }) {
  const v = useVoz();
  const ano = f.periodo?.ano;
  if (!ano || !f.subjects?.length) return null;
  return (
    <Tap to="/retrospectiva#assistir" className="isolate flex min-h-56 flex-col justify-between gap-8 rounded-2xl bg-primary p-6 text-on-primary md:min-h-64 md:p-10">
      <span aria-hidden className="num absolute -right-[0.05em] bottom-[-0.14em] -z-10 text-[clamp(9rem,26vw,22rem)] opacity-15">{ano}</span>
      <span className="block max-w-[36rem] text-[clamp(2rem,5vw,4rem)] leading-none font-semibold tracking-[-0.035em] text-balance">{v(`Sua retrospectiva de ${ano} está pronta`, `eu fiz um filme do seu ${ano}`)}</span>
      <span className="flex w-fit items-center gap-2 rounded-full bg-on-primary py-3 pr-6 pl-4 font-semibold text-primary"><Icon name="play_arrow" size={26} fill />Assistir</span>
    </Tap>
  );
}

/** O que dá para olhar nas férias: quanto falta do curso, as conquistas e o que ficou para refazer. */
function Depois({ f }: { f: Dados }) {
  const { data: req } = useRequisitos();
  const devendo = usePendencias()?.filter((p) => p.status === 'devendo').length ?? 0;
  const pct = req ? Math.round(Number(req.percentual_cumprida) || 0) : null;
  return (
    <section className="grid gap-1 overflow-hidden rounded-2xl sm:grid-cols-2 lg:grid-cols-3">
      <Cartao to="/curso" icon="stairs" cls="bg-surface-container-high" titulo={pct !== null ? `${pct}% do curso feito` : 'Seu curso'} sub="Todos os semestres e a previsão de formatura" valor={pct !== null ? pct / 100 : undefined} />
      <Cartao to="/conquistas" icon="emoji_events" cls="bg-tertiary-container text-on-tertiary-container" titulo="Conquistas" sub="O que você já ganhou no curso" />
      <Cartao to={devendo ? '/curso' : '/disciplinas'} icon={devendo ? 'history_edu' : 'verified'} cls="bg-surface-container" titulo={devendo ? `${devendo} ${devendo === 1 ? 'matéria' : 'matérias'} para refazer` : 'Nada para refazer'} sub={devendo ? `Fique de olho na matrícula de ${f.proximo}` : 'Nenhuma reprovação pendente no boletim'} />
    </section>
  );
}

function Cartao({ to, icon, cls, titulo, sub, valor }: { to: string; icon: string; cls: string; titulo: string; sub: string; valor?: number }) {
  return (
    <Tap to={to} className={cx('flex h-full min-h-36 flex-col justify-between gap-6 rounded-sm p-5', cls)}>
      {valor !== undefined && <Fill value={valor} />}
      <span className="relative flex justify-between"><Icon name={icon} size={28} fill /><Icon name="arrow_outward" size={22} className="opacity-70" /></span>
      <span className="relative block"><span className="block text-xl font-semibold tracking-tight">{titulo}</span><span className="mt-0.5 block text-sm opacity-85">{sub}</span></span>
    </Tap>
  );
}
