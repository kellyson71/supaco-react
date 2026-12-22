// Quais medalhas a pessoa já recebeu. As conquistas são calculadas na hora (lib/conquistas.ts); aqui fica só o que já
// teve entrega, para a cerimônia tocar uma vez por medalha, em qualquer aparelho.
import { useSyncExternalStore } from 'react';
import { mudou, sincronizar } from './sync';

const KEY = 'supaco:medalhas';
const subs = new Set<() => void>();
/** `null` é quem nunca abriu as conquistas: ainda não dá para dizer o que é novo. */
let state: string[] | null = (() => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } })();

function aplicar(v: string[]) {
  state = v;
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* quota */ }
  subs.forEach((fn) => fn());
}
export function entregar(ids: string[]) {
  const v = [...new Set([...(state ?? []), ...ids])];
  if (state && v.length === state.length) return;
  aplicar(v);
  mudou('conquistas');
}
export const entregues = () => state;
export const useEntregues = () => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, entregues, () => null);

sincronizar('conquistas', {
  ler: () => (state?.length ? { vistas: state } : undefined),
  aplicar: (v: { vistas?: string[] }) => {
    if (!v.vistas?.length && !state) return;
    // Medalha entregue não volta a ser novidade: junta os dois lados
    const juntas = [...new Set([...(v.vistas ?? []), ...(state ?? [])])];
    aplicar(juntas);
    if (juntas.length > (v.vistas?.length ?? 0)) mudou('conquistas');
  },
});
