// As cenas da retrospectiva, uma por fato. Nada acende e apaga em repetição: o que se move, entra uma vez e fica.
import { PASS } from '../../lib/grades';
import { useState, type CSSProperties } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { vezes, type Comparacao } from '../../lib/comparacoes';
import type { Convite } from '../../lib/perfis';
import { parseDay } from '../../lib/dates';
import { BATIDA, ler } from '../../lib/ritmo';
import { placar, type Cena, type Materia, type Texto } from '../../lib/retro';
import { WEEKDAYS_SHORT } from '../../lib/schedule';
import type { Tone } from '../../lib/tones';
import { Fill } from '../Fill';
import { cx, EMPHASIZED, Icon, Shape } from '../ui';
import { Cartaz as Desenho, CENARIOS } from './Cartazes';
import { AnoInteiro, COR_DO_DIA } from '../AnoInteiro';
import type { EstadoDoDia } from '../../lib/trofeus';
import { Adesivo, Clipe, ClipeColado, useMemes } from './Memes';
import { Premios, programa } from './Premios';
import { chamadaDosProfessores, Professores } from './Professores';
import { Detalhes, Reviravolta } from './Reviravolta';
import { Chamada, Conta, em, Fala, FATO, FRASE, golpe, Letras, Palco, PRONTA, Selo, surge, tom, useBatida } from './tempo';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
type De<T extends Cena['tipo']> = { c: Extract<Cena, { tipo: T }>; t: Texto };

const falaDe = (x: Comparacao, zueira: boolean) => (zueira ? x.zueira : x.serio);
/** Em que batida cada comparação entra e, no fim da lista, em que batida a última sai. */
const entradas = (l: Comparacao[], zueira: boolean) => l.reduce((a, x) => [...a, a[a.length - 1] + Math.ceil((ler(x.antes, x.nome, vezes(x.vezes), falaDe(x, zueira)) + DESENHO) / BATIDA)], [8]);
/** Batidas de cada round, e os segundos a mais para olhar um desenho. */
const ROUND = 5, DESENHO = 0.9;

/** O cenário que está na tela numa batida da cena das aulas, se houver um. */
export const cenarioEm = (c: Extract<Cena, { tipo: 'horas' }>, b: number, zueira: boolean) => {
  const quando = entradas(c.comparacoes, zueira), x = c.comparacoes.find((_, n) => b >= quando[n] && b < quando[n + 1]);
  return x && CENARIOS[x.arte];
};

/** Os segundos da chamada e da cena inteira. Depois da chamada, os fatos entram batida a batida; no fim, sobra o tempo de ler o último. */
export function tempos(c: Cena, t: Texto, zueira: boolean, memes = false): { chamada: number; total: number } {
  const chamada = c.tipo === 'abertura' ? 2.2 : Math.max(1.5, ler(t.antes));
  // A batida em que entra o último texto, e o que falta ver a partir dali
  const [ultima, resta] = ((): [number, number] => {
    switch (c.tipo) {
      case 'abertura': return [7, ler(t.depois)];
      case 'horas': return [entradas(c.comparacoes, zueira)[c.comparacoes.length], ler(t.depois)];
      case 'top': return [10, ler(t.depois) + DESENHO];
      case 'mapa': return [16, ler(t.depois)];
      case 'premios': { const { quando } = programa(c, zueira); return [quando[quando.length - 1] + 2, ler(t.depois) + 3]; }
      case 'reprise': return [FRASE, ler(t.depois, c.materia.nome) + 1.2];
      case 'sequencia': return [13, ler(t.depois) + DESENHO];
      case 'faltas': return [15, ler(t.depois) + DESENHO];
      case 'placar': return [FATO + c.rounds.length * ROUND + 2, ler(t.depois)];
      case 'virada': return c.salvou ? [18, ler(c.nome) + 3.5] : [11, ler(c.nome) + 1.6];
      case 'raspando': return [10, ler(c.nome) + 0.6];
      case 'professores': { const { quando, temMural } = chamadaDosProfessores(c, zueira); return !temMural ? [quando[quando.length - 1], 0] : [quando[quando.length - 1] + 2, ler(t.depois) + 0.7 * c.itens.length + 1]; }
      case 'professor': return [9 + Math.min(3, c.materias.length), ler(c.materias[0].nome) + 0.6];
      case 'perfil': return [31, 4];
      case 'semana': case 'emenda': case 'duelo': return [9, ler(t.depois) + DESENHO];
      case 'assunto': return [9, ler(t.depois) + 0.5];
      default: return [FRASE, ler(t.depois)];
    }
  })();
  // Um instante a mais para a figurinha
  const extra = memes && ['reprise', 'semana', 'emenda', 'faltas', 'duelo', 'raspando', 'placar', 'virada'].includes(c.tipo) ? 0.8 : 0;
  return { chamada, total: chamada + (ultima - FATO) * BATIDA + resta + extra };
}

