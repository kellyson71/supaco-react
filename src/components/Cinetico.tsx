// Texto em movimento, usado na retrospectiva e na entrega das medalhas.
import type { CSSProperties } from 'react';
import { m } from 'motion/react';
import { cx } from './ui';

export const golpe = { type: 'spring', stiffness: 520, damping: 26, mass: 0.7 } as const;

/** Tamanho que cabe na largura mesmo com a palavra mais comprida (`k` é a largura média de uma letra, em em). */
export function tamanho(s: string, vw: number, rem: number, k = 0.6): CSSProperties {
  const maior = Math.max(...s.split(' ').map((w) => w.length));
  return { fontSize: `min(${vw}vw, ${rem}rem, ${(88 / (maior * k)).toFixed(2)}vw, ${(72 / (maior * k)).toFixed(2)}rem)` };
}

/** Cada letra sobe de trás da linha, em sequência. Quem lê com leitor de tela recebe o texto inteiro no fim do diálogo. */
export function Letras({ s, className, style, atraso = 0, passo = 0.024 }: { s: string; className?: string; style?: CSSProperties; atraso?: number; passo?: number }) {
  let n = 0;
  return (
    <span aria-hidden className={cx('block', className)} style={style}>
      {s.split(' ').map((w, k) => (
        <span key={k}>{k > 0 && ' '}<span className="inline-block whitespace-nowrap [clip-path:inset(-0.12em_-0.3em_-0.24em)]">{[...w].map((l, j) => (
          <m.span key={j} initial={{ y: '1.25em', rotate: 9 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 24, mass: 0.7, delay: atraso + n++ * passo }} className="inline-block origin-bottom-left">{l}</m.span>
        ))}</span></span>
      ))}
    </span>
  );
}
