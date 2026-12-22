// Preferências que acompanham a conta. O aparelho manda: tudo abre e muda na hora pelo localStorage, e o servidor
// é só a cópia que leva as escolhas para os outros aparelhos.
//  - baixar: vem de carona na lista de notificações, que o app já busca, e só quando a versão do servidor é mais nova
//  - subir: junta as mudanças por 2 s e manda só as seções tocadas; sem rede, elas esperam a próxima vez
import { get, onSessionChange, session } from './api';
import type { Pacote, Preferencias, Secao } from './preferencias';

type Fonte = {
  /** O que guardar, ou undefined se está tudo no padrão. */
  ler: () => unknown;
  aplicar: (v: never) => void;
};
type Estado = { user: string; v: number; sujas: Secao[] };

const KEY = 'supaco:sync';
const ESPERA = 2_000;
const fontes = new Map<Secao, Fonte>();
let timer: ReturnType<typeof setTimeout> | undefined;
let enviando = false;

function estado(): Estado | null {
  const user = session.user;
  if (!user) return null;
  try {
    const e: Estado | null = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (e?.user === user) return e;
  } catch { /* corrompido: começa de novo */ }
  return { user, v: 0, sujas: [] };
}
const salvar = (e: Estado) => { try { localStorage.setItem(KEY, JSON.stringify(e)); } catch { /* quota */ } };

/** Cada módulo de preferência diz como ler e aplicar a própria seção. */
export const sincronizar = (secao: Secao, fonte: Fonte) => { fontes.set(secao, fonte); };

/** A pessoa mudou alguma coisa desta seção neste aparelho. */
export function mudou(secao: Secao) {
  const e = estado();
  if (!e) return;
  if (!e.sujas.includes(secao)) salvar({ ...e, sujas: [...e.sujas, secao] });
  clearTimeout(timer);
  timer = setTimeout(() => void enviar(), ESPERA);
}

/** Versão que este aparelho já tem, para o servidor só responder se houver outra. */
export const versao = () => estado()?.v ?? 0;

function aplicar(dados: Preferencias, sujas: Secao[]) {
  for (const [secao, fonte] of fontes) {
    // O que mudou aqui e ainda não subiu vale mais do que veio de lá
    if (dados[secao] !== undefined && !sujas.includes(secao)) fonte.aplicar(dados[secao] as never);
  }
}

/** Chega junto com a lista de notificações; `null` quer dizer que não há nada mais novo. */
export function receber(p: Pacote | null | undefined) {
  const e = estado();
  if (!e || p === undefined) return;
  if (p && p.v > e.v) {
    aplicar(p.dados, e.sujas);
    salvar({ ...e, v: p.v });
  } else if (!p && e.v === 0 && !e.sujas.length && !localStorage.getItem(KEY)) {
    // Primeira vez da conta no servidor: sobe o que a pessoa já tinha escolhido neste aparelho
    const sujas = [...fontes].filter(([, f]) => f.ler() !== undefined).map(([s]) => s);
    salvar({ ...e, sujas });
  }
  if (estado()!.sujas.length) void enviar();
}

async function enviar(saindo = false) {
  const e = estado();
  if (!e?.sujas.length || enviando || !navigator.onLine) return;
  const mandadas = e.sujas;
  const dados = Object.fromEntries(mandadas.map((s) => [s, fontes.get(s)?.ler() ?? VAZIO[s]]));
  enviando = true;
  salvar({ ...e, sujas: [] });
  try {
    const r = await get<{ v: number; dados: Preferencias | null }>(`${window.location.origin}/api/notificacoes?op=prefs`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: e.v, dados }), keepalive: saindo,
    });
    const agora = estado();
    if (!agora || agora.user !== e.user) return;
    // Outro aparelho gravou no meio do caminho: a resposta já traz o que faltava aqui
    if (r.dados) aplicar(r.dados, [...agora.sujas, ...mandadas]);
    salvar({ ...agora, v: r.v });
    // Mudou mais alguma coisa enquanto esta gravação ia
    if (agora.sujas.length) { clearTimeout(timer); timer = setTimeout(() => void enviar(), ESPERA); }
  } catch (err) {
    const agora = estado();
    // Recusado pelo formato não adianta repetir; qualquer outra falha fica para a próxima
    if (agora?.user === e.user && (err as { status?: number }).status !== 400) salvar({ ...agora, sujas: [...new Set([...mandadas, ...agora.sujas])] });
  } finally { enviando = false; }
}

/** Voltar ao padrão também precisa subir, senão o outro aparelho continua com o antigo. */
const VAZIO: Record<Secao, unknown> = {
  aparencia: {}, humor: { tone: 'serio', memes: false, palavrao: true, asked: false }, figurinhas: { vistas: [], amei: [], nao: [] }, avisos: { push: ['nota', 'final', 'limite', 'situacao'] }, horario: {}, uso: { contar: true }, conquistas: { vistas: [] },
};

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void enviar());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { clearTimeout(timer); void enviar(true); } });
  onSessionChange(() => clearTimeout(timer));
}
