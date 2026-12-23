// O caminho de quem chega: de onde veio, por qual página entrou e até onde foi. São só somas por dia, sem dizer de quem.
// Usado pelo app (lib/chegada.ts), pelo servidor (api/uso.ts) e pelo painel (pages/Admin.tsx): só o que está nestas listas é aceito.

export const ORIGENS = {
  instagram: 'Instagram', whatsapp: 'WhatsApp', facebook: 'Facebook', busca: 'Google e outras buscas', app: 'App instalado', site: 'Outro site', direto: 'Sem origem',
} as const;
export type Origem = keyof typeof ORIGENS;

export const PORTAS = {
  inicio: 'Página inicial', retrospectiva: 'Link da retrospectiva', convite: 'Retrospectiva de um amigo', calculadora: 'Calculadora de notas', faltas: 'Calculadora de faltas', sigaa: 'Entrada pelo SIGAA', outra: 'Outra página',
} as const;
export type Porta = keyof typeof PORTAS;

export const PASSOS = {
  chegou: 'Abriram sem estar na conta', 'ja-dentro': 'Já estavam na conta', tocou: 'Tocaram em entrar', suap: 'Tocaram em Entrar com o SUAP', sigaa: 'Tocaram em Entrar com o SIGAA', senha: 'Abriram matrícula e senha',
  recusou: 'Não autorizaram no SUAP', falhou: 'Deu erro ao entrar', entrou: 'Entraram', assistiu: 'Entraram e assistiram à retrospectiva',
} as const;
export type Passo = keyof typeof PASSOS;

export type LinhaFunil = { ha: number; origem: Origem; porta: Porta; passo: Passo; vezes: number };

const de = <T extends object>(lista: T, v: unknown): v is keyof T => typeof v === 'string' && Object.hasOwn(lista, v);
export const ehOrigem = (v: unknown): v is Origem => de(ORIGENS, v);
export const ehPorta = (v: unknown): v is Porta => de(PORTAS, v);
export const ehPasso = (v: unknown): v is Passo => de(PASSOS, v);

/** O navegador de dentro do Instagram quase nunca manda o site de origem, mas diz quem é no nome dele. */
export function origemDe({ ua, referrer, busca, instalado, site }: { ua: string; referrer: string; busca: string; instalado: boolean; site: string }): Origem {
  if (instalado) return 'app';
  const marca = (new URLSearchParams(busca).get('utm_source') ?? '').toLowerCase();
  let host = '';
  try { host = new URL(referrer).hostname; } catch { /* sem origem */ }
  if (host === site || host === 'suap.ifrn.edu.br') host = '';
  const tem = (re: RegExp) => re.test(marca) || re.test(host);
  if (tem(/(^|\.)(instagram|ig)(\.|$)/) || /\bInstagram\b/.test(ua)) return 'instagram';
  if (tem(/whatsapp|(^|\.)wa\.me$/)) return 'whatsapp';
  if (tem(/facebook/) || /\bFBAN|\bFBAV/.test(ua)) return 'facebook';
  if (tem(/(^|\.)(google|bing|duckduckgo|yahoo|ecosia)\.|googlequicksearchbox/)) return 'busca';
  return host || marca ? 'site' : 'direto';
}

export function portaDe(path: string): Porta {
  if (path === '/') return 'inicio';
  if (path.startsWith('/r/')) return 'convite';
  const nome = path.slice(1).replace(/\/$/, '');
  return nome !== 'inicio' && nome !== 'outra' && nome !== 'convite' && ehPorta(nome) ? nome : 'outra';
}

/** Soma as linhas para o painel, nos últimos `dias`. Cada aparelho conta uma vez por dia em cada passo. */
export function resumirFunil(linhas: LinhaFunil[], dias: number) {
  const doPrazo = linhas.filter((l) => l.ha < dias);
  const soma = (f: (l: LinhaFunil) => boolean) => doPrazo.reduce((n, l) => n + (f(l) ? l.vezes : 0), 0);
  const passo = (p: Passo) => soma((l) => l.passo === p);
  const recorte = <K extends string>(nomes: Record<K, string>, campo: 'origem' | 'porta') => (Object.keys(nomes) as K[])
    .map((id) => ({ id, nome: nomes[id], n: soma((l) => l[campo] === id && l.passo === 'chegou'), ativos: soma((l) => l[campo] === id && l.passo === 'entrou') }))
    .filter((x) => x.n || x.ativos).sort((a, b) => b.n - a.n);
  return {
    chegou: passo('chegou'), dentro: passo('ja-dentro'), entrou: passo('entrou'), assistiu: passo('assistiu'), recusou: passo('recusou'), falhou: passo('falhou'),
    tocou: passo('tocou'), jeitos: { suap: passo('suap'), sigaa: passo('sigaa'), senha: passo('senha') },
    origens: recorte(ORIGENS, 'origem'), portas: recorte(PORTAS, 'porta'),
  };
}
