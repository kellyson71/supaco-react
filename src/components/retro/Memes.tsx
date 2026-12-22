// Os memes das cenas. Cada um tem um lugar na composição (em cima da linha, dentro da barra, colado na folha) e entra na sua
// batida. Só aparecem no modo zueira com memes ligados, e respeitam o que a pessoa marcou como sem graça.
import { useEffect } from 'react';
import { m } from 'motion/react';
import { aGosto } from '../../lib/memes';
import { useAlbum, viu } from '../../lib/figurinhas';
import { memesOn, useVibe } from '../../lib/vibe';
import { Figurinha } from '../Figurinha';
import { cx } from '../ui';
import { golpe, PRONTA, useBatida } from './tempo';

export const useMemes = () => memesOn(useVibe());

/** Um GIF, em vídeo mudo. Com as animações desligadas, fica parado no primeiro quadro. */
export function Clipe({ nome, className, vezes }: { nome: 'homer' | 'forrest' | 'gatsby' | 'nazare' | 'django' | 'cj' | 'stonks'; className?: string; /** Toca uma vez só e para no fim. */ vezes?: 'uma' }) {
  const parado = useBatida() === PRONTA;
  return <video src={`/retro/${nome}.mp4`} muted playsInline autoPlay={!parado} loop={vezes !== 'uma'} preload="auto" disablePictureInPicture aria-hidden tabIndex={-1} className={cx('pointer-events-none object-cover', className)} />;
}

const JEITOS = {
  /** Colada com a mão: desce de perto da tela e gruda torta. */
  cola: { initial: { scale: 2.2, rotate: 16, opacity: 0 }, animate: { scale: 1, rotate: -5, opacity: 1 }, transition: { type: 'spring', stiffness: 260, damping: 18 } },
  /** Cai de cima e assenta no que estiver embaixo. */
  pousa: { initial: { y: '-90vh', rotate: -20 }, animate: { y: 0, rotate: 3 }, transition: { type: 'spring', stiffness: 170, damping: 15 } },
} as const;
/** Uma figurinha do pacote, que também entra no álbum da pessoa. */
export function Adesivo({ id, quando, jeito = 'cola', className }: { id: string; quando: number; jeito?: keyof typeof JEITOS; className?: string }) {
  const liga = useMemes(), { palavrao } = useVibe(), { amei, nao } = useAlbum(), b = useBatida();
  const mostra = liga && b >= quando && aGosto([id], { amei, nao: [], palavrao })[0] === id && !nao.includes(id);
  useEffect(() => { if (mostra) viu(id); }, [mostra, id]);
  return mostra && <m.div {...JEITOS[jeito]} className={cx('pointer-events-none absolute z-10', className)}><Figurinha id={id} className="w-full" /></m.div>;
}

/** Um vídeo com cara de figurinha: borda branca, sombra, e a mesma entrada. */
export function ClipeColado({ nome, quando, jeito = 'cola', className }: { nome: 'nazare' | 'django' | 'stonks'; quando: number; jeito?: keyof typeof JEITOS; className?: string }) {
  const liga = useMemes(), b = useBatida();
  return liga && b >= quando && <m.div {...JEITOS[jeito]} transition={{ ...JEITOS[jeito].transition, ...(b === PRONTA ? golpe : {}) }} className={cx('pointer-events-none z-10 overflow-hidden rounded-xl border-[5px] border-white bg-black shadow-[0_10px_30px_rgb(0_0_0/.35)]', className)}><Clipe nome={nome} className="block w-full" /></m.div>;
}
