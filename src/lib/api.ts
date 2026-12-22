// Cliente HTTP do SUAP: login, sessão que se renova sozinha e paginação.
import { vault } from './vault';

export const SUAP = 'https://suap.ifrn.edu.br';

const K = {
  access: 'supaco:access',
  refresh: 'supaco:refresh',
  user: 'supaco:user',
  keep: 'supaco:keep',
  last: 'supaco:lastuser',
  fonte: 'supaco:fonte',
  /** Entrou pelo site do SUAP: quando o token de acesso vence, em milissegundos. */
  vence: 'supaco:vence',
};

export class AuthError extends Error {}
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

type Listener = () => void;
const listeners = new Set<Listener>();
export const onSessionChange = (fn: Listener) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const emit = () => listeners.forEach((fn) => fn());

// Entrar ou sair em outra aba (ou na janela do app instalado) vale para esta também
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === K.user || e.key === K.fonte || e.key === K.keep || e.key === null) emit(); });
}

const forget = (...keys: string[]) => {
  keys.forEach((k) => localStorage.removeItem(k));
  void vault.clear();
  emit();
};

export const session = {
  get user() { return localStorage.getItem(K.user); },
  get isLoggedIn() { return !!localStorage.getItem(K.user) && !!(localStorage.getItem(K.refresh) || this.fonte); },
  /** De onde vêm os dados quando não é do SUAP: a instituição que usa o SIGAA (ver lib/instituicao.ts). */
  get fonte() { return typeof localStorage === 'undefined' ? null : localStorage.getItem(K.fonte); },
  /** A senha está guardada neste aparelho para o app entrar de novo sozinho quando o SUAP encerrar a sessão. */
  get keepsLogin() { return localStorage.getItem(K.keep) === '1'; },
  /** Última matrícula usada, para o login já vir preenchido se a sessão cair. */
  get lastUser() { return localStorage.getItem(K.last) ?? ''; },
  /** Sai da conta e esquece tudo, inclusive a senha guardada. */
  clear() { forget(...Object.values(K)); },
  /** Desliga o "manter conectado" sem sair da conta. */
  forgetPassword() { forget(K.keep); },
};

/** Entra com os dados que a extensão leu do SIGAA. Não há senha nem token: a sessão é a do próprio navegador. */
export function entrarPeloSigaa(user: string, fonte: string) {
  forget(...Object.values(K));
  localStorage.setItem(K.user, user);
  localStorage.setItem(K.fonte, fonte);
  emit();
}

type Tokens = { access: string; refresh?: string; username?: string };

function saveTokens(data: Tokens) {
  localStorage.removeItem(K.vence);
  localStorage.setItem(K.access, data.access);
  if (data.refresh) localStorage.setItem(K.refresh, data.refresh);
  return data.access;
}

const requestPair = (username: string, password: string) => fetch(`${SUAP}/api/token/pair`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username, password }),
});

const rejected = (res: Response) => res.status === 401 || res.status === 400;

/** `keep` guarda a senha (cifrada, só neste aparelho) para a sessão nunca cair sozinha. */
export async function login(username: string, password: string, keep = true) {
  const typed = username.trim();
  const res = await requestPair(typed, password).catch(() => { throw new Error('Sem conexão com o SUAP. Verifique sua internet.'); });

  if (rejected(res)) throw new AuthError('Matrícula ou senha incorretas.');
  if (!res.ok) throw new Error(`O SUAP respondeu com erro (${res.status}). Tente de novo em instantes.`);

  const data: Tokens = await res.json();
  const user = data.username || typed;
  saveTokens(data);
  localStorage.removeItem(K.fonte);
  localStorage.setItem(K.user, user);
  localStorage.setItem(K.last, user);
  // Sem contexto seguro (http na rede local) o navegador não cifra nada: entra normalmente, sem guardar a senha
  const kept = keep && await vault.save(user, JSON.stringify({ username: typed, password })).then(() => true, () => false);
  if (kept) localStorage.setItem(K.keep, '1');
  else { localStorage.removeItem(K.keep); void vault.clear(); }
  emit();
}

// ---------- Entrar pelo site do SUAP (OAuth) ----------
// A pessoa digita a senha no próprio SUAP, que devolve um código para esta página. O aplicativo é público: não existe segredo,
// quem garante que o código só serve aqui é o verificador (PKCE), que nunca sai deste navegador.

