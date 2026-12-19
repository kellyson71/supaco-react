// Retrato do boletim e das mensagens guardado no aparelho, para o app saber o que mudou desde a última abertura.
// As regras do que conta como novidade estão em novidades.ts (as mesmas do servidor).
import { session } from './api';
import { retratoDe, type MensagemRetrato, type Retrato } from './novidades';
import type { Subject } from './suap';

const key = () => `supaco:news:${session.user}`;

export function loadSnapshot(): Retrato | null {
  try { return JSON.parse(localStorage.getItem(key()) || 'null'); } catch { return null; }
}

export function saveSnapshot(subjects: Subject[], msgs: MensagemRetrato[] | undefined): Retrato {
  const snap = retratoDe(subjects, msgs, loadSnapshot());
  try { localStorage.setItem(key(), JSON.stringify(snap)); } catch { /* quota */ }
  return snap;
}