export type Quem = { nome: string; zueira: boolean; convite: Convite; pausar: () => void };
export function Tela({ c, t, quem }: { c: Exclude<Cena, { tipo: 'perfil' | 'fim' }>; t: Texto; quem: Quem }) {
  const fato = useBatida() >= FATO;
  switch (c.tipo) {
    case 'abertura': return <Abertura ano={c.ano} t={t} />;
    case 'horas': return <Horas c={c} t={t} zueira={quem.zueira} />;
    case 'top': return <Top c={c} t={t} />;
    case 'mapa': return <Mapa c={c} t={t} />;
    case 'premios': return <Premios c={c} t={t} quem={quem} />;
    case 'reprise': return <Reprise c={c} t={t} />;
    case 'semana': return <Semana c={c} t={t} />;
    case 'sequencia': return <Sequencia c={c} t={t} />;
    case 'emenda': return <Emenda c={c} t={t} />;
    case 'faltas': return <Faltas c={c} t={t} />;
    case 'professor': return <Professor c={c} t={t} />;
    case 'professores': return <Professores c={c} t={t} zueira={quem.zueira} />;
    case 'placar': return <Placar c={c} t={t} />;
    case 'duelo': return <Copos t={t} itens={[{ ...c.alta, cls: tom('teal') }, { ...c.baixa, cls: tom('orange') }]} />;
    case 'virada': return <Reviravolta c={c} t={t} quem={quem} />;
    case 'raspando': return (
      <>
        <Chamada s={t.antes} />
        {fato && (
          <>
            <span aria-hidden className="absolute inset-0 -z-10"><Fill value={c.media / 100} dir="up" className="opacity-15" /></span>
            <m.span aria-hidden initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: em(1), ease: EMPHASIZED }} style={{ bottom: `${PASS}%` }} className="absolute inset-x-0 -z-10 origin-left border-t-[3px] border-dashed border-current" />
            <span aria-hidden style={{ bottom: `calc(${PASS}% + 0.75rem)` }} className="num absolute right-6 -z-10 text-2xl md:right-16 md:text-4xl">{PASS}</span>
            <div className="absolute left-6 w-[min(56vw,24rem)] md:left-auto md:right-[17vw]" style={{ bottom: `calc(${PASS}% + 2px)` }}><ClipeColado nome="nazare" quando={7} jeito="pousa" className="origin-bottom" /></div>
          </>
        )}
        <Palco><Fala t={t} depois={<Detalhes entra={10} linhas={[['Matéria', `${c.nome}, ${c.semestre}`], ['Média', String(c.media)]]} />} /></Palco>
      </>
    );
    case 'assunto': return (
      <>
        <Chamada s={t.antes} />
        {fato && (
          <div aria-hidden className="absolute inset-x-6 top-24 -z-10 flex flex-wrap items-baseline gap-x-5 gap-y-1 md:inset-x-16 md:gap-x-10">
            {c.palavras.slice(1).map((w, n) => (
              <span key={w.word} style={{ fontSize: `clamp(${2.6 - n * 0.18}rem, ${5.6 - n * 0.55}vw, ${5.4 - n * 0.5}rem)` }} className={cx('leading-tight font-semibold tracking-[-0.03em]', ['text-primary', 'text-tertiary', 'text-on-surface-variant'][n % 3])}><Letras s={w.word} atraso={em(n * 0.5)} /></span>
            ))}
          </div>
        )}
        <Palco><Fala t={t} frase={9} depois={/django/i.test(c.palavras[0].word) && <ClipeColado nome="django" quando={6} className="mt-5 w-[min(64vw,22rem)]" />} /></Palco>
      </>
    );
  }
}