const CLIENTE = 'mtwXt4wCesctJiKA6BbRQ7DMROTJeNosSpQUc7dm';
/** Endereços de retorno cadastrados no SUAP. Em qualquer outro, só dá para entrar com matrícula e senha. */
const RETORNOS = ['https://supaco.vercel.app/', 'http://localhost:5173/'];
const PEDIDO = 'supaco:pedido-suap';
export const temEntradaPeloSuap = () => RETORNOS.includes(`${window.location.origin}/`);

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sorteio = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

/** Leva a pessoa ao site do SUAP. Na volta, `concluirEntrada` termina o login e abre a página em que ela estava. */
export async function entrarPeloSuap() {
  const v = sorteio(), s = sorteio(), desafio = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  // localStorage, e não sessionStorage: no app instalado a volta pode cair em outra janela
  localStorage.setItem(PEDIDO, JSON.stringify({ v, s, em: Date.now(), volta: window.location.pathname + window.location.hash }));
  window.location.assign(`${SUAP}/o/authorize/?${new URLSearchParams({
    response_type: 'code', client_id: CLIENTE, redirect_uri: `${window.location.origin}/`, state: s,
    // Só nome e matrícula: sem dizer nada, o SUAP pediria também os e-mails
    scope: 'identificacao', code_challenge: b64url(desafio), code_challenge_method: 'S256',
  })}`);
}

const trocar = (corpo: Record<string, string>) => fetch(`${SUAP}/o/token/`, {
  method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams({ client_id: CLIENTE, ...corpo }),
});
type OAuth = { access_token: string; refresh_token?: string; expires_in?: number };
const guardarOAuth = (d: OAuth) => {
  saveTokens({ access: d.access_token, refresh: d.refresh_token });
  localStorage.setItem(K.vence, String(Date.now() + (d.expires_in ?? 3600) * 1000));
  return d.access_token;
};

type Volta = { code: string | null; state: string; error: string | null };
/** Se a página abriu na volta do SUAP, tira o código do endereço (e do histórico) e o devolve. */
export function voltaDoSuap(): Volta | null {
  const q = new URLSearchParams(window.location.search), state = q.get('state');
  if (!state || !(q.has('code') || q.has('error')) || !localStorage.getItem(PEDIDO)) return null;
  history.replaceState(history.state, '', window.location.pathname);
  return { code: q.get('code'), state, error: q.get('error') };
}

/** Termina o login. Devolve a página em que a pessoa estava quando clicou em entrar. */
export async function concluirEntrada({ code, state, error }: Volta): Promise<string> {
  const p: { v: string; s: string; em: number; volta: string } | null = JSON.parse(localStorage.getItem(PEDIDO) ?? 'null');
  localStorage.removeItem(PEDIDO);
  if (error === 'access_denied') throw new AuthError('Você não autorizou o Supaco no SUAP.');
  if (!p || !code || p.s !== state || Date.now() - p.em > 15 * 60_000) throw new AuthError('O pedido de entrada venceu. Tente de novo.');
  const semRede = () => { throw new Error('Sem conexão com o SUAP. Verifique sua internet.'); };
  const res = await trocar({ grant_type: 'authorization_code', code, redirect_uri: `${window.location.origin}/`, code_verifier: p.v }).catch(semRede);
  if (!res.ok) throw new AuthError('O SUAP não confirmou a entrada. Tente de novo.');
  const d: OAuth = await res.json();
  const ver = (p: string) => fetch(`${SUAP}${p}`, { headers: { Accept: 'application/json', Authorization: `Bearer ${d.access_token}` } }).catch(semRede);
  const [eu, periodos] = await Promise.all([ver('/api/rh/eu/'), ver('/api/ensino/meus-periodos-letivos/')]);
  // Sem os dados do ensino o app abriria vazio: melhor cair no formulário
  if (periodos.status === 401 || periodos.status === 403) throw new AuthError('O SUAP não liberou suas notas por aqui. Entre com a matrícula e a senha.');
  const user = eu.ok ? String((await eu.json()).identificacao ?? '') : '';
  if (!user) throw new Error('O SUAP não disse de quem é a conta. Tente de novo.');
  // Só agora esquece quem estava antes: se algo falhar no meio, nada se perde
  forget(...Object.values(K));
  guardarOAuth(d);
  localStorage.setItem(K.user, user);
  localStorage.setItem(K.last, user);
  emit();
  return p.volta;
}

const tokenExpired = (token: string | null) => {
  if (!token) return true;
  const vence = Number(localStorage.getItem(K.vence));
  if (vence) return Date.now() > vence - 30_000;
  try {
    const { exp } = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return Date.now() > exp * 1000 - 30_000;
  } catch { return true; }
};

