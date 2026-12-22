// A reviravolta acadêmica: a cena de quem estava perdido numa matéria e passou. A matéria e as notas aparecem; na hora de
// compartilhar, dá para escondê-las, e a imagem sai sem elas.
import { inst, nomeDaProva } from '../../lib/instituicao';
import { useRef, useState, type Ref } from 'react';
import { m } from 'motion/react';
import type { Cena, Texto } from '../../lib/retro';
import { Fill } from '../Fill';
import { cx } from '../ui';
import type { Quem } from './Cenas';
import { Cartao, Mandar } from './Final';
import { useMemes } from './Memes';
import { Chamada, em, Fala, FATO, golpe, Letras, Palco, PRONTA, surge, tom, useBatida } from './tempo';

type Virada = Extract<Cena, { tipo: 'virada' }>;
type Linhas = [string, string][];
/** A batida em que a linha cruza a média e a tela muda de cor. */
export const VIROU = 11;
// A queda, o fundo e a subida. A média passa em y = 40
const LINHA = 'M-4 30 C10 30 14 44 24 58 S36 78 48 78 S66 62 74 40 S90 8 108 2';
const traco = { fill: 'none', stroke: 'currentColor', vectorEffect: 'non-scaling-stroke' } as const;

/** A matéria e as notas de uma cena. */
export function Detalhes({ linhas, entra, some }: { linhas: Linhas; entra: number; some?: boolean }) {
  const b = useBatida();
  return (
    <m.dl initial={false} animate={b >= entra ? { y: 0, opacity: some ? 0 : 1 } : { y: 24, opacity: 0 }} transition={golpe} aria-hidden={some} className="mt-6 flex max-w-[44rem] flex-wrap gap-x-8 gap-y-4 md:mt-8 md:gap-x-12">
      {linhas.map(([k, x]) => /^\d+$/.test(x)
        ? <div key={k}><dt className="text-sm font-semibold md:text-lg">{k}</dt><dd className="num mt-1 text-5xl md:text-7xl">{x}</dd></div>
        : <div key={k} className="w-full"><dt className="sr-only">{k}</dt><dd className="text-xl leading-6 font-semibold text-balance md:text-3xl md:leading-9">{x}</dd></div>)}
    </m.dl>
  );
}

const linhasDa = (c: Virada): Linhas => [['Matéria', `${c.nome}, ${c.semestre}`], ['Primeira nota', String(c.de)], [c.final !== null ? nomeDaProva() : 'Última nota', String(c.para)]];

