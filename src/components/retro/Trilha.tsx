import { useEffect, useRef, useState } from 'react';
import { BATIDA, type Relogio } from '../../lib/ritmo';
import { Icon } from '../ui';

// Gramatik — Funk It Down (SB1), https://gramatik.net/album/sb1/
// O arquivo começa no pulso e tem 64 compassos, incluindo os quatro de introdução.
const DURACAO = 64 * 4 * BATIDA;
const VOLUME = 0.32;

export function Trilha({ relogio, pausa, final }: { relogio: Relogio; pausa: boolean; final?: number }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [mudo, setMudo] = useState(false);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    const audio = ref.current;
    if (!audio || pausa || mudo || falhou) return;
    let ativo = true;
    // O relógio continua mesmo offline. Corrige só atrasos audíveis, sem reiniciar a cada story.
    const alinhar = () => {
      const agora = relogio.agora();
      const volume = final === undefined ? 1 : Math.min(1, Math.max(0, 1 - (agora - final) / (8 * BATIDA)));
      audio.volume = VOLUME * volume;
      if (!volume) { audio.pause(); return; }
      const pos = agora % DURACAO;
      const erro = Math.abs(audio.currentTime - pos);
      if (audio.readyState >= 1 && erro > 0.09 && erro < DURACAO - 0.09) audio.currentTime = pos;
    };
    alinhar();
    audio.addEventListener('playing', alinhar);
    audio.addEventListener('timeupdate', alinhar);
    void audio.play().catch(() => { if (ativo) setMudo(true); });
    return () => {
      ativo = false;
      audio.removeEventListener('playing', alinhar);
      audio.removeEventListener('timeupdate', alinhar);
      audio.pause();
    };
  }, [relogio, pausa, mudo, falhou, final]);

  return <>
    <audio ref={ref} src="/retro/funk-it-down.mp3" loop preload="none" onError={() => setFalhou(true)} />
    {!falhou && final === undefined && <button type="button" aria-label={mudo ? 'Ativar música' : 'Silenciar música'} title="Funk It Down — Gramatik"
      className="state pointer-events-auto flex size-11 items-center justify-center rounded-full" onClick={() => setMudo(!mudo)}>
      <Icon name={mudo ? 'volume_off' : 'volume_up'} size={26} />
    </button>}
  </>;
}
