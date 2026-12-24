// Conta quais telas são abertas e, uma vez por dia, de que campus, curso e turno a pessoa é (painel em /admin).
// Nada de nota, falta ou nome; só a foto do SUAP, para o painel reconhecer a pessoa. As aberturas se juntam no aparelho e vão em lote: na primeira visita do dia e,
// depois, quando o app sai da tela, no máximo a cada 20 minutos.
import { useSyncExternalStore } from 'react';
import { get, onSessionChange, session } from './api';
import { daysBetween, isoDay, parseDay } from './dates';
import { origemDeHoje } from './chegada';
import { isStandalone } from './hooks';
import { peek } from './store';
import type { DadosAluno, Eu, Periodo, Subject } from './suap';
import { mudou, sincronizar } from './sync';
import { conhecido, telaDe, type Acao } from './telas';

type Estado = { user: string; visita: string; enviado: number; fila: Record<string, Record<string, number>> };

const KEY = 'supaco:uso', NAO = 'supaco:uso:nao';
const ESPERA = 20 * 60_000;
const API = () => `${window.location.origin}/api/uso`;
const subs = new Set<() => void>();
let enviando = false;
let timer: ReturnType<typeof setTimeout> | undefined;

// ---------- Ligado ou não ----------

const conta = () => { try { return localStorage.getItem(NAO) === null; } catch { return true; } };
const gravar = (v: boolean) => {
  try { if (v) localStorage.removeItem(NAO); else { localStorage.setItem(NAO, '1'); localStorage.removeItem(KEY); localStorage.removeItem('supaco:chegada'); } } catch { /* storage indisponível */ }
  subs.forEach((f) => f());
};
sincronizar('uso', { ler: () => (conta() ? undefined : { contar: false }), aplicar: (v: { contar: boolean }) => gravar(v.contar) });

export const contaUso = () => conta();
export const useContaUso = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, conta, () => true);
export function setContaUso(v: boolean) {
  gravar(v);
  mudou('uso');
  if (!v) void get(`${API()}?op=sair`, { method: 'POST' }).catch(() => { /* a preferência já impede novas contagens */ });
}

/** Manda uma sugestão ou um problema para o painel. Lança erro se o servidor não aceitar. */
export const mandarSugestao = (s: { tipo: string; texto: string; tela: string }) => get(`${API()}?op=sugestao`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ ...s, aparelho: matchMedia('(pointer: coarse)').matches ? 'celular' : 'computador' }),
});

/** Apaga do banco tudo que está ligado à matrícula. Lança erro se o servidor não confirmar. */
export const apagarDados = () => get(API(), { method: 'DELETE' });

// ---------- Fila ----------

function ler(): Estado | null {
  const user = session.user;
  if (!user || !conta()) return null;
  try {
    const e: Estado | null = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (e?.user === user) return e;
  } catch { /* corrompido: começa de novo */ }
  return { user, visita: '', enviado: 0, fila: {} };
}
const salvar = (e: Estado) => { try { localStorage.setItem(KEY, JSON.stringify(e)); } catch { /* quota */ } };

function somar(nome: string | null) {
  const e = ler();
  if (!e || !nome || !conhecido(nome)) return;
  const hoje = isoDay();
  const dia = (e.fila[hoje] ??= {});
  dia[nome] = (dia[nome] ?? 0) + 1;
  salvar(e);
  if (e.visita !== hoje) { clearTimeout(timer); timer = setTimeout(() => void enviar(), 6_000); }
}
export const contarTela = (path: string) => somar(telaDe(path));
export const contarAcao = (a: Acao) => somar(a);

/** O turno em que a pessoa tem mais aulas. */
export function turnoDe(subjects: Pick<Subject, 'slots'>[] | undefined): string {
  const n = { Matutino: 0, Vespertino: 0, Noturno: 0 };
  subjects?.forEach((s) => s.slots.forEach((x) => { n[x.start < '12:30' ? 'Matutino' : x.start < '18:30' ? 'Vespertino' : 'Noturno'] += x.lessons; }));
  const [melhor] = Object.entries(n).sort((a, b) => b[1] - a[1]);
  return melhor[1] ? melhor[0] : '';
}

async function enviar(saindo = false) {
  const e = ler();
  if (!e || enviando || !navigator.onLine) return;
  const eu = peek<Eu>('eu'), aluno = peek<DadosAluno>('aluno'), periodos = peek<Periodo[]>('periodos');
  // Sem saber o campus ainda, espera: as telas continuam na fila
  if (!eu) return;
  const hoje = parseDay(isoDay())!;
  const telas = Object.entries(e.fila).flatMap(([dia, nomes]) => Object.entries(nomes).map(([nome, vezes]) => ({ ha: daysBetween(parseDay(dia)!, hoje), nome, vezes })));
  enviando = true;
  salvar({ ...e, visita: isoDay(), enviado: Date.now(), fila: {} });
  try {
    await get(API(), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: saindo,
      body: JSON.stringify({
        perfil: {
          campus: eu.campus, curso: aluno?.curso.replace(/^\d+\s*-\s*/, '').replace(/\s*\(.*$/, '') ?? '', periodo: periodos?.length,
          turno: turnoDe(periodos?.[0] && peek<Subject[]>(`disciplinas:${periodos[0].label}`)),
          aparelho: matchMedia('(pointer: coarse)').matches ? 'celular' : 'computador', instalado: isStandalone(), origem: origemDeHoje(), foto: eu.foto ?? '',
        },
        telas,
      }),
    });
  } catch {
    // Volta para a fila, junto com o que entrou enquanto isso
    const agora = ler();
    if (agora?.user === e.user) {
      for (const [dia, nomes] of Object.entries(e.fila)) for (const [nome, n] of Object.entries(nomes)) { const d = (agora.fila[dia] ??= {}); d[nome] = (d[nome] ?? 0) + n; }
      salvar({ ...agora, visita: e.visita });
    }
  } finally { enviando = false; }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    const e = document.visibilityState === 'hidden' ? ler() : null;
    if (e && Object.keys(e.fila).length && Date.now() - e.enviado > ESPERA) { clearTimeout(timer); void enviar(true); }
  });
}
// Saiu da conta: a fila dela não fica no aparelho
if (typeof window !== 'undefined') onSessionChange(() => { if (!session.user) { clearTimeout(timer); try { localStorage.removeItem(KEY); } catch { /* storage indisponível */ } } });