export function Reviravolta({ c, t, quem }: { c: Virada; t: Texto; quem: Quem }) {
  const b = useBatida(), pronta = b === PRONTA, memes = useMemes();
  const [esconde, setEsconde] = useState(false);
  const cartao = useRef<HTMLDivElement>(null);

  // Melhorou sem ter corrido risco: a mesma ideia, contada em menos tempo
  if (!c.salvou) return (
    <>
      <Chamada s={t.antes} />
      {b >= FATO && <span aria-hidden className={cx('absolute inset-0 -z-10', tom('orange'))}><Fill value={0.62} dir="up" className="opacity-20" /></span>}
      <div className="h-full text-[var(--c-orange-on)]">{memes && b >= 6 && <m.img src="/retro/boxeador.webp" alt="" aria-hidden draggable={false} initial={{ y: '100%' }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 90, damping: 16 }} className="recortado pointer-events-none absolute right-0 bottom-0 w-[min(88vw,42rem)] max-md:opacity-95" />}<Palco em={memes ? 'justify-start md:justify-center' : 'justify-center'}><Fala t={t} frase={9} depois={<Detalhes entra={11} linhas={linhasDa(c)} />} /></Palco></div>
    </>
  );

  return (
    <>
      <Chamada s={t.antes} />
      {b >= FATO && (
        <>
          {/* A luz nasce por trás de quem se levanta */}
          {b >= 6 && <m.span aria-hidden initial={{ opacity: 0, scale: 0.4, y: '60%' }} animate={b >= 9 ? { opacity: 1, scale: 1.1, y: '0%' } : { opacity: 0.8, scale: 0.8, y: '34%' }} transition={{ duration: em(3), ease: 'easeInOut' }} className={cx(LUGAR, 'h-[74dvh] bg-[radial-gradient(closest-side,#ff8a3c,#a5322d_52%,transparent)] md:h-[100dvh]')} />}
          {/* A linha desce até o fundo, espera um pouco e atravessa a média */}
          <m.span aria-hidden initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: em(1), ease: 'easeOut' }} className="absolute inset-x-0 top-[40%] origin-left border-t-[3px] border-dashed border-current opacity-55" />
          <m.svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" initial={pronta ? false : { clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: b >= 9 ? 'inset(0 0% 0 0)' : 'inset(0 48% 0 0)' }} transition={{ duration: em(b >= 9 ? 2.6 : 4), ease: b >= 9 ? [0.5, 0, 0.6, 1] : [0.3, 0, 0.3, 1] }} className="absolute inset-0 size-full text-[#ff8552]"><path d={LINHA} {...traco} style={{ strokeWidth: 'clamp(14px,2.6vw,36px)' }} /></m.svg>
          <m.span aria-hidden {...surge} className="absolute top-[calc(40%-2.25rem)] right-6 text-lg font-semibold md:right-16 md:text-2xl">média</m.span>
          {/* Na contraluz: primeiro só o punho, depois quase de pé. É a mesma posição da cena seguinte, em que ele ganha cor */}
          {memes && b >= 6 && b < VIROU + 3 && <div aria-hidden className={cx(LUGAR, 'overflow-visible')}><m.div initial={{ y: '125%', rotate: 9 }} animate={b >= 9 ? { y: '24%', rotate: 3 } : { y: '76%', rotate: 7 }} transition={{ type: 'spring', stiffness: 34, damping: 14 }} className="h-full origin-bottom"><Heroi className="[filter:brightness(0)]" /></m.div></div>}
          {b >= 6 && b < VIROU && <m.p key={b >= 9 ? 'mas' : 'fundo'} aria-hidden {...surge} className="absolute top-[14%] left-6 text-5xl leading-none font-semibold tracking-[-0.04em] md:top-auto md:bottom-20 md:left-16 md:text-8xl">{b >= 9 ? 'só que…' : 'estava feio'}</m.p>}
        </>
      )}
      {b >= VIROU && (
        <m.div initial={pronta ? false : { clipPath: 'circle(0% at 62% 40%)' }} animate={{ clipPath: 'circle(150% at 62% 40%)' }} transition={{ duration: em(1.6), ease: [0.5, 0, 0.2, 1] }} className="absolute inset-0 overflow-hidden" style={{ background: AURORA.escuro, color: AURORA.claro }}>
          <Ceu />
          {/* A nota final cresce por trás, e o punho passa entre os algarismos */}
          <div className={LUGAR}>
            <m.div initial={pronta ? false : { y: '46%', scale: 0.7 }} animate={{ y: 0, scale: 1, opacity: esconde ? 0 : 1 }} transition={{ type: 'spring', stiffness: 46, damping: 13, delay: pronta ? 0 : em(0.6), opacity: { duration: 0.2 } }} className="absolute inset-x-0 top-[6%] flex justify-center"><NotaGigante de={c.de} ate={c.para} vao={memes} /></m.div>
            {memes && <m.div aria-hidden initial={pronta ? false : { y: '24%', rotate: 3 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 60, damping: 12, delay: pronta ? 0 : em(0.5) }} className="relative h-full origin-bottom"><Heroi className="drop-shadow-[0_0_22px_rgb(255_224_138/.55)]" /></m.div>}
          </div>
          {/* O chão escuro segura o texto */}
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-[62%] max-md:[@media(max-height:720px)]:h-[78%] md:inset-y-0 md:right-auto md:h-full md:w-[62%]"><span className="absolute inset-0 md:hidden" style={{ background: `linear-gradient(transparent, ${AURORA.escuro} 46%)` }} /><span className="absolute inset-0 max-md:hidden" style={{ background: `linear-gradient(90deg, ${AURORA.escuro} 45%, transparent)` }} /></span>
          <div className="absolute inset-x-0 bottom-0 px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:inset-y-0 md:right-auto md:flex md:w-[56vw] md:flex-col md:justify-center md:px-16">
            {b >= 14 && <Letras s={t.titulo} className="text-[min(15vw,8.5vw+3rem,7.6dvh)] leading-[0.92] font-semibold tracking-[-0.05em] md:text-[min(8vw,18dvh)]" />}
            <m.p initial={false} animate={b >= 16 ? { y: 0, opacity: 1 } : { y: 24, opacity: 0 }} transition={golpe} className="mt-3 max-w-[38rem] text-lg leading-6 font-medium text-pretty md:mt-7 md:text-3xl md:leading-10">{t.depois}</m.p>
            <m.p initial={false} animate={b >= 17 ? { y: 0, opacity: esconde ? 0 : 1 } : { y: 24, opacity: 0 }} transition={golpe} aria-hidden={esconde} className="mt-3 max-w-[38rem] text-base leading-5 font-semibold text-balance md:mt-6 md:text-2xl md:leading-8" style={{ color: AURORA.ouro }}>{c.nome}, {c.semestre}. {c.final !== null ? `Primeira nota ${c.de}, ${nomeDaProva().toLowerCase()} ${c.para}.` : `De ${c.de} a ${c.para}.`}</m.p>
            <m.div initial={false} animate={b >= 18 ? { y: 0, opacity: 1 } : { y: 24, opacity: 0 }} transition={golpe} inert={b < 18} className="mt-4 md:mt-8">
              <Mandar cartao={cartao} arquivo={`supaco-reviravolta-${quem.convite.ano}.png`} convite={quem.convite} frase={`Minha reviravolta acadêmica de ${quem.convite.ano}. E a sua retrospectiva?`} style={{ background: AURORA.claro, color: AURORA.escuro }} aoTocar={quem.pausar} />
              <button type="button" aria-pressed={esconde} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={() => { quem.pausar(); setEsconde((v) => !v); }} className="-mt-3 -ml-2 inline-flex min-h-11 items-center px-2 text-sm font-medium underline decoration-1 underline-offset-4">{esconde ? 'Mostrar matéria e notas' : 'Esconder matéria e notas'}</button>
            </m.div>
          </div>
          <div aria-hidden className="fixed top-0 left-[300vw]"><CartaoVirada ref={cartao} c={c} quem={quem} frase={t.depois} esconde={esconde} heroi={memes} /></div>
        </m.div>
      )}
    </>
  );
}

