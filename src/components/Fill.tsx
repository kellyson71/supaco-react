import { useId } from 'react';
import { m } from 'motion/react';
import { cx, EMPHASIZED } from './ui';

/**
 * Preenche o cartão em volta até `value` (0 a 1), com a borda ondulada: o próprio cartão vira a barra de progresso.
 * `right` enche da esquerda para a direita (tempo de aula), `up` de baixo para cima (nota) e `down` de cima para baixo
 * (tempo na grade da semana). O pai precisa de `relative overflow-hidden`; a cor é a do texto (currentColor).
 */
export function Fill({ value, dir = 'right', className, still }: { value: number; dir?: 'right' | 'up' | 'down'; className?: string; still?: boolean }) {
  const id = useId().replace(/:/g, '');
  const pct = Math.max(0, Math.min(1, value)) * 100;
  if (pct <= 0) return null;
  const x = dir === 'right';
  const size = { [x ? 'width' : 'height']: `${pct}%` };
  return (
    <span aria-hidden className={cx('pointer-events-none absolute inset-0', dir === 'down' && '-scale-y-100', className ?? 'opacity-[.14]')}>
      <m.span className={cx('absolute left-0 bg-current', x ? 'inset-y-0' : 'inset-x-0 bottom-0')}
        initial={still ? false : { [x ? 'width' : 'height']: '0%' }} animate={size} transition={{ duration: 1.1, ease: EMPHASIZED, delay: 0.1 }}>
        {pct < 100 && (
          <span className={cx('absolute overflow-hidden', x ? 'inset-y-0 left-[calc(100%-2px)] w-4' : 'inset-x-0 bottom-[calc(100%-2px)] h-4')}>
            <svg className={cx('absolute top-0 left-0', x ? 'edge-y h-[calc(100%+48px)] w-4' : 'edge-x h-4 w-[calc(100%+48px)]')}>
              <defs>
                {x ? (
                  <pattern id={id} x="-8" width="40" height="48" patternUnits="userSpaceOnUse"><path d="M0 -1H16V0C24 8 24 16 16 24S8 40 16 48V49H0Z" fill="currentColor" /></pattern>
                ) : (
                  <pattern id={id} y="-8" width="48" height="40" patternUnits="userSpaceOnUse"><path d="M-1 40V16H0C8 8 16 8 24 16S40 24 48 16H49V40Z" fill="currentColor" /></pattern>
                )}
              </defs>
              <rect width="100%" height="100%" fill={`url(#${id})`} />
            </svg>
          </span>
        )}
      </m.span>
    </span>
  );
}
