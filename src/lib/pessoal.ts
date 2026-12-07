// Painel pessoal: o retrato que o supaco-cli envia para /api/pessoal (só o dono consegue ler),
// os arquivos das atividades e os pedidos de entrega que o monitor do PC executa.
import { onSessionChange, ApiError, get, getBlob } from './api';
import { mutate, useResource } from './store';
export { askOf } from './activity-status';

export type Run = { status: 'running' | 'done' | 'failed'; tool: string; phase?: string; step?: string; started: number; finished?: number; error?: string; session?: boolean };
export type Task = {
  id: string; title: string; description?: string; materials?: { title: string; url: string; kind?: string }[]; course: string; kind: string; kindLabel: string; auto: boolean;
  due: number; late: boolean; link: string; points?: number; seen: number; fresh?: boolean; run?: Run;
  ready?: boolean; rec?: number; dueAsk?: number; last?: number; snooze?: number;
};
export type Solved = { id: string; title: string; course: string; link?: string; open: boolean; run: Run | null };
export type Grade = { id: string; title: string; course: string; grade: number; max?: number; at: number; link: string };
export type Event = { seq: number; kind: string; taskId?: string; title: string; subtitle?: string; at: number };
export type Delivered = { id: string; title: string; course: string; link: string; state: 'turned_in' | 'returned'; grade?: number; max?: number; at: number; due?: number; late?: boolean; run?: Run };
export type FileItem = { path: string; size: number; type: string; big?: boolean; mod: number; up?: boolean };
export type Command = { id: string; task: string; action: 'send' | 'review'; status: 'queued' | 'running' | 'done' | 'failed'; at: number; updated?: number; detail?: string };
export type Pessoal = {
  v: number; matricula: string; generated: number;
  pending: Task[]; ignored: Task[]; solved: Solved[]; grades: Grade[]; events: Event[];
  delivered?: Delivered[]; files?: Record<string, FileItem[]>; commands?: Command[];
  stats: { total: number; completed: number; failed: number; successRate: number; avgMinutes: number; streak: number };
  monitor: { daemon: boolean; auth: string; lastSync: number; heartbeat?: number; nextCheck?: number; error?: string };
  empty?: undefined;
};

const API = () => `${window.location.origin}/api/pessoal`;

/** null = o painel não existe para esta conta (não é o dono, ou não está configurado). */
export async function fetchPessoal(): Promise<Pessoal | { empty: true } | null> {
  try {
    return await get<Pessoal | { empty: true }>(API());
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return null;
    throw e;
  }
}

export const usePessoal = (enabled = true) => useResource(enabled ? 'pessoal' : null, fetchPessoal, 2);
async function fetchAccess(): Promise<boolean> {
  try { await get(`${API()}?op=access`); return true; }
  catch (e) { if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return false; throw e; }
}
export const usePessoalAccess = () => useResource('pessoal:access', fetchAccess, 12 * 60);
/** Só para saber se mostra o atalho: quem não é o dono não precisa perguntar de novo tão cedo. */
export const usePessoalProbe = () => useResource('pessoal:probe', fetchPessoal, 12 * 60);

export const isData = (d: unknown): d is Pessoal => !!d && typeof d === 'object' && 'pending' in d;

/** Pede ao PC para entregar (send) ou abrir para revisar (review). */
export async function requestDelivery(task: string, action: 'send' | 'review'): Promise<Command> {
  const cmd = await get<Command>(`${API()}?op=cmd`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task, action }),
  });
  // aparece na hora na tela, antes do próximo retrato
  mutate<Pessoal | { empty: true } | null>('pessoal', (d) => (isData(d) ? { ...d, commands: [cmd, ...(d.commands ?? []).filter((c) => c.id !== cmd.id)] } : d ?? null));
  return cmd;
}

const fileCache = new Map<string, Promise<Blob>>();
onSessionChange(() => fileCache.clear());
/** Baixa um arquivo da atividade (com o token do SUAP) e guarda na memória da aba. */
export function fetchFile(task: string, f: FileItem): Promise<Blob> {
  const key = `${task}/${f.path}@${f.mod}`;
  if (!fileCache.has(key)) {
    const p = getBlob(`${API()}?op=file&task=${encodeURIComponent(task)}&path=${encodeURIComponent(f.path)}&v=${f.mod}`);
    p.catch(() => fileCache.delete(key));
    fileCache.set(key, p);
  }
  return fileCache.get(key)!;
}

export const activeCommand = (d: Pessoal, task: string) =>
  (d.commands ?? []).find((c) => c.task === task && (c.status === 'queued' || c.status === 'running' || Date.now() - (c.updated ?? c.at) < 10 * 60_000));