/** O ano cai em quatro painéis, um algarismo por batida, e eles sobem juntos para mostrar o título. */
function Abertura({ ano, t }: { ano: number; t: Texto }) {
  const b = useBatida();
  return (
    <>
      {b >= 4 && <m.p aria-hidden initial={{ y: '30%' }} animate={{ y: 0 }} transition={{ duration: em(8), ease: 'easeOut' }} className="num absolute right-[-0.05em] bottom-[-0.14em] -z-10 text-[30vw] opacity-15">{ano}</m.p>}
      <Palco em="justify-center"><Fala t={t} frase={7} /></Palco>
      <AnimatePresence>
        {b < 4 && (
          <m.div key="ano" aria-hidden className="absolute inset-0 grid grid-cols-2 md:grid-cols-4">
            {[...String(ano)].map((d, n) => (
              <m.div key={n} exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: 0.45, ease: [0.5, 0, 0.2, 1], delay: n * 0.05 }} className="relative overflow-hidden [clip-path:inset(0_0_0%_0)]">
                {b >= n && (
                  <m.div initial={{ y: '-100%' }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }} className={cx('flex size-full items-center justify-center', tom((['teal', 'orange', 'lilac', 'yellow'] as Tone[])[n]))}>
                    <m.span initial={{ y: '-60%', scaleY: 1.4 }} animate={{ y: 0, scaleY: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }} className="num origin-bottom text-[clamp(9rem,26vw,30rem)] md:text-[24vw]">{d}</m.span>
                  </m.div>
                )}
              </m.div>
            ))}
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** O total de aulas e, em seguida, um cenário para cada coisa que caberia no mesmo tempo. */
function Horas({ c, t, zueira }: De<'horas'> & { zueira: boolean }) {
  const b = useBatida(), quando = entradas(c.comparacoes, zueira), fim = quando[c.comparacoes.length];
  return (
    <>
      <Chamada s={t.antes} />
      <Palco em="justify-center"><Fala t={{ ...t, depois: b >= fim || !c.comparacoes.length ? t.depois : `São ${c.horas} horas. Nesse tempo…` }} num frase={6} /></Palco>
      <Adesivo id="to-cansado-pai" quando={fim + 1} className="right-6 bottom-10 w-[min(38vw,17rem)] md:right-16 md:bottom-16" />
      <AnimatePresence>
        {b >= 8 && b < fim && c.comparacoes.map((x, n) => b >= quando[n] && b <= quando[n + 1] + 1 && <Cartaz key={n} x={x} fala={falaDe(x, zueira)} n={n} />)}
      </AnimatePresence>
      {b === PRONTA && <ul className="absolute inset-x-6 bottom-10 space-y-1 text-lg font-semibold md:inset-x-16 md:text-2xl">{c.comparacoes.map((x) => <li key={x.nome}>{x.nome}: {vezes(x.vezes)}</li>)}</ul>}
    </>
  );
}
const LADOS = ['inset(100% 0 0 0)', 'inset(0 0 0 100%)', 'inset(0 0 100% 0)'];
function Cartaz({ x, fala, n }: { x: Comparacao; fala: string; n: number }) {
  const { fundo, tinta } = CENARIOS[x.arte];
  return (
    <m.div initial={{ clipPath: LADOS[n % 3] }} animate={{ clipPath: 'inset(0 0 0 0)' }} exit={{ opacity: 0.999 }} transition={{ duration: 0.6, ease: [0.5, 0, 0.1, 1] }} style={{ background: fundo, color: tinta, zIndex: n }} className="absolute inset-0 overflow-hidden">
      <Desenho arte={x.arte} className="absolute bottom-0 left-1/2 size-[min(100vw,48dvh)] -translate-x-1/2 md:left-auto md:right-[4vw] md:size-[min(50vw,88dvh)] md:translate-x-0" />
      <div className="relative px-6 pt-24 md:flex md:h-full md:w-[50vw] md:flex-col md:justify-center md:pt-0 md:pb-[14dvh] md:pl-16">
        <m.p {...surge} transition={{ ...golpe, delay: 0.16 }} className="text-xl font-semibold md:text-3xl">{x.antes}</m.p>
        <Letras s={x.nome} atraso={0.2} passo={0.022} className="mt-1 leading-[1] font-semibold tracking-[-0.04em] text-balance md:mt-2" style={{ fontSize: 'min(9.2vw, 7.4dvh, 4.8rem)' }} />
        <m.p {...surge} transition={{ ...golpe, delay: 0.95 }} className="mt-3 flex flex-wrap items-baseline gap-x-3 md:mt-6"><b className={cx('num', x.vezes > 999 ? 'text-[min(10.4vw,8.5dvh,6.4rem)]' : 'text-[min(15vw,8.5dvh,8rem)]')}>{vezes(x.vezes)}</b></m.p>
        <m.p {...surge} transition={{ ...golpe, delay: 1.5 }} className="mt-2 text-lg leading-6 font-medium text-balance md:mt-4 md:text-3xl md:leading-10">{fala}</m.p>
      </div>
    </m.div>
  );
}

/** As cinco matérias mais assistidas: entram da quinta para a segunda, e a primeira empurra todas ao chegar. */
function Top({ c, t }: De<'top'>) {
  const b = useBatida(), n = c.itens.length, cores: Tone[] = ['orange', 'teal', 'yellow', 'lilac', 'sky'];
  return (
    <>
      <Chamada s={t.antes} />
      {b >= FATO && (
        <div className="flex h-full flex-col">
          <div className="px-6 pt-24 pb-4 md:flex md:items-end md:justify-between md:gap-10 md:px-16 md:pt-24 md:pb-6">
            <m.p {...surge} className="text-3xl leading-none font-semibold tracking-[-0.04em] md:text-6xl">{t.antes}</m.p>
            <m.p initial={false} animate={b >= 10 ? { y: 0, opacity: 1 } : { y: 24, opacity: 0 }} transition={golpe} className="mt-2 max-w-md text-base leading-6 font-medium text-pretty md:text-right md:text-xl md:leading-7">{t.depois}</m.p>
          </div>
          <ol className="flex min-h-0 flex-1 flex-col">
            {c.itens.map((x, k) => {
              const entra = k ? FATO + (n - 1 - k) * 0.75 : FATO + n - 1;
              return (
                <m.li key={k} initial={{ flexGrow: 0 }} animate={{ flexGrow: b >= Math.floor(entra) ? (k ? 1 : 2.4) : 0 }} transition={{ type: 'spring', stiffness: 170, damping: 24, delay: em(entra % 1) }} className={cx('min-h-0 basis-0 overflow-hidden', tom(cores[k]))}>
                  <div className="flex h-full items-center gap-4 px-6 md:gap-8 md:px-16">
                    <span className={cx('num w-[1.1em] shrink-0', k ? 'text-3xl md:text-5xl' : 'text-6xl md:text-[8rem]')}>{k + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className={cx('font-semibold tracking-[-0.03em] text-balance', k ? 'line-clamp-2' : 'line-clamp-3', k ? 'text-lg leading-[1.1] md:text-3xl' : 'text-[1.7rem] leading-[1.05] md:text-6xl')}>{x.nome}</span>
                      <Selo className={cx('mt-1', k ? 'max-md:hidden' : 'mt-2')}>{x.semestre}</Selo>
                    </span>
                    <span className="shrink-0 text-right"><b className={cx('num block', k ? 'text-2xl md:text-4xl' : 'text-3xl md:text-7xl')}>{x.aulas}</b><span className="text-xs font-semibold md:text-sm">aulas</span></span>
                  </div>
                </m.li>
              );
            })}
          </ol>
        </div>
      )}
    </>
  );
}

/** O mesmo registro do diário cai de novo e de novo, uma folha por vez. */
function Reprise({ c, t }: De<'reprise'>) {
  const n = Math.min(c.vezes, 10), memes = useMemes();
  return (
    <>
      <Chamada s={t.antes} />
      {useBatida() >= FATO && (
        <div aria-hidden className="absolute top-20 right-0 -z-10 h-[38%] w-full md:top-[14%] md:right-[7%] md:h-[72%] md:w-[34vw]">
          {Array.from({ length: n }, (_, k) => (
            <m.div key={k} initial={{ y: '-90vh', rotate: k % 2 ? 24 : -24 }} animate={{ y: k * 7, x: k * 5, rotate: ((k * 37) % 13) - 6 }} transition={{ type: 'spring', stiffness: 190, damping: 20, delay: k * (em(5) / n) }}
              className="absolute top-2 left-[22%] flex aspect-[3/4] h-[92%] max-w-[70%] flex-col rounded-xl bg-[#fffdf5] p-4 text-[#1d1a22] shadow-[0_2px_14px_rgb(0_0_0/.22)] md:left-0 md:p-7">
              <span className="text-xs font-semibold md:text-lg">Diário de classe</span>
              <span className={cx('mt-2 text-base leading-tight font-semibold tracking-tight md:mt-4 md:text-3xl', memes ? 'line-clamp-2' : 'line-clamp-4')}>{c.conteudo}</span>
              {memes && k + 1 === n && <Clipe nome="cj" className="object-[92%_50%] brightness-[1.6] mt-2 min-h-0 w-full flex-1 rounded-md md:mt-5" />}
              <span className={cx('num mt-auto text-4xl', memes ? 'pt-2 md:pt-5 md:text-7xl' : 'md:text-8xl')}>{k + 1 === n ? c.vezes : k + 1}ª vez</span>
            </m.div>
          ))}
        </div>
      )}
      <Palco><Fala t={{ ...t, depois: `${c.vezes} vezes em ${c.materia.nome}, ${c.materia.semestre}. ${t.depois}` }} className="md:max-w-[54vw]" /></Palco>
    </>
  );
}

function Semana({ c, t }: De<'semana'>) {
  const b = useBatida(), memes = useMemes(), max = Math.max(...c.porDia), dias = [1, 2, 3, 4, 5, 6].filter((d) => d <= 5 || c.porDia[d] > 0);
  // Os outros dias sobem primeiro, um por meia batida; o campeão espera e entra por último
  const fila = [...dias.filter((d) => d !== c.dia), c.dia];
  return (
    <>
      <Chamada s={t.antes} />
      {b >= FATO && (
        <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 flex h-[50%] items-end gap-1.5 px-6 md:gap-3 md:px-16">
          {dias.map((d) => {
            const quando = em(d === c.dia ? 3.5 : fila.indexOf(d) * 0.5);
            return (
              <m.div key={d} initial={false} animate={{ flexGrow: memes && d === c.dia && b >= 9 ? 3 : 1 }} transition={{ type: 'spring', stiffness: 170, damping: 22 }} className="flex h-full min-w-0 basis-0 flex-col items-center justify-end gap-3">
                <m.span initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...golpe, delay: quando + 0.12 }} className="num text-2xl md:text-5xl">{c.porDia[d]}</m.span>
                <m.div initial={{ height: 0 }} animate={{ height: `${Math.max(9, (c.porDia[d] / max) * 78)}%` }} transition={{ type: 'spring', stiffness: 260, damping: d === c.dia ? 14 : 22, delay: quando }}
                  className={cx('relative flex w-full items-end justify-center rounded-t-2xl pb-4 text-sm font-semibold md:text-lg', d === c.dia ? cx(tom('orange'), 'overflow-hidden') : 'bg-inverse-on-surface/15')}>
                  {/* O dia campeão vira a moita, e ele some nela */}
                  {memes && d === c.dia && b >= 9 && <m.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0"><Clipe nome="homer" vezes="uma" className="size-full object-[58%_50%]" /></m.span>}
                  <span className={cx('relative', memes && d === c.dia && b >= 9 && 'rounded-full bg-white px-3 py-1 text-[#1d1a22]')}>{WEEKDAYS_SHORT[d]}</span>
                </m.div>
              </m.div>
            );
          })}
        </div>
      )}
      <Palco em="justify-start"><Fala t={t} frase={9} /></Palco>
    </>
  );
}

/** O calendário da sequência: os dias se marcam um a um, junto com a contagem, e no fim uma onda passa por todos. */
function Sequencia({ c, t }: De<'sequencia'>) {
  const b = useBatida(), linhas = c.calendario.some((d) => parseDay(d.data)!.getDay() === 6) ? 6 : 5, colunas = Math.ceil(c.calendario.length / linhas);
  const na = (d: string) => d >= c.de && d <= c.ate;
  const ordem = new Map(c.calendario.filter((d) => na(d.data) && d.estado === 'foi').map((d, n) => [d.data, n]));
  const conta = Math.min(8, Math.max(4, c.dias / 3)), memes = useMemes();
  return (
    <>
      <Chamada s={t.antes} />
      <Palco em="justify-center">
      {b >= FATO && (
        <div aria-hidden className={cx('w-max', memes ? 'mb-5 md:mb-6' : 'mb-10 md:mb-12')} style={{ '--c': `min(calc((100vw - 2rem) / ${colunas}), calc(${memes ? 38 : 44}dvh / ${linhas + 0.6}), 6.5rem)` } as CSSProperties}>
          <div className="grid w-max grid-flow-col" style={{ gridTemplateRows: `calc(var(--c) * .6) repeat(${linhas}, var(--c))`, gridAutoColumns: 'var(--c)' }}>
            {c.calendario.map((d, i) => {
              const data = parseDay(d.data)!, k = ordem.get(d.data), coluna = Math.floor(i / linhas);
              const nova = i % linhas === 0 && (!i || parseDay(c.calendario[i - linhas].data)!.getMonth() !== data.getMonth());
              return [
                i % linhas === 0 && <span key={`m${i}`} className="self-end pb-1 pl-1 text-[max(11px,calc(var(--c)*.24))] font-semibold whitespace-nowrap">{nova && MESES[data.getMonth()]}</span>,
                <m.span key={d.data} animate={b >= 13 && k !== undefined ? { y: [0, 'calc(var(--c) * -.22)', 0] } : {}} transition={{ duration: 0.5, delay: coluna * 0.05 }} className="relative m-[7%] flex items-center justify-center rounded-[26%] border-2 border-current/25">
                  {k !== undefined && <m.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 20, delay: (k / c.dias) * em(conta) }} className="absolute -inset-[2px] rounded-[26%] bg-current" />}
                  <span className="relative text-[calc(var(--c)*.34)] font-semibold tabular" style={{ color: k !== undefined ? '#1d1a22' : undefined, opacity: k !== undefined ? 1 : 0.45 }}>
                    {d.estado === 'faltou' && b >= 12 ? <m.span initial={{ scale: 3 }} animate={{ scale: 1 }} transition={golpe} className="inline-block">✕</m.span> : data.getDate()}
                  </span>
                </m.span>,
              ];
            })}
          </div>
          {/* Ele corre embaixo do calendário, no mesmo passo em que os dias acendem */}
          {memes && (
            <div className="relative mt-2 h-20 min-w-[60vw] border-b-[3px] border-current md:h-28 md:min-w-[24rem]">
              <m.div initial={b === PRONTA ? false : { left: '0%' }} animate={{ left: '100%' }} transition={{ duration: em(conta), ease: 'linear' }} className="absolute bottom-0 size-20 -translate-x-full md:size-28"><Clipe nome="forrest" className="size-full rounded-t-full border-[3px] border-b-0 border-current" /></m.div>
            </div>
          )}
        </div>
      )}
      <Fala t={t} num contagem={conta} reta frase={13} />
      </Palco>
    </>
  );
}

