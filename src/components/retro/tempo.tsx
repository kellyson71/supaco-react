// O tempo e o texto das cenas da retrospectiva. Tudo é contado em batidas (`lib/ritmo.ts`). Uma cena tem três atos: a chamada
// ocupa a tela (0), o fato entra com a arte (FATO) e a frase fecha (FRASE). 
import { createContext, useContext, useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import { animate, AnimatePresence, m } from 'motion/react';
import type { Texto } from '../../lib/retro';
import { TONES, type Tone } from '../../lib/tones';
import { BATIDA } from '../../lib/ritmo';
import { Letras as LetrasBase, tamanho } from '../Cinetico';
import { cx } from '../ui';

export const FATO = 4, FRASE = 8;
/** O movimento das cenas: chega e assenta, sem tranco. */
export const golpe = { type: 'spring', stiffness: 210, damping: 26, mass: 0.9 } as const;
/** As letras entram mais devagar aqui do que na entrega das medalhas. */
export const Letras = (p: ComponentProps<typeof LetrasBase>) => <LetrasBase passo={0.045} {...p} />;
/** Com as animações desligadas, a cena já nasce no fim. */
export const PRONTA = 99;
/** Quantas batidas já passaram nesta cena. */
export const Batida = createContext(0);
export const useBatida = () => useContext(Batida);
export const em = (batidas: number) => batidas * BATIDA;
export const tom = (t: Tone) => cx(TONES[t].color, TONES[t].on);
export const surge = { initial: { y: 36, opacity: 0 }, animate: { y: 0, opacity: 1 }, transition: { ...golpe, delay: 0.1 } } as const;

/** O primeiro ato: a frase de chamada enche a tela, uma palavra a cada meia batida, e sai para dar lugar ao fato. */
export function Chamada({ s, ate = FATO }: { s: string; ate?: number }) {
  const b = useBatida();
  const palavras = s.split(' '), passo = Math.min(0.4, (ate - 2.4) / palavras.length);
  return (
    <AnimatePresence>
      {b < ate && (
        <m.div key="chamada" aria-hidden initial={{ scale: 1 }} animate={{ scale: 1.035 }} exit={{ y: '-10vh', opacity: 0, transition: { duration: 0.3, ease: 'easeIn' } }} transition={{ duration: em(ate), ease: 'linear' }} className="absolute inset-0 flex origin-left items-center px-6 md:px-16">
          <p className="max-w-[82rem] leading-[1] font-semibold tracking-[-0.045em] text-balance" style={tamanho(s, s.length > 48 ? 9 : s.length > 30 ? 12 : 15, s.length > 48 ? 6 : s.length > 30 ? 8 : 11)}>
            {palavras.map((w, n) => (
              <span key={n} className="mr-[0.22em] inline-block [clip-path:inset(-0.1em_-0.3em_-0.2em)]">
                <m.span initial={{ y: '1.2em', rotate: 5 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 170, damping: 24, mass: 0.8, delay: em(n * passo) }} className="inline-block origin-bottom-left">{w}</m.span>
              </span>
            ))}
          </p>
        </m.div>
      )}
    </AnimatePresence>
  );
}

/** Conta de `de` até `ate` e para em cima da batida. */
export function Conta({ de = 0, ate, batidas = 3, atraso = 0, reta }: { de?: number; ate: number; batidas?: number; atraso?: number; reta?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const pronta = useBatida() === PRONTA;
  useEffect(() => {
    const el = ref.current!, mostra = (v: number) => { el.textContent = Math.round(v).toLocaleString('pt-BR'); };
    if (pronta) { mostra(ate); return; }
    const ctl = animate(de, ate, { duration: em(batidas), delay: atraso, ease: reta ? 'linear' : [0.2, 0.6, 0.2, 1], onUpdate: mostra });
    return () => ctl.stop();
  }, [de, ate, batidas, atraso, reta, pronta]);
  return <span ref={ref} className="tabular">{de}</span>;
}

const corpo = (n: number): [number, number] => (n > 45 ? [7, 4.4] : n > 24 ? [9, 6.5] : n > 12 ? [14, 11] : [18, 14]);

/** O segundo e o terceiro atos: a chamada volta pequena, o título bate e a frase fecha. `num` conta o número do título. */
export function Fala({ t, num, contagem = 3, reta, className, inicio = FATO, frase = FRASE, children, depois }: { t: Texto; num?: boolean; contagem?: number; reta?: boolean; className?: string; inicio?: number; frase?: number; children?: ReactNode; depois?: ReactNode }) {
  const b = useBatida();
  if (b < inicio) return null;
  const [n, ...resto] = t.titulo.split(' '), [vw, rem] = corpo(t.titulo.length);
  return (
    <div className={cx('relative max-w-[74rem]', className)}>
      <m.p {...surge} className="max-w-[44rem] text-xl leading-7 font-semibold text-balance md:text-3xl md:leading-10">{t.antes}</m.p>
      {children ?? (num ? (
        <p aria-hidden className="num mt-3" style={tamanho(t.titulo, 17, 14, 0.86)}>
          <m.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={golpe} className="mr-[0.25em] inline-block origin-bottom-left"><Conta ate={Number(n)} batidas={contagem} reta={reta} /></m.span>
          <Letras s={resto.join(' ')} className="!inline-block" atraso={em(0.5)} />
        </p>
      ) : <Letras s={t.titulo} className="mt-3 leading-[0.96] font-semibold tracking-[-0.045em] text-balance" style={tamanho(t.titulo, vw, rem)} />)}
      {/* O lugar da frase já fica guardado, para o título não pular quando ela chega */}
      <m.p initial={false} animate={b >= frase ? { y: 0, opacity: 1 } : { y: 24, opacity: 0 }} transition={golpe} className="mt-5 max-w-[38rem] text-lg leading-7 font-medium text-pretty md:mt-7 md:text-2xl md:leading-9">{t.depois}</m.p>
      {depois}
    </div>
  );
}

export const Palco = ({ children, em: onde = 'justify-end' }: { children: ReactNode; em?: string }) => (
  <div className={cx('relative flex h-full flex-col px-6 pt-28 pb-[max(3rem,env(safe-area-inset-bottom))] md:px-16 md:pt-32 md:pb-16', onde)}>{children}</div>
);
/** O semestre de uma matéria, sempre junto do nome dela. */
export const Selo = ({ children, className }: { children: ReactNode; className?: string }) => <span className={cx('inline-block rounded-full border-2 border-current px-2.5 py-0.5 text-xs leading-4 font-semibold whitespace-nowrap md:text-sm md:leading-5', className)}>{children}</span>;
