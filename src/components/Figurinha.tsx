import { MEMES, memeSrc } from '../lib/memes';
import { cx } from './ui';

/** Um meme recortado como figurinha: borda branca e sombra curta, em qualquer tema. O tamanho vem de fora. */
export function Figurinha({ id, className, alt }: { id: string; className?: string; alt?: string }) {
  return (
    <img src={memeSrc(id)} alt={alt ?? MEMES[id] ?? ''} decoding="async" draggable={false}
      className={cx('rounded-xl border-[5px] border-white bg-black object-contain shadow-[0_10px_30px_rgb(0_0_0/0.35)] select-none', className)} />
  );
}
