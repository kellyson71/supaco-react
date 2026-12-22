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
          {/* A linha desce até o fundo, espera um pouco e atravessa a média */}
          <m.span aria-hidden initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: em(1), ease: 'easeOut' }} className="absolute inset-x-0 top-[40%] origin-left border-t-[3px] border-dashed border-current opacity-55" />
          <m.svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" initial={pronta ? false : { clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: b >= 9 ? 'inset(0 0% 0 0)' : 'inset(0 48% 0 0)' }} transition={{ duration: em(b >= 9 ? 2.6 : 4), ease: b >= 9 ? [0.5, 0, 0.6, 1] : [0.3, 0, 0.3, 1] }} className="absolute inset-0 size-full text-[#ff8552]"><path d={LINHA} {...traco} style={{ strokeWidth: 'clamp(14px,2.6vw,36px)' }} /></m.svg>
          <m.span aria-hidden {...surge} className="absolute top-[calc(40%-2.25rem)] right-6 text-lg font-semibold md:right-16 md:text-2xl">média</m.span>
          {/* Quem apanhou vai se levantando no escuro: primeiro um joelho, depois quase de pé */}
          {memes && b >= 6 && b < VIROU + 2 && <m.img src="/retro/heroi.webp" alt="" aria-hidden draggable={false} initial={{ y: '100%', rotate: 14 }} animate={b >= 9 ? { y: '30%', rotate: 4 } : { y: '66%', rotate: 11 }} transition={{ type: 'spring', stiffness: 46, damping: 15 }} className="pointer-events-none absolute right-[-6%] bottom-0 h-[62dvh] origin-bottom md:right-[8%] md:h-[88dvh]" style={{ filter: 'brightness(0) invert(.27)' }} />}
          {b >= 6 && b < VIROU && <m.p key={b >= 9 ? 'mas' : 'fundo'} aria-hidden {...surge} className="absolute bottom-14 left-6 text-4xl leading-none font-semibold tracking-[-0.04em] md:bottom-20 md:left-16 md:text-7xl">{b >= 9 ? 'só que…' : 'estava feio'}</m.p>}
        </>
      )}
      {b >= VIROU && (
        <m.div initial={pronta ? false : { clipPath: 'circle(0% at 74% 40%)' }} animate={{ clipPath: 'circle(150% at 74% 40%)' }} transition={{ duration: em(1.6), ease: [0.5, 0, 0.2, 1] }} className={cx('absolute inset-0 overflow-hidden', tom('orange'))}>
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full opacity-10"><path d={LINHA} {...traco} style={{ strokeWidth: 'clamp(28px,6vw,90px)' }} /></svg>
          <Palco em="justify-center">
            <div className={cx('max-w-[74rem]', memes && 'relative -mt-10 pt-[28dvh] md:mt-0 md:pt-0')}>
              {/* De pé, na frente do próprio título */}
              {memes && b >= 13 && <m.img src="/retro/heroi.webp" alt="" aria-hidden draggable={false} initial={pronta ? false : { y: '70%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 80, damping: 15, opacity: { duration: 0.15 } }} className="heroi pointer-events-none absolute top-0 right-[2%] z-10 h-[37dvh] md:fixed md:top-auto md:right-[5vw] md:bottom-0 md:h-[90dvh]" />}
              <Letras s={t.titulo} atraso={em(0.8)} className="text-[min(17vw,12rem,19dvh)] leading-[0.92] font-semibold tracking-[-0.05em]" />
              <m.p initial={false} animate={b >= 14 ? { y: 0, opacity: 1 } : { y: 24, opacity: 0 }} transition={golpe} className="mt-5 max-w-[38rem] text-xl leading-7 font-medium text-pretty md:mt-7 md:text-3xl md:leading-10">{t.depois}</m.p>
              <Detalhes entra={16} linhas={linhasDa(c)} some={esconde} />
              <m.div initial={false} animate={b >= 18 ? { y: 0, opacity: 1 } : { y: 24, opacity: 0 }} transition={golpe} inert={b < 18} className="mt-5 md:mt-8">
                <Mandar cartao={cartao} arquivo={`supaco-reviravolta-${quem.convite.ano}.png`} convite={quem.convite} frase={`Minha reviravolta acadêmica de ${quem.convite.ano}. E a sua retrospectiva?`} style={{ background: 'var(--c-orange-on)', color: 'var(--c-orange)' }} aoTocar={quem.pausar} />
                <button type="button" aria-pressed={esconde} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={() => { quem.pausar(); setEsconde((v) => !v); }} className="-ml-2 inline-flex min-h-11 items-center px-2 text-sm font-medium underline decoration-1 underline-offset-4">{esconde ? 'Mostrar matéria e notas' : 'Esconder matéria e notas'}</button>
              </m.div>
            </div>
          </Palco>
          <div aria-hidden className="fixed top-0 left-[300vw]"><CartaoVirada ref={cartao} c={c} quem={quem} frase={t.depois} esconde={esconde} /></div>
        </m.div>
      )}
    </>
  );
}

/** A imagem para mandar: a linha que cai e volta. Leva a matéria e as notas, a não ser que a pessoa esconda. */
function CartaoVirada({ ref, c, quem, frase, esconde }: { ref: Ref<HTMLDivElement>; c: Virada; quem: Quem; frase: string; esconde: boolean }) {
  return (
    <Cartao ref={ref} perfil="virada" fonte="9px">
      <div className="flex h-full flex-col">
        <p className="flex justify-between px-[1.55em] pt-[1.55em] text-[1.7em] font-semibold"><span>{quem.nome}, {quem.convite.ano}</span><span>{inst.sigla}</span></p>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="mt-[1em] min-h-0 w-full flex-1">
          <path d="M0 40 H100" {...traco} strokeWidth="2" strokeDasharray="7 7" opacity=".6" />
          <path d={LINHA} {...traco} strokeWidth="18" />
        </svg>
        <div className="px-[2.6em] pb-[2.6em]">
          <p className="text-[5.8em] leading-[0.92] font-semibold tracking-[-0.05em]">Reviravolta acadêmica</p>
          <p className="mt-[0.7em] text-[1.9em] leading-[1.25] font-medium">{frase}</p>
          {!esconde && (
            <div className="mt-[1.6em] flex items-end justify-between gap-[1.6em] border-t-[0.2em] border-current pt-[1.4em]">
              <p className="text-[1.6em] leading-[1.2] font-semibold text-balance">{c.nome}</p>
              <p className="num shrink-0 text-[4em]"><span className="text-[0.55em] opacity-70">{c.de}</span> {c.para}</p>
            </div>
          )}
          <p className="mt-[1.3em] text-[1.4em] font-semibold">Veja a sua em supaco.vercel.app</p>
        </div>
      </div>
    </Cartao>
  );
}
