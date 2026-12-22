// Álbum de figurinhas: cada meme que aparece para a pessoa entra na coleção. Ela pode favoritar (aparece mais)
// ou marcar como sem graça (para de aparecer). Vai junto com a conta (lib/sync.ts).
import { useSyncExternalStore } from 'react';
import { mudou, sincronizar } from './sync';

export type Album = { vistas: string[]; amei: string[]; nao: string[] };

const KEY = 'supaco:figurinhas';
const VAZIO: Album = { vistas: [], amei: [], nao: [] };
const subs = new Set<() => void>();
const sem = (l: string[], id: string) => l.filter((x) => x !== id);

function read(): Album {
  try { return { ...VAZIO, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return VAZIO; }
}
let state = read();

function aplicar(next: Album) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota */ }
  subs.forEach((fn) => fn());
}
const mudar = (next: Album) => { aplicar(next); mudou('figurinhas'); };

/** Devolve true se a figurinha é nova no álbum. */
export function viu(id: string): boolean {
  if (state.vistas.includes(id)) return false;
  mudar({ ...state, vistas: [...state.vistas, id] });
  return true;
}
export const amar = (id: string) => mudar({ ...state, amei: state.amei.includes(id) ? sem(state.amei, id) : [...state.amei, id], nao: sem(state.nao, id) });
export const banir = (id: string) => mudar({ ...state, nao: state.nao.includes(id) ? sem(state.nao, id) : [...state.nao, id], amei: sem(state.amei, id) });

export const album = () => state;
export const useAlbum = () => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, album, () => VAZIO);

sincronizar('figurinhas', {
  ler: () => (state.vistas.length ? state : undefined),
  aplicar: (v: Partial<Album>) => {
    const novo = { ...VAZIO, ...v };
    // Figurinha não se perde: junta as dos dois lados, e o que só existia aqui sobe depois
    const vistas = [...new Set([...novo.vistas, ...state.vistas])];
    aplicar({ ...novo, vistas });
    if (vistas.length > novo.vistas.length) mudou('figurinhas');
  },
});