/** A sessão acabou de vez: volta para o login. A matrícula e os dados em cache ficam, para a volta ser rápida. */
function expire(): never {
  forget(K.access, K.refresh, K.user, K.keep, K.vence);
  throw new AuthError('Sessão expirada. Entre novamente.');
}

/** O refresh token venceu: entra de novo com a senha guardada, sem a pessoa perceber. */
async function relogin(): Promise<string> {
  const user = localStorage.getItem(K.user);
  const saved = user && session.keepsLogin ? await vault.load(user) : null;
  if (!saved) return expire();
  const { username, password }: { username: string; password: string } = JSON.parse(saved);
  const res = await requestPair(username, password);
  // A senha foi trocada no SUAP: a guardada não serve mais
  if (rejected(res)) return expire();
  if (!res.ok) throw new ApiError(res.status, 'Não foi possível renovar a sessão.');
  return saveTokens(await res.json());
}

// Uma renovação por vez, nesta aba e entre abas: se o SUAP trocar o refresh token a cada uso,
// duas renovações simultâneas com o mesmo token derrubariam a sessão.
const locked = <T>(fn: () => Promise<T>): Promise<T> =>
  navigator.locks ? navigator.locks.request('supaco:auth', fn) : fn();

let refreshing: Promise<string> | null = null;

/** `stale` é o access token que o SUAP acabou de recusar (se houver), para não devolvê-lo de novo. */
function refreshAccess(stale?: string | null): Promise<string> {
  refreshing ??= locked(async () => {
    // Outra aba pode ter renovado enquanto esta esperava a vez
    const current = localStorage.getItem(K.access);
    if (current !== stale && !tokenExpired(current)) return current!;

    const refresh = localStorage.getItem(K.refresh);
    if (refresh && localStorage.getItem(K.vence)) {
      const res = await trocar({ grant_type: 'refresh_token', refresh_token: refresh });
      if (res.ok) return guardarOAuth(await res.json());
      if (!rejected(res)) throw new ApiError(res.status, 'Não foi possível renovar a sessão.');
    } else if (refresh) {
      const res = await fetch(`${SUAP}/api/token/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh }),
      });
      if (res.ok) return saveTokens(await res.json());
      if (!rejected(res)) throw new ApiError(res.status, 'Não foi possível renovar a sessão.');
    }
    return relogin();
  }).finally(() => { refreshing = null; });
  return refreshing;
}

async function accessToken() {
  // Conta do SIGAA não fala com o SUAP nem com o servidor do Supaco, que reconhece as pessoas pelo SUAP
  if (session.fonte) throw new ApiError(501, 'Só para contas do SUAP.');
  const current = localStorage.getItem(K.access);
  return tokenExpired(current) ? refreshAccess(current) : current!;
}

export async function get<T>(path: string, init?: RequestInit): Promise<T> {
  const url = path.startsWith('http') ? path : `${SUAP}${path}`;
  const call = async (token: string) => fetch(url, {
    ...init,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...init?.headers },
  });

  const token = await accessToken();
  let res = await call(token);
  // Token recusado antes da hora: renova (ou entra de novo) e repete. Se a renovação falhar de vez, ela mesma encerra a sessão;
  // um 401 com token recém-emitido é problema do endpoint, não motivo para deslogar.
  if (res.status === 401) res = await call(await refreshAccess(token));
  if (!res.ok) throw new ApiError(res.status, `SUAP respondeu ${res.status}`);
  if (res.status === 204) return undefined as T;
  return res.json();
}

/** Como o get, mas devolve o corpo cru (arquivos do painel pessoal). */
export async function getBlob(path: string): Promise<Blob> {
  const url = path.startsWith('http') ? path : `${SUAP}${path}`;
  const call = async (token: string) => fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  let res = await call(await accessToken());
  if (res.status === 401) res = await call(await refreshAccess());
  if (!res.ok) throw new ApiError(res.status, `respondeu ${res.status}`);
  return res.blob();
}

type Paged<T> = { results: T[]; next: string | null };

/** Segue `next` até o fim e junta todos os resultados. */
export async function getAll<T>(path: string): Promise<T[]> {
  const out: T[] = [];
  let next: string | null = path;
  for (let i = 0; next && i < 20; i++) {
    const page: Paged<T> | T[] = await get(next);
    if (Array.isArray(page)) return page;
    out.push(...(page.results ?? []));
    next = page.next?.replace(/^http:\/\//, 'https://') ?? null;
  }
  return out;
}
