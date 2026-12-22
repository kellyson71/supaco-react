// Formato das preferências guardadas por matrícula. Usado pelo app (lib/sync.ts) e pelo servidor (api/notificacoes.ts).
import { TIPOS } from './novidades.js';

/** Cada seção é gravada e baixada inteira; duas seções mudadas em aparelhos diferentes não se atropelam. */
export const SECOES = ['aparencia', 'humor', 'figurinhas', 'avisos', 'horario', 'uso', 'conquistas'] as const;
export type Secao = (typeof SECOES)[number];
export type Preferencias = Partial<Record<Secao, unknown>>;
/** Versão e conteúdo, como vão do servidor para o app. */
export type Pacote = { v: number; dados: Preferencias };

const MAX = 6_000;
const id = (v: unknown) => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v);
const ids = (v: unknown) => Array.isArray(v) && v.length <= 200 && v.every(id);
const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

const REGRAS: Record<Secao, (v: Record<string, unknown>) => boolean> = {
  aparencia: (v) => (v.mode === undefined || ['dark', 'light', 'system'].includes(v.mode as string))
    && (v.seed === undefined || id(v.seed) || (typeof v.seed === 'string' && /^#[0-9a-f]{6}$/i.test(v.seed)))
    && (v.prefs === undefined || objeto(v.prefs)),
  humor: (v) => ['serio', 'zueira'].includes(v.tone as string) && ['memes', 'palavrao', 'asked'].every((k) => typeof v[k] === 'boolean'),
  figurinhas: (v) => ['vistas', 'amei', 'nao'].every((k) => ids(v[k])),
  avisos: (v) => Array.isArray(v.push) && v.push.every((t) => (TIPOS as readonly unknown[]).includes(t)),
  conquistas: (v) => ids(v.vistas),
  uso: (v) => typeof v.contar === 'boolean',
  horario: (v) => Object.values(v).every((d) => objeto(d) && ['confirmed', 'ignored'].includes(d.status as string)),
};

/** Só passa seção conhecida, na forma certa e de tamanho razoável; qualquer coisa fora disso recusa tudo. */
export function validarPreferencias(raw: unknown): Preferencias | null {
  if (!objeto(raw)) return null;
  const chaves = Object.keys(raw);
  if (!chaves.length || !chaves.every((k) => (SECOES as readonly string[]).includes(k))) return null;
  if (!chaves.every((k) => objeto(raw[k]) && REGRAS[k as Secao](raw[k] as Record<string, unknown>))) return null;
  return JSON.stringify(raw).length <= MAX ? raw as Preferencias : null;
}
