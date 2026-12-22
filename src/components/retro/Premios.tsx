// A premiação: a cortina abre, três troféus sobem ao palco, do terceiro ao primeiro, e depois vêm as medalhas com o motivo.
import { useState, type PointerEvent } from 'react';
import { m } from 'motion/react';
import { BATIDA, ler } from '../../lib/ritmo';
import type { Cena, Texto } from '../../lib/retro';
import { PALCO, type Trofeu as Premio } from '../../lib/trofeus';
import { tamanho } from '../Cinetico';
import { Motivo, naVitrine, Peca, PECA_TROFEU, Trofeu } from '../Trofeu';
import { Vitrine } from '../Vitrine';
import { cx } from '../ui';
import type { Quem } from './Cenas';
import { Clipe, useMemes } from './Memes';
import { Chamada, em, FATO, golpe, Letras, surge, useBatida } from './tempo';

type Premios = Extract<Cena, { tipo: 'premios' }>;
const fala = (x: Premio, zueira: boolean) => (zueira ? x.zueira : x.serio);
/** Quem sobe ao palco e em que batida; a última é a da estante. */
export function programa(c: Premios, zueira: boolean) {
  const sobem = c.trofeus.slice(0, PALCO).reverse();
  return { sobem, quando: sobem.reduce((a, x) => [...a, a[a.length - 1] + Math.ceil((ler(x.nome, x.medida, fala(x, zueira)) + 1) / BATIDA)], [FATO + 1]) };
}

const LISTRAS = 'repeating-linear-gradient(90deg, #7d1a35 0 34px, #651129 34px 68px)';

