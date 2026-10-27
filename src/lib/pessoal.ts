// Painel pessoal: o retrato que o supaco-cli envia para /api/pessoal (só o dono consegue ler).
import { ApiError, get } from './api';
import { useResource } from './store';

export type Run = { status: 'running' | 'done' | 'failed'; tool: string; phase?: string; step?: string; started: number; finished?: number; error?: string; session?: boolean };
export type Task = {
  id: string; title: string; course: string; kind: string; kindLabel: string; auto: boolean;
  due: number; late: boolean; link: string; points?: number; seen: number; fresh?: boolean; run?: Run;
  ready?: boolean; rec?: number; dueAsk?: number; last?: number; snooze?: number;
};
export type Solved = { id: string; title: string; course: string; link?: string; open: boolean; run: Run | null };
export type Grade = { id: string; title: string; course: string; grade: number; max?: number; at: number; link: string };
export type Event = { seq: number; kind: string; taskId?: string; title: string; subtitle?: string; at: number };
export type Pessoal = {
  v: number; matricula: string; generated: number;
  pending: Task[]; ignored: Task[]; solved: Solved[]; grades: Grade[]; events: Event[];
  stats: { total: number; completed: number; failed: number; successRate: number; avgMinutes: number; streak: number };
  monitor: { daemon: boolean; auth: string; lastSync: number; error?: string };
  empty?: undefined;
};

/** null = o painel não existe para esta conta (não é o dono, ou não está configurado). */
export async function fetchPessoal(): Promise<Pessoal | { empty: true } | null> {
  try {
    return await get<Pessoal | { empty: true }>(`${window.location.origin}/api/pessoal`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return null;
    throw e;
  }
}

export const usePessoal = () => useResource('pessoal', fetchPessoal, 2);
/** Só para saber se mostra o atalho: quem não é o dono não precisa perguntar de novo tão cedo. */
export const usePessoalProbe = () => useResource('pessoal:probe', fetchPessoal, 12 * 60);

/** Fase do pedido de entrega, igual à da Dynamic Island. */
export function askOf(t: Task, now = Date.now()): '' | 'rec' | 'due' | 'last' {
  if (!t.ready || !t.due || now >= t.due) return '';
  if (t.last && now >= t.last) return 'last';
  if (t.dueAsk && now >= t.dueAsk) return 'due';
  if (t.rec && now >= t.rec) return 'rec';
  return '';
}