/** O feriado cai sozinho, e os dias em volta vão grudando nele. */
function Emenda({ c, t }: De<'emenda'>) {
  const b = useBatida(), meio = c.tira.findIndex((d) => d.tipo === 'feriado'), n = c.tira.length;
  return (
    <>
      <Chamada s={t.antes} />
      <Palco em="justify-center">
      {b >= FATO && (
        <div aria-hidden className="relative mb-12 flex w-max md:mb-14" style={{ '--c': `min(calc((100vw - 3rem) / ${n}), 9rem)` } as CSSProperties}>
          {c.tira.map((d, k) => {
            const data = parseDay(d.data)!, longe = Math.abs(k - meio);
            return (
              <m.div key={d.data} initial={longe ? { y: k < meio ? '-70vh' : '70vh', rotate: k < meio ? -30 : 30 } : { scale: 0, rotate: -20 }} animate={{ y: 0, scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 19, delay: longe ? em(1 + longe * 0.5) : 0 }}
                className={cx('flex aspect-[3/4.4] w-(--c) flex-col items-center justify-between border-2 border-current py-[calc(var(--c)*.12)] first:rounded-l-2xl last:rounded-r-2xl [&+*]:border-l-0', d.tipo === 'feriado' ? 'bg-[#1d1a22] text-white' : d.tipo === 'falta' ? 'bg-white text-[#1d1a22]' : 'bg-transparent')}>
                <span className="text-[calc(var(--c)*.2)] font-semibold">{WEEKDAYS_SHORT[data.getDay()].slice(0, 3)}</span>
                <span className="num text-[calc(var(--c)*.42)]">{data.getDate()}</span>
                <span className="text-[calc(var(--c)*.165)] font-semibold">{d.tipo === 'fds' ? 'folga' : d.tipo}</span>
              </m.div>
            );
          })}
          <Adesivo id="eu-faria-esse-acordo" quando={9} jeito="pousa" className="right-0 bottom-full w-[min(44vw,17rem)]" />
        </div>
      )}
      <Fala t={t} num frase={9} />
      </Palco>
    </>
  );
}