export function Premios({ c, t, quem }: { c: Premios; t: Texto; quem: Quem }) {
  const b = useBatida(), memes = useMemes(), { sobem, quando } = programa(c, quem.zueira);
  const [aberto, setAberto] = useState<number | null>(null);
  const estante = b >= quando[sobem.length];
  // O que passa de oito medalhas fica para a página: aqui o motivo precisa caber
  const itens = c.trofeus.map((y, i) => ({ y, i })), tacas = itens.filter(({ y }) => y.taca).slice(0, 4), medalhas = itens.filter(({ y }) => !y.taca).slice(0, 8);
  const abrir = (i: number) => ({ onPointerDown: (e: PointerEvent) => e.stopPropagation(), onPointerUp: (e: PointerEvent) => e.stopPropagation(), onClick: () => { quem.pausar(); setAberto(i); } });
  const k = sobem.findIndex((_, i) => b >= quando[i] && b < quando[i + 1]), x = sobem[k];
  return (
    <>
      {/* A chamada passa por cima do brinde */}
      {b < FATO && memes && <div aria-hidden className="absolute inset-0 overflow-hidden"><Clipe nome="gatsby" className="size-full scale-[1.2] object-[50%_30%]" /><span className="absolute inset-0 bg-[#3b0d1b]/65" /></div>}
      <Chamada s={t.antes} />
      {b >= FATO && (
        <div className="absolute inset-0 overflow-hidden bg-[#3b0d1b]">
          {/* O facho e o chão do palco */}
          <m.span aria-hidden initial={{ opacity: 0 }} animate={{ opacity: estante ? 0.35 : 1 }} transition={{ duration: em(1.5) }} className="absolute inset-0 bg-[radial-gradient(ellipse_46%_60%_at_50%_34%,#c5475f_0%,transparent_100%)] md:bg-[radial-gradient(ellipse_30%_70%_at_74%_46%,#c5475f_0%,transparent_100%)]" />
          {x && (
            <div key={k} className="absolute inset-0 flex flex-col items-center justify-center gap-6 px-6 pt-20 pb-8 text-center md:flex-row-reverse md:gap-14 md:px-16 md:text-left">
              <m.div initial={{ y: '70vh', scale: 0.7 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 130, damping: 16 }} className="w-[min(60vw,34dvh)] shrink-0 md:w-[min(34vw,56dvh)]"><Trofeu id={x.id} valor={x.valor} brilha className="w-full drop-shadow-[0_22px_26px_rgb(0_0_0/.45)]" /></m.div>
              <div className="w-full md:min-w-0 md:flex-1">
                <m.p {...surge} className="text-lg font-semibold text-[#ffd98a] md:text-2xl">{`${sobem.length - k}º lugar`}</m.p>
                <Letras s={x.nome} atraso={em(0.5)} passo={0.025} className="mt-1 leading-[0.98] font-semibold tracking-[-0.045em] text-balance" style={tamanho(x.nome, 11.5, 6.5)} />
                <m.p {...surge} transition={{ ...golpe, delay: em(1.6) }} className="mt-3 text-xl leading-7 font-semibold text-balance md:mt-6 md:text-4xl md:leading-[1.15]"><span className="num text-[1.5em] text-[#ffd98a]">{x.valor}</span> {x.medida}</m.p>
                <m.p {...surge} transition={{ ...golpe, delay: em(2.6) }} className="mt-2 text-lg leading-7 font-medium text-balance md:mt-4 md:text-2xl md:leading-9">{fala(x, quem.zueira)}</m.p>
              </div>
            </div>
          )}
          {estante && (
            <div className="absolute inset-0 flex flex-col px-5 pt-24 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:px-16 md:pt-28 md:pb-10">
              <div className="md:flex md:items-end md:justify-between md:gap-10">
                <Letras s={t.titulo} className="text-[min(8.6vw,5rem)] leading-[1] font-semibold tracking-[-0.045em]" />
                <m.p {...surge} transition={{ ...golpe, delay: em(1.5) }} className="mt-2 max-w-md text-lg leading-6 font-medium text-pretty md:text-right md:text-2xl md:leading-8">{t.depois}</m.p>
              </div>
              <div className="mt-4 flex min-h-0 flex-1 flex-col gap-4 md:mt-8 md:flex-row md:gap-12">
                <ul className="flex h-[26%] min-h-0 shrink-0 gap-2 md:h-full md:w-[38%] md:flex-wrap md:content-stretch">
                  {tacas.map(({ y, i }, n) => (
                    <li key={y.id} className={cx('flex min-h-0 min-w-0 flex-1 flex-col md:h-[calc(50%-0.25rem)] md:flex-none', tacas.length === 3 && !n ? 'md:w-full' : 'md:w-[calc(50%-0.25rem)]')}>
                      <m.button type="button" aria-label={`Ver o troféu ${y.nome}`} initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 17, delay: 0.1 + n * 0.06 }} {...abrir(i)} className="flex min-h-0 flex-1 flex-col items-center focus-visible:outline-2 focus-visible:outline-white">
                        <Trofeu id={y.id} valor={y.valor} className="min-h-0 w-full flex-1" /><span className="mt-1.5 line-clamp-2 min-h-[2.2em] text-center text-[13px] leading-[1.1] font-semibold text-balance md:min-h-0 md:text-lg">{y.nome}</span>
                      </m.button>
                    </li>
                  ))}
                </ul>
                <ul className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-2 md:gap-3">
                  {medalhas.map(({ y, i }, n) => (
                    <li key={y.id} className="min-h-0">
                      <m.button type="button" aria-label={`Ver a medalha ${y.nome}`} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 240, damping: 20, delay: 0.5 + n * 0.09 }} {...abrir(i)} className="flex size-full max-h-[8.5rem] items-center gap-2 overflow-hidden rounded-[20px] bg-[#561a2b] pr-2.5 pl-2 text-left focus-visible:outline-2 focus-visible:outline-white md:gap-5 md:rounded-[28px] md:px-5">
                        <Peca id={y.id} valor={y.valor} className="h-[88%] w-[58px] shrink-0 self-start md:w-[88px]" />
                        <span className="min-w-0"><b className="line-clamp-2 text-[15px] leading-[1.12] font-semibold tracking-tight md:text-xl">{y.nome}</b><span className="mt-1 line-clamp-2 text-[13px] leading-4 font-medium md:text-base md:leading-5"><Motivo c={y} /></span></span>
                      </m.button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          {/* A cortina */}
          {[-1, 1].map((l) => <m.span key={l} aria-hidden initial={{ x: 0 }} animate={{ x: `${l * 101}%` }} transition={{ duration: em(2.4), ease: [0.5, 0, 0.2, 1] }} style={{ background: LISTRAS }} className={cx('absolute inset-y-0 w-[50.5%]', l < 0 ? 'left-0' : 'right-0')} />)}
        </div>
      )}
      {aberto !== null && <Vitrine peca={PECA_TROFEU} itens={c.trofeus.map(naVitrine)} inicio={aberto} quem={quem.nome} onClose={() => setAberto(null)} />}
    </>
  );
}
