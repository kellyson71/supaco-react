import { useId } from 'react';
import { CAP, COOKIE } from '../Logo';
import { cx } from '../ui';

/** O pé das imagens compartilhadas: diz que é uma retrospectiva, e de onde ela veio. Tudo em `em`, na cor do cartão. */
export function Assinatura({ ano, de, className }: { ano?: number | string; de?: string; className?: string }) {
  const id = useId().replace(/\W/g, '');
  return (
    <div className={cx('flex items-center gap-[1em] text-left', className)}>
      <svg viewBox="0 0 100 100" aria-hidden className="size-[5em] shrink-0">
        {/* O capelo é vazado, para a marca servir em qualquer cor de fundo */}
        <mask id={id}><rect width="100" height="100" fill="#fff" /><svg x="18" y="18" width="64" height="64" viewBox="0 -960 960 960"><path d={CAP} fill="#000" /></svg></mask>
        <path d={COOKIE} fill="currentColor" mask={`url(#${id})`} />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-[0.6em] leading-none whitespace-nowrap"><span className="text-[2.9em] font-bold tracking-[-0.055em]">retrospectiva</span>{ano && <span className="num text-[2.4em]">{ano}</span>}</p>
        <p className="mt-[0.35em] flex justify-between gap-[1em] text-[1.6em] leading-[1.1] font-semibold whitespace-nowrap"><span>supaco.vercel.app</span>{de && <span className="truncate">{de}</span>}</p>
      </div>
    </div>
  );
}