/** O tamanho do ponto para todas as aulas encherem a área, que é larga no celular e quase quadrada no computador. */
const pontos = (n: number) => {
  const colunas = Math.ceil(Math.sqrt(n * (window.innerWidth < 768 ? 2.2 : 1.25))), linhas = Math.ceil(n / colunas);
  return { '--p': `min(100cqw / ${colunas}, 100cqh / ${linhas})`, width: `calc(var(--p) * ${colunas} + 1px)` } as CSSProperties;
};

/** Cada aula do ano é um ponto. À esquerda, a matéria que mais perdeu pontos; à direita, a que menos perdeu. */
function Faltas({ c, t }: De<'faltas'>) {
  const b = useBatida();
  const lados = [{ x: c.mais, titulo: 'a que você mais faltou', cls: tom('orange'), entra: FATO }, { x: c.menos, titulo: 'a que você menos faltou', cls: tom('teal'), entra: 10 }];
  return (
    <>
      <Chamada s={t.antes} />
      {b >= FATO && (
        <div className="flex h-full flex-col">
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {lados.map(({ x, titulo, cls, entra }, k) => (
              <m.div key={k} initial={{ flexGrow: k ? 0 : 1 }} animate={{ flexGrow: b >= entra ? 1 : 0 }} transition={{ type: 'spring', stiffness: 160, damping: 24 }} className={cx('min-h-0 min-w-0 basis-0 overflow-hidden', cls)}>
                {b >= entra && (
                  <div className={cx('flex h-full flex-col px-6 pb-5 md:px-12 md:pt-28 md:pb-10', k ? 'pt-5' : 'pt-24')}>
                    <m.p {...surge} className="text-base font-semibold md:text-2xl">{titulo}</m.p>
                    <m.p {...surge} transition={{ ...golpe, delay: 0.08 }} className="mt-1 text-2xl leading-[1.02] font-semibold tracking-[-0.035em] text-balance md:text-5xl">{x.nome} <Selo className="align-middle tracking-normal">{x.semestre}</Selo></m.p>
                    <div aria-hidden className="@container-size mt-4 min-h-0 flex-1 md:mt-8"><div className="flex flex-wrap content-start" style={pontos(x.aulas)}>
                      {Array.from({ length: x.aulas }, (_, n) => {
                        const falta = n >= x.aulas - x.faltas;
                        return (
                          <m.span key={n} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...golpe, delay: (n / x.aulas) * em(2) }} className="relative m-[calc(var(--p)*.09)] size-[calc(var(--p)*.82)]">
                            <span className="absolute inset-0 rounded-full border-2 border-current" />
                            <m.span initial={{ scale: 1 }} animate={{ scale: falta ? 0 : 1 }} transition={{ duration: 0.3, delay: em(2.5) + (falta ? (n - x.aulas + x.faltas) * (em(1) / x.faltas) : 0) }} className="absolute inset-0 rounded-full bg-current" />
                          </m.span>
                        );
                      })}
                    </div></div>
                    <m.p {...surge} transition={{ ...golpe, delay: em(2.5) }} className="mt-3 flex items-baseline gap-2 font-semibold md:text-2xl"><b className="num text-4xl md:text-7xl">{x.faltas}</b> {x.faltas === 1 ? 'falta' : 'faltas'} em {x.aulas} aulas</m.p>
                  </div>
                )}
              </m.div>
            ))}
          </div>
          <m.p initial={{ height: 0 }} animate={{ height: b >= 15 ? 'auto' : 0 }} transition={{ type: 'spring', stiffness: 200, damping: 26 }} className="relative overflow-hidden bg-inverse-surface text-inverse-on-surface"><span className="block px-6 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-lg font-semibold text-balance md:px-12 md:py-7 md:text-3xl">{t.depois}</span></m.p>
          <Adesivo id="como-vamos-contar-pra-ele" quando={14} className="right-5 bottom-20 w-[min(34vw,15rem)] md:right-12 md:bottom-24" />
        </div>
      )}
    </>
  );
}

