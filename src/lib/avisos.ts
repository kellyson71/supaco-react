// Notificações: a lista guardada no servidor (api/notificacoes.ts), o envio das novidades que o app viu
// e o push deste navegador. Sem internet, as novidades esperam numa fila e vão na próxima vez.
import { useSyncExternalStore } from 'react';
import { get, session } from './api';
import { mutate, useResource } from './store';
import type { Aviso, Retrato, TipoAviso } from './novidades';
import type { Pacote } from './preferencias';
import { mudou, receber, sincronizar, versao } from './sync';
import { navigate } from './router';

export type Notificacao = { id: number; tipo: Aviso['tipo']; titulo: string; corpo: string; link: string | null; criada_em: string; lida: boolean };
export type Pagina = { itens: Notificacao[]; naoLidas: number; proximo: number | null };
export type ContaServidor = { ativa: boolean; erro: string | null; conferida_em: string | null };
export type Config = { vapid: string | null; conta: ContaServidor };

const API = () => `${window.location.origin}/api/notificacoes`;
const KEY = 'notificacoes';
const POR_PAGINA = 20;

const post = <T,>(op: string, body: unknown) => get<T>(`${API()}${op ? `?op=${op}` : ''}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

/** A primeira página traz junto as preferências da conta, quando outro aparelho mudou alguma. */
export async function fetchPagina(antes?: number): Promise<Pagina> {
  const { prefs, ...pagina } = await get<Pagina & { prefs?: Pacote | null }>(`${API()}?limite=${POR_PAGINA}${antes ? `&antes=${antes}` : `&prefs=${versao()}`}`);
  receber(prefs);
  return pagina;
}
export const useNotificacoes = () => useResource<Pagina>(KEY, () => fetchPagina(), 5);
export const useConfigAvisos = () => useResource<Config>('notificacoes:config', () => get<Config>(`${API()}?op=config`), 60);

/** Próxima página, juntada no fim da lista que já está na tela. */
export async function carregarMais(antes: number) {
  const next = await fetchPagina(antes);
  mutate<Pagina>(KEY, (p) => ({ itens: [...(p?.itens ?? []), ...next.itens], naoLidas: next.naoLidas, proximo: next.proximo }));
}

export async function marcarLidas(ids?: number[]) {
  mutate<Pagina | undefined>(KEY, (p) => p && {
    ...p,
    itens: p.itens.map((n) => (!ids || ids.includes(n.id) ? { ...n, lida: true } : n)),
    naoLidas: ids ? Math.max(0, p.naoLidas - p.itens.filter((n) => ids.includes(n.id) && !n.lida).length) : 0,
  });
  await post('lidas', ids ? { ids } : {}).catch(() => {});
}

// ---------- Novidades que o app encontrou ----------

const filaKey = () => `supaco:avisos:fila:${session.user}`;
const lerFila = (): Aviso[] => { try { return JSON.parse(localStorage.getItem(filaKey()) || '[]'); } catch { return []; } };

/** Manda as novidades para o servidor (que guarda e avisa os outros aparelhos). Sem rede, guarda para depois. */
export async function registrarNovidades(avisos: Aviso[]) {
  const todos = [...lerFila(), ...avisos].filter((a, i, l) => l.findIndex((b) => b.chave === a.chave) === i).slice(-40);
  if (!todos.length) return;
  try {
    // Este aparelho já está com o app aberto: o push vai só para os outros
    await post('', { avisos: todos, exceto: await endpointAtual() });
    localStorage.removeItem(filaKey());
    await fetchPagina().then((p) => mutate<Pagina>(KEY, () => p));
  } catch {
    try { localStorage.setItem(filaKey(), JSON.stringify(todos)); } catch { /* quota */ }
  }
}

// ---------- Quais novidades viram aviso no celular ----------

/** O padrão, igual ao do servidor (api/notificacoes.ts). */
const PUSH_PADRAO: TipoAviso[] = ['nota', 'final', 'limite', 'situacao'];
const TIPOS_KEY = 'supaco:push:tipos';
const tiposSubs = new Set<() => void>();
const lerTipos = (): TipoAviso[] => { try { return JSON.parse(localStorage.getItem(TIPOS_KEY) || 'null') ?? PUSH_PADRAO; } catch { return PUSH_PADRAO; } };
let tipos = lerTipos();
const aplicarTipos = (t: TipoAviso[]) => { tipos = t; try { localStorage.setItem(TIPOS_KEY, JSON.stringify(t)); } catch { /* quota */ } tiposSubs.forEach((fn) => fn()); };

export const useTiposPush = () => useSyncExternalStore((cb) => { tiposSubs.add(cb); return () => { tiposSubs.delete(cb); }; }, () => tipos);
export function alternarTipo(t: TipoAviso) {
  aplicarTipos(tipos.includes(t) ? tipos.filter((x) => x !== t) : [...tipos, t]);
  mudou('avisos');
}
sincronizar('avisos', { ler: () => (localStorage.getItem(TIPOS_KEY) ? { push: tipos } : undefined), aplicar: (v: { push: TipoAviso[] }) => aplicarTipos(v.push) });

// ---------- Push neste navegador ----------

export type EstadoPush = 'sem-suporte' | 'ios-instalar' | 'bloqueado' | 'desligado' | 'ligado';

const ios = () => /iPad|iPhone|iPod/.test(navigator.userAgent);
const instalado = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const suporta = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function inscricaoAtual() {
  if (!suporta()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}
const endpointAtual = () => inscricaoAtual().then((s) => s?.endpoint ?? null, () => null);

export async function estadoPush(): Promise<EstadoPush> {
  // No iPhone o push só existe com o Supaco instalado na tela de início
  if (ios() && !instalado()) return 'ios-instalar';
  if (!suporta()) return 'sem-suporte';
  if (Notification.permission === 'denied') return 'bloqueado';
  return (await inscricaoAtual()) && Notification.permission === 'granted' ? 'ligado' : 'desligado';
}

const chave = (base64: string) => {
  const raw = atob((base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** Pede a permissão (só depois do toque da pessoa) e inscreve este navegador. */
export async function ligarPush(vapid: string): Promise<EstadoPush> {
  if (await Notification.requestPermission() !== 'granted') return estadoPush();
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave(vapid) });
  await post('inscrever', sub.toJSON());
  return 'ligado';
}

export async function desligarPush(): Promise<EstadoPush> {
  const sub = await inscricaoAtual();
  if (sub) {
    await post('desinscrever', { endpoint: sub.endpoint }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  return estadoPush();
}

// ---------- Conferência pelo servidor (app fechado) ----------

export async function ligarConta(password: string, manter: boolean, retrato: Retrato | null) {
  const r = await post<{ conta: ContaServidor }>('conta', { password, manter, retrato });
  mutate<Config>('notificacoes:config', (c) => ({ vapid: c?.vapid ?? null, conta: r.conta }));
}

export async function desligarConta() {
  const r = await post<{ conta: ContaServidor }>('sair', {});
  mutate<Config>('notificacoes:config', (c) => ({ vapid: c?.vapid ?? null, conta: r.conta }));
}

// Com o app já aberto, tocar numa notificação só troca de tela (o service worker manda a rota)
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'navigate' && typeof e.data.url === 'string') navigate(new URL(e.data.url).pathname);
  });
}