/** As cores do amanhecer: o chão, o texto e o destaque. */
export const AURORA = { escuro: '#3a0a22', claro: '#fff3da', ouro: '#ffd27a' };
/** Onde ele fica de pé: no alto, no celular; à direita, em tela larga. */
const LUGAR = 'pointer-events-none absolute inset-x-0 top-[9dvh] flex h-[52dvh] justify-center max-md:[@media(max-height:720px)]:top-[7dvh] max-md:[@media(max-height:720px)]:h-[40dvh] md:inset-x-auto md:top-[8dvh] md:right-[2vw] md:h-[92dvh] md:w-[52vw]';
/** O braço fica no meio do lugar, e não o corpo: é ele que separa os algarismos. */
const Heroi = ({ className }: { className?: string }) => <img src="/retro/heroi.webp" alt="" draggable={false} className={cx('heroi h-full w-auto max-w-none -translate-x-[14%]', className)} />;

function Ceu() {
  return (
    <span aria-hidden className="absolute inset-0 md:left-[30%]">
      <span className="absolute inset-0 bg-[radial-gradient(circle_at_50%_34%,#fff0b8_0%,#ffc24d_16%,#ff8a3c_36%,#d8402f_60%,#7a1636_82%,#3a0a22_100%)] md:bg-[radial-gradient(circle_at_54%_46%,#fff0b8_0%,#ffc24d_16%,#ff8a3c_36%,#d8402f_56%,#7a1636_72%,#3a0a22_88%)]" />
      <span className="raios absolute top-[34%] left-1/2 size-[220vmax] -translate-1/2 md:top-[46%] md:left-[54%]" />
    </span>
  );
}

