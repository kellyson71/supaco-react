// Conversa com a extensão do navegador, que é quem busca as páginas no SIGAA (pasta extensao/ do projeto).
export type Passo = { feito: number; total: number; nome: string };
export type Paginas = { portal: string; notas: string | null; historico: string | null; turmas: ({ nome: string } & Record<'capa' | 'notas' | 'frequencia' | 'avaliacoes' | 'participantes', string | null>)[] };
type Resposta = { versao?: string; paginas?: Paginas; erro?: 'login' | 'rede' | 'recusado' };

/** `login`: a sessão do SIGAA acabou; `extensao`: ela não está instalada neste navegador. */
export class SigaaError extends Error {
  motivo: 'login' | 'rede' | 'extensao' | 'formato';
  constructor(motivo: SigaaError['motivo'], texto: string) { super(texto); this.motivo = motivo; }
}

let n = 0;
const ouvir = (fn: (m: { tipo: string; id?: number; passo?: Passo } & Resposta) => void) => {
  const h = (e: MessageEvent) => { if (e.source === window && e.origin === location.origin && e.data?.de === 'supaco-extensao') fn(e.data); };
  window.addEventListener('message', h);
  return () => window.removeEventListener('message', h);
};

const pedir = (tipo: 'oi' | 'entrar' | 'ler', espera: number, passo?: (p: Passo) => void) => new Promise<Resposta>((ok, falha) => {
  const id = ++n;
  let relogio: ReturnType<typeof setTimeout>;
  const armar = () => { clearTimeout(relogio); relogio = setTimeout(() => { sair(); falha(new SigaaError('rede', 'O SIGAA demorou demais para responder.')); }, espera); };
  const sair = ouvir((m) => {
    if (m.tipo === 'passo' && m.passo && passo) { passo(m.passo); armar(); }
    if (m.id === id) { clearTimeout(relogio); sair(); ok(m); }
  });
  armar();
  window.postMessage({ de: 'supaco', tipo, id }, location.origin);
});

/** Versão da extensão instalada, ou null. */
export const extensao = () => pedir('oi', 700).then((r) => r.versao ?? null, () => null);
export const abrirLogin = () => pedir('entrar', 5_000);
/** Avisa quando a pessoa entrou no SIGAA (true) ou fechou a aba antes disso (false). */
export const aoEntrar = (fn: (entrou: boolean) => void) => ouvir((m) => { if (m.tipo === 'entrou' || m.tipo === 'desistiu') fn(m.tipo === 'entrou'); });

export async function buscarPaginas(passo?: (p: Passo) => void): Promise<Paginas> {
  if (!(await extensao())) throw new SigaaError('extensao', 'A extensão do Supaco não está instalada neste navegador.');
  // O SIGAA é lento: o limite conta a partir da última tela lida, não do começo
  const r = await pedir('ler', 100_000, passo);
  if (r.erro === 'login') throw new SigaaError('login', 'Sua sessão no SIGAA acabou. Entre de novo.');
  if (!r.paginas) throw new SigaaError('rede', 'Não deu para falar com o SIGAA agora.');
  return r.paginas;
}
