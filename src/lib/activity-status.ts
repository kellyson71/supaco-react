import type { Task, Pessoal } from './pessoal';

export type DeliveryPhase = '' | 'rec' | 'due' | 'last' | 'overdue';
export function askOf(t: Task, now = Date.now()): DeliveryPhase {
  if (!t.due || (t.snooze && now < t.snooze)) return '';
  if (now >= t.due) return 'overdue';
  if (now >= (t.last || t.due - 30 * 60_000)) return 'last'; // SendBefore, em supaco-cli/internal/watch/delivery.go
  if (now >= (t.dueAsk || t.due - 2 * 3600_000)) return 'due';
  if (t.ready && t.rec && now >= t.rec) return 'rec';
  return '';
}
export function monitorHealth(d: Pessoal, now = Date.now()) {
  const m = d.monitor;
  if (!m.daemon || !m.heartbeat || now - m.heartbeat > 120_000) return { ok: false, label: 'PC sem sinal recente', detail: 'Os dados abaixo são o último retrato recebido. A entrega pelo PC depende de ele voltar.' };
  if (m.auth !== 'ok') return { ok: false, label: 'Reconecte o Google Classroom', detail: 'No PC, use Reconectar na ilha ou supaco google login. Os prazos conhecidos continuam sendo lembrados.' };
  if (m.error) return { ok: false, label: 'Sincronização com problema', detail: m.error };
  if (!m.lastSync || now - m.lastSync > Math.max(10 * 60_000, (m.nextCheck ?? 0) - m.lastSync + 5 * 60_000))
    return { ok: false, label: 'Classroom sem atualização recente', detail: 'O monitor está vivo, mas ainda não confirmou os dados no Google.' };
  return { ok: true, label: 'PC online · Classroom conectado', detail: 'Pedidos são buscados a cada 30 segundos. Entrega só é confirmada depois da consulta ao Classroom.' };
}
export function priorityTasks(tasks: Task[], now = Date.now()) {
  const rank = (t: Task) => t.due && t.due <= now ? 0 : askOf(t, now) ? 1 : t.due && t.due - now <= 24 * 3600_000 ? 2 : 3;
  return [...tasks].sort((a, b) => rank(a) - rank(b) || (a.due || Infinity) - (b.due || Infinity) || a.title.localeCompare(b.title));
}