/** A primeira nota cai, e a última sobe por trás dele. Sem contagem: algarismo gigante trocando depressa pisca. Com dois algarismos, sobra um vão no meio para o braço. */
function NotaGigante({ de, ate, vao }: { de: number; ate: number; vao: boolean }) {
  const b = useBatida(), subiu = b >= VIROU + 3;
  const nota = (n: number) => { const s = String(n).padStart(2, '0'); return <p className={cx('num flex text-[min(46vw,30dvh)] max-md:[@media(max-height:720px)]:text-[24dvh] leading-[0.86] md:text-[min(24vw,52dvh)]', vao && n < 100 && 'gap-[0.34em]')} style={{ color: '#7a1636' }}><span>{s.slice(0, -1)}</span><span>{s.slice(-1)}</span></p>; };
  return (
    <span aria-hidden className="grid justify-items-center *:[grid-area:1/1]">
      <m.span initial={false} animate={subiu ? { y: '110%', opacity: 0 } : { y: 0, opacity: 1 }} transition={{ duration: em(0.9), ease: [0.5, 0, 0.8, 0.4] }}>{nota(de)}</m.span>
      <m.span initial={b === PRONTA ? false : { y: '130%', opacity: 0 }} animate={subiu ? { y: 0, opacity: 1 } : { y: '130%', opacity: 0 }} transition={{ type: 'spring', stiffness: 60, damping: 13, delay: b === PRONTA ? 0 : em(0.7) }}>{nota(ate)}</m.span>
    </span>
  );
}

/** A imagem para mandar: ele de pé no amanhecer, com a nota atrás. Leva a matéria e as notas, a não ser que a pessoa esconda. */
export function CartaoVirada({ ref, fonte = '9px', c, quem, frase, esconde, heroi }: { ref: Ref<HTMLDivElement>; fonte?: string; c: Virada; quem: Quem; frase: string; esconde: boolean; heroi: boolean }) {
  const s = String(c.para).padStart(2, '0');
  return (
    <Cartao ref={ref} perfil="virada" fonte={fonte}>
      <div className="absolute inset-0" style={{ color: AURORA.claro, background: 'radial-gradient(circle at 50% 32%, #fff0b8 0%, #ffc24d 16%, #ff8a3c 36%, #d8402f 58%, #7a1636 78%, #3a0a22 100%)' }}>
        {!esconde && <p className={cx('num absolute inset-x-0 top-[0.34em] flex justify-center text-[17em]', heroi && c.para < 100 && 'gap-[0.34em]')} style={{ color: '#7a1636' }}><span>{s.slice(0, -1)}</span><span>{s.slice(-1)}</span></p>}
        {heroi && <img src="/retro/heroi.webp" alt="" className="absolute top-[2.4em] left-1/2 h-[31em] w-auto max-w-none -translate-x-[63%]" />}
        <div className="absolute inset-x-0 bottom-0 h-[31em]" style={{ background: 'linear-gradient(transparent, #3a0a22 38%)' }} />
        <div className="absolute inset-x-0 bottom-0 p-[2.6em]">
          <p className="text-[6em] leading-[0.92] font-semibold tracking-[-0.05em]">Reviravolta acadêmica</p>
          <p className="mt-[0.5em] text-[2.3em] leading-[1.15] font-medium text-balance">{frase}</p>
          {!esconde && <p className="mt-[0.5em] text-[2.1em] leading-[1.15] font-semibold text-balance" style={{ color: AURORA.ouro }}>{c.nome}: de {c.de} a {c.para}</p>}
          <p className="mt-[0.9em] flex justify-between text-[1.6em] font-semibold"><span>{quem.nome}, {inst.sigla} {quem.convite.ano}</span><span>supaco.vercel.app</span></p>
        </div>
      </div>
    </Cartao>
  );
}
