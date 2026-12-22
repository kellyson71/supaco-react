// Humor do app: sério (padrão) ou zueira, com ou sem memes e palavrão.
import { useSyncExternalStore } from 'react';
import { mudou, sincronizar } from './sync';

export type Vibe = {
  tone: 'serio' | 'zueira';
  memes: boolean;
  /** Deixa passar os memes que têm palavrão escrito. */
  palavrao: boolean;
  /** Já respondeu ao convite da tela Hoje (não pergunta de novo). */
  asked: boolean;
};

const KEY = 'supaco:vibe';
const DEFAULT: Vibe = { tone: 'serio', memes: false, palavrao: true, asked: false };
const subs = new Set<() => void>();

function read(): Vibe {
  try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return DEFAULT; }
}
let state = read();

function aplicar(next: Vibe) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage bloqueado */ }
  subs.forEach((fn) => fn());
}

export function setVibe(patch: Partial<Vibe>) {
  aplicar({ ...state, ...patch });
  mudou('humor');
}

sincronizar('humor', { ler: () => (state.asked || state.tone !== 'serio' ? state : undefined), aplicar: (v: Partial<Vibe>) => aplicar({ ...DEFAULT, ...v }) });

export const useVibe = () => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => state, () => DEFAULT);
/** Memes só aparecem no modo zueira. */
export const memesOn = (v: Vibe) => v.tone === 'zueira' && v.memes;

/** Escolhe entre o texto normal e o do modo zueira: `const v = useVoz(); v('Próximos prazos', 'bombas a caminho')`. */
export function useVoz() {
  const zueira = useVibe().tone === 'zueira';
  return (serio: string, piada: string) => (zueira ? piada : serio);
}
