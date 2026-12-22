import { useId } from 'react';
import { CAP, COOKIE } from '../Logo';
import { cx } from '../ui';

/** A marca d'água das imagens compartilhadas: diz que é uma retrospectiva e de onde veio, sem disputar com a piada. Tudo em `em`, na cor do cartão. */
export function Assinatura({ ano, className }: { ano?: number | string; className?: string }) {
  const id = useId().replace(/\W/g, '');
  return (
    <div className={cx('flex items-center gap-[0.6em] self-start text-left opacity-65', className)}>
      <svg viewBox="0 0 100 100" aria-hidden className="size-[2.7em] shrink-0">
        {/* O capelo é vazado, para a marca servir em qualquer cor de fundo */}
        <mask id={id}><rect width="100" height="100" fill="#fff" /><svg x="18" y="18" width="64" height="64" viewBox="0 -960 960 960"><path d={CAP} fill="#000" /></svg></mask>
        <path d={COOKIE} fill="currentColor" mask={`url(#${id})`} />
      </svg>
      <div className="whitespace-nowrap">
        <p className="text-[1.5em] leading-none font-bold tracking-[-0.03em]">retrospectiva {ano}</p>
        <p className="mt-[0.2em] text-[1.2em] leading-none font-medium">supaco.vercel.app</p>
      </div>
    </div>
  );
}
