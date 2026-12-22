// A premiação: a cortina abre, três troféus sobem ao palco, do terceiro ao primeiro, e depois a estante toda.
import { useState } from 'react';
import { m } from 'motion/react';
import { BATIDA, ler } from '../../lib/ritmo';
import type { Cena, Texto } from '../../lib/retro';
import type { Trofeu as Premio } from '../../lib/trofeus';
import { tamanho } from '../Cinetico';
import { naVitrine, PECA_TROFEU, Trofeu } from '../Trofeu';
import { Vitrine } from '../Vitrine';
import { cx } from '../ui';
import type { Quem } from './Cenas';
import { Clipe, useMemes } from './Memes';
import { Chamada, em, FATO, golpe, Letras, surge, useBatida } from './tempo';

type Premios = Extract<Cena, { tipo: 'premios' }>;
const fala = (x: Premio, zueira: boolean) => (zueira ? x.zueira : x.serio);
/** Quem sobe ao palco e em que batida; a última é a da estante. */
export function programa(c: Premios, zueira: boolean) {
  const sobem = c.trofeus.slice(0, 3).reverse();
  return { sobem, quando: sobem.reduce((a, x) => [...a, a[a.length - 1] + Math.ceil((ler(x.nome, x.medida, fala(x, zueira)) + 1) / BATIDA)], [FATO + 1]) };
}

const LISTRAS = 'repeating-linear-gradient(90deg, #7d1a35 0 34px, #651129 34px 68px)';

export function Premios({ c, t, quem }: { c: Premios; t: Texto; quem: Quem }) {
  const b = useBatida(), memes = useMemes(), { sobem, quando } = programa(c, quem.zueira);
  const [aberto, setAberto] = useState<number | null>(null);
  const estante = b >= quando[sobem.length], n = c.trofeus.length;
  const k = sobem.findIndex((_, i) => b >= quando[i] && b < quando[i + 1]), x = sobem[k];
  // A estante enche a tela: menos colunas quando há poucos
  const colunas = n <= 4 ? 2 : n <= 12 ? 3 : n <= 20 ? 4 : 5, largas = Math.min(n, n <= 5 ? n : Math.ceil(n / (n <= 12 ? 2 : 3)));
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
                <Letras s={t.titulo} className="text-[min(14vw,6rem)] leading-[0.95] font-semibold tracking-[-0.045em]" />
                <m.p {...surge} transition={{ ...golpe, delay: em(1.5) }} className="mt-2 max-w-md text-lg leading-6 font-medium text-pretty md:text-right md:text-2xl md:leading-8">{t.depois}</m.p>
              </div>
              <ul className="mt-5 grid min-h-0 flex-1 auto-rows-fr gap-x-2 gap-y-3 md:mt-8 md:gap-x-5 [grid-template-columns:repeat(var(--n),minmax(0,1fr))] md:[grid-template-columns:repeat(var(--l),minmax(0,1fr))]" style={{ '--n': colunas, '--l': largas } as React.CSSProperties}>
                {c.trofeus.map((y, i) => (
                  <li key={y.id} className="relative min-h-0 border-b-[6px] border-[#8f5a33] md:border-b-[10px]">
                    <m.button type="button" aria-label={`Ver o troféu ${y.nome}`} initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 17, delay: 0.1 + i * 0.05 }}
                      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={() => { quem.pausar(); setAberto(i); }} className="absolute inset-0 flex items-end justify-center rounded-t-xl focus-visible:outline-2 focus-visible:outline-white"><Trofeu id={y.id} valor={y.valor} className="size-full" /></m.button>
                  </li>
                ))}
              </ul>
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