/** A foto do professor numa forma que gira devagar, com as matérias que ele deu. */
function Professor({ c, t }: De<'professor'>) {
  const b = useBatida();
  const [semFoto, setSemFoto] = useState(!c.foto);
  return (
    <>
      <Chamada s={t.antes} />
      {b >= FATO && (
        <m.div aria-hidden initial={{ scale: 0, rotate: -50 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 150, damping: 17 }} className="absolute top-20 right-4 -z-10 size-[min(72vw,36dvh)] md:top-[14%] md:right-[6%] md:size-[min(38vw,66dvh)]">
          <svg viewBox="0 0 100 100" className="spin-slow absolute -inset-[9%] size-[118%] opacity-25"><circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="7" strokeDasharray="1 13.45" strokeLinecap="round" /></svg>
          {semFoto
            ? <span className="flex size-full items-center justify-center rounded-full bg-current/15"><Icon name="school" size={150} fill /></span>
            : <img src={c.foto} alt="" onError={() => setSemFoto(true)} className="size-full rounded-full border-[6px] border-current object-cover object-[50%_20%] md:border-[10px]" />}
        </m.div>
      )}
      <Palco>
        <Fala t={t} className="md:max-w-[52vw]" depois={
          <ul className="mt-4 flex flex-col items-start gap-2 md:mt-6">
            {c.materias.slice(0, 3).map((x: Materia, k) => b >= 9 + k && <m.li key={k} {...surge} className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-base font-semibold md:text-xl">{x.nome} <Selo>{x.semestre}</Selo></m.li>)}
          </ul>} />
      </Palco>
    </>
  );
}

/** Cabo de guerra entre os semestres: a divisa anda a cada round, e no fim o vencedor toma a tela. */
function Placar({ c, t }: De<'placar'>) {
  const b = useBatida(), n = c.rounds.length, total = placar(c.rounds);
  const k = Math.min(n - 1, Math.floor((b - FATO) / ROUND)), acabou = b >= FATO + n * ROUND, r = c.rounds[Math.max(0, k)];
  const pende = Math.max(-24, Math.min(24, ((r.a - r.b) / Math.max(1, r.a, r.b)) * 130)), solto = (b - FATO) % ROUND >= 2;
  const divisa = acabou ? (total.a > total.b ? 100 : total.a < total.b ? 0 : 50) : solto ? 50 + pende : 50;
  const feitos = acabou ? n : k + (solto ? 1 : 0);
  const cores = [tom('sky'), tom('orange')];
  return (
    <>
      <Chamada s={t.antes} />
      {b >= FATO && (
        <>
          <m.div aria-hidden initial={{ x: '100%' }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 26 }} className={cx('absolute inset-0 -z-10', cores[1])} />
          <m.div aria-hidden initial={{ x: '-100%', width: '50%' }} animate={{ x: 0, width: `${divisa}%` }} transition={{ type: 'spring', stiffness: 170, damping: 19 }} className={cx('absolute inset-y-0 left-0 -z-10', cores[0])} />
          {!acabou && (
            <div className="grid h-full grid-cols-2 px-5 pt-24 pb-10 md:px-16 md:pt-28 md:pb-14">
              {([['a', c.a], ['b', c.b]] as const).map(([lado, nome], x) => (
                <div key={lado} className={cx('flex min-w-0 flex-col justify-between', x ? 'items-end text-right text-[var(--c-orange-on)]' : 'text-[var(--c-sky-on)]')}>
                  <div>
                    <m.p {...surge} className="num text-[clamp(1.9rem,8vw,6rem)]">{nome}</m.p>
                    <p aria-hidden className={cx('mt-3 flex gap-1.5 md:gap-2.5', x === 1 && 'justify-end')}>{c.rounds.slice(0, feitos).map((y, i) => (x ? y.b > y.a : y.a > y.b) && <m.span key={i} initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}><Shape shape="sunny" size={34} /></m.span>)}</p>
                  </div>
                  <p key={k} className="num text-[clamp(4rem,19vw,17rem)]"><m.span initial={{ y: '40%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={golpe} className="inline-block"><Conta ate={r[lado]} batidas={1.8} /><span className="text-[0.45em]">{r.sufixo}</span></m.span></p>
                </div>
              ))}
            </div>
          )}
          {!acabou && (
            <AnimatePresence mode="popLayout">
              <m.p key={k} initial={{ y: 60, opacity: 0, rotate: 4 }} animate={{ y: 0, opacity: 1, rotate: -2 }} exit={{ y: -60, opacity: 0 }} transition={golpe} className="absolute inset-x-0 top-[44%] mx-auto w-fit max-w-[86vw] rounded-full bg-[#1d1a22] px-6 py-3 text-center text-xl leading-tight font-semibold text-white md:px-10 md:py-5 md:text-4xl">{r.nome}</m.p>
            </AnimatePresence>
          )}
        </>
      )}
      {acabou && <div className={cx('absolute inset-0', total.b > total.a ? 'text-[var(--c-orange-on)]' : 'text-[var(--c-sky-on)]')}><Palco em="justify-center"><Fala t={t} inicio={0} frase={FATO + n * ROUND + 2} /></Palco>
        {total.b > total.a ? <div className="absolute top-24 right-6 w-[min(56vw,26rem)] md:top-32 md:right-16"><ClipeColado nome="stonks" quando={FATO + n * ROUND + 1} /></div>
          : <Adesivo id={total.a > total.b ? 'baixo-em-disposicao' : 'bom-argumento'} quando={FATO + n * ROUND + 1} className="top-24 right-6 w-[min(42vw,20rem)] md:top-32 md:right-16" />}
      </div>}
    </>
  );
}

/** Dois copos lado a lado: chegam de lados opostos, batem juntos e enchem até a média. */
function Copos({ t, itens }: { t: Texto; itens: (Materia & { media: number; cls: string })[] }) {
  const b = useBatida();
  return (
    <>
      <Chamada s={t.antes} />
      {b >= FATO && (
        <div className="flex h-full flex-col">
          <div className="px-6 pt-24 pb-6 md:px-16 md:pt-28">
            <m.p {...surge} className="text-2xl leading-8 font-semibold tracking-tight text-balance md:text-5xl md:leading-[1.1]">{t.antes}</m.p>
            <m.p initial={false} animate={b >= 9 ? { y: 0, opacity: 1 } : { y: 24, opacity: 0 }} transition={golpe} className="mt-2 max-w-[36rem] text-lg leading-7 font-medium text-pretty md:text-2xl md:leading-9">{t.depois}</m.p>
          </div>
          <div className="flex min-h-0 flex-1 gap-1.5 px-1.5 pb-1.5">
            {itens.map((x, n) => (
              <m.div key={n} initial={{ x: n ? '110%' : '-110%', rotate: n ? 8 : -8 }} animate={{ x: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 22 }} className={cx('relative flex min-w-0 flex-1 flex-col justify-end overflow-hidden rounded-2xl p-5 md:p-10', x.cls)}>
                {b >= 5 && <span aria-hidden className="absolute inset-0"><Fill value={x.media / 100} dir="up" className="opacity-20" /></span>}
                <p className="num relative text-[clamp(4.5rem,17vw,15rem)]">{b >= 5 ? <m.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ duration: em(3), ease: EMPHASIZED }} className="inline-block origin-bottom-left"><Conta ate={x.media} /></m.span> : <span className="opacity-0">0</span>}</p>
                <p className="relative mt-4 text-lg leading-6 font-semibold text-balance break-words md:text-3xl md:leading-9">{x.nome}</p>
                <p className="relative mt-2"><Selo>{x.semestre}</Selo></p>
                {n === 1 && <Adesivo id="tragico" quando={9} className="top-5 right-4 w-[min(32vw,15rem)] md:top-10 md:right-10" />}
              </m.div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

const PARTES: { nome: string; estados: EstadoDoDia[]; entra: number }[] = [
  { nome: 'com aula', estados: ['aula', 'falta'], entra: 10 }, { nome: 'com falta', estados: ['falta'], entra: 12 }, { nome: 'livres', estados: ['livre', 'feriado'], entra: 14 },
];
/** O ano inteiro: os dias acendem de janeiro a dezembro e depois se separam, um tipo por vez. */
function Mapa({ c, t }: De<'mapa'>) {
  const b = useBatida(), memes = useMemes();
  const [deitado] = useState(() => window.innerWidth >= 768);
  const foco = b < 16 ? PARTES.find((p) => b >= p.entra && b < p.entra + 2) : undefined;
  const vale: Record<string, number> = { 'com aula': c.aula, 'com falta': c.falta, livres: c.livre };
  return (
    <>
      <Chamada s={t.antes} />
      {b >= FATO && (
        <div className="flex h-full flex-col justify-between gap-4 px-6 pt-24 pb-[max(2rem,env(safe-area-inset-bottom))] md:px-16 md:pt-24 md:pb-12">
          <div className="relative flex min-h-0 items-stretch gap-6 md:static md:flex-col md:gap-7">
            <AnoInteiro dias={c.dias} foco={foco?.estados} corre={b === PRONTA ? undefined : em(5)} className={deitado ? 'ano-deitado' : undefined} style={{ '--p': deitado ? 'min(calc((100vw - 8rem) / 32), calc(48dvh / 12))' : 'min(calc(58vw / 12), calc(60dvh / 32))' } as CSSProperties} />
            <dl className="flex min-w-0 flex-1 flex-col gap-6 pt-3 md:flex-none md:flex-row md:gap-14 md:pt-0">
              {PARTES.map((p) => b >= p.entra && (
                <m.div key={p.nome} {...surge} className="flex flex-col-reverse justify-end md:flex-row-reverse md:items-baseline md:gap-3">
                  <dt className="text-base leading-5 font-semibold md:text-2xl">{p.nome}</dt>
                  <dd className="num text-[3.4rem] md:text-7xl" style={{ color: p.nome === 'com falta' ? COR_DO_DIA.falta : undefined }}><Conta ate={vale[p.nome]} batidas={1.5} /></dd>
                </m.div>
              ))}
            </dl>
          {/* Procurando os dias em que não foi */}
          {memes && c.falta > 0 && b >= 12 && <m.img src="/retro/perdido.webp" alt="" aria-hidden draggable={false} initial={{ x: '120%' }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 90, damping: 18 }} className="pointer-events-none absolute -right-7 bottom-0 h-[min(27dvh,60vw)] md:fixed md:right-10 md:h-[38dvh]" />}
          </div>
          <Fala t={t} frase={16} className="[&>p:last-of-type]:mt-2 md:[&>p:last-of-type]:mt-3"><p aria-hidden className="num mt-2 text-[15vw] md:text-[6.5rem]"><Conta ate={c.dias.length} batidas={5} reta /> dias</p></Fala>
        </div>
      )}
    </>
  );
}
