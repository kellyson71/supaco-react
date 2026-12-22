// Conversa com quem busca as páginas no SIGAA: a extensão (pasta extensao/) ou o favorito "Levar ao Supaco" (scripts/favorito.js).
import { instituicaoDe, UNIVERSIDADES, type SigaaId } from '../instituicao';
import { FAVORITO } from './favorito.gen';
export type Passo = { feito: number; total: number; nome: string };
type Tela = 'capa' | 'notas' | 'frequencia' | 'avaliacoes' | 'tarefas' | 'participantes';
export type Paginas = {
  /** Versão de quem leu. A 1 (que não se identifica) não abria as turmas do semestre que acabou de fechar. */
  leitor?: number;
  portal: string; notas: string | null; historico: string | null; turmas: ({ nome: string } & Partial<Record<Tela, string | null>>)[];
  /** Turmas dos semestres anteriores do ano, só quando pedidas; null se não foram lidas. */
  anteriores?: ({ periodo: string; codigo: string; nome: string } & Partial<Record<'capa' | 'frequencia' | 'participantes', string | null>>)[] | null;
};
type Resposta = { versao?: string; paginas?: Paginas; erro?: 'login' | 'rede' | 'recusado' };

/** `login`: a sessão do SIGAA acabou; `extensao`: ela não está instalada neste navegador; `favorito`: só a pessoa pode pedir outra leitura. */
export class SigaaError extends Error {
  motivo: 'login' | 'rede' | 'extensao' | 'formato' | 'favorito';
  constructor(motivo: SigaaError['motivo'], texto: string) { super(texto); this.motivo = motivo; }
}

let n = 0;
const ouvir = (fn: (m: { tipo: string; id?: number; passo?: Passo } & Resposta) => void) => {
  const h = (e: MessageEvent) => { if (e.source === window && e.origin === location.origin && e.data?.de === 'supaco-extensao') fn(e.data); };
  window.addEventListener('message', h);
  return () => window.removeEventListener('message', h);
};

const pedir = (tipo: 'oi' | 'entrar' | 'ler', espera: number, passo?: (p: Passo) => void, extra?: { fonte: SigaaId; anteriores?: boolean; jaLidas?: string[] }) => new Promise<Resposta>((ok, falha) => {
  const id = ++n;
  let relogio: ReturnType<typeof setTimeout>;
  const armar = () => { clearTimeout(relogio); relogio = setTimeout(() => { sair(); falha(new SigaaError('rede', 'O SIGAA demorou demais para responder.')); }, espera); };
  const sair = ouvir((m) => {
    if (m.tipo === 'passo' && m.passo && passo) { passo(m.passo); armar(); }
    if (m.id === id) { clearTimeout(relogio); sair(); ok(m); }
  });
  armar();
  window.postMessage({ de: 'supaco', tipo, id, ...extra }, location.origin);
});

/** A extensão está instalada? Antes da 0.4 ela só conhecia a UFERSA, e precisa ser trocada. */
export const extensao = () => pedir('oi', 700).then((r) => { const [a, b] = (r.versao ?? '0.0').split('.').map(Number); return a > 0 || b >= 4; }, () => false);
export const abrirLogin = (fonte: SigaaId) => pedir('entrar', 5_000, undefined, { fonte });
/** Avisa quando a pessoa entrou no SIGAA (true) ou fechou a aba antes disso (false). */
export const aoEntrar = (fn: (entrou: boolean) => void) => ouvir((m) => { if (m.tipo === 'entrou' || m.tipo === 'desistiu') fn(m.tipo === 'entrou'); });

/** `jaLidas`: as turmas deste ano que já fecharam e já foram guardadas ("2026.1 EXA0110"); as outras são lidas também. */
export async function buscarPaginas(fonte: SigaaId, passo?: (p: Passo) => void, jaLidas: string[] = []): Promise<Paginas> {
  if (!(await extensao())) throw new SigaaError('extensao', 'A extensão do Supaco não está instalada neste navegador.');
  // O SIGAA é lento: o limite conta a partir da última tela lida, não do começo
  const r = await pedir('ler', 100_000, passo, { fonte, anteriores: !jaLidas.length, jaLidas });
  if (r.erro === 'login') throw new SigaaError('login', 'Sua sessão no SIGAA acabou. Entre de novo.');
  if (!r.paginas) throw new SigaaError('rede', 'Não deu para falar com o SIGAA agora.');
  return r.paginas;
}

/** O endereço do favorito, que devolve os dados para este mesmo site. */
export const enderecoDoFavorito = () => FAVORITO.replace('__CASA__', location.origin);
/** Abre o SIGAA numa aba ligada a esta: é por ela que o favorito sabe para quem mandar. */
export const abrirSigaa = (fonte: SigaaId) => window.open(`${instituicaoDe(fonte).site}/sigaa/verTelaLogin.do`, 'sigaa');

type DoFavorito = { comecou: (fonte: SigaaId) => { anteriores: boolean; jaLidas: string[] }; passo: (p: Passo) => void; paginas: (p: Paginas, fonte: SigaaId) => void; falhou: (e: SigaaError) => void };
/** Recebe a leitura do favorito. Só valem mensagens que saem do endereço do SIGAA de uma das universidades. */
export function ouvirFavorito(h: DoFavorito) {
  const ao = (e: MessageEvent) => {
    const fonte = UNIVERSIDADES.find((u) => u.site === e.origin)?.id as SigaaId | undefined;
    if (!fonte || e.data?.de !== 'supaco-favorito') return;
    const responder = (m: object) => (e.source as Window | null)?.postMessage({ de: 'supaco', ...m }, e.origin);
    if (e.data.tipo === 'oi') responder({ tipo: 'pode', ...h.comecou(fonte) });
    else if (e.data.tipo === 'passo') h.passo(e.data.passo);
    else if (e.data.tipo === 'paginas') { responder({ tipo: 'recebido' }); h.paginas(e.data.paginas, fonte); }
    else if (e.data.tipo === 'erro') h.falhou(new SigaaError(e.data.erro === 'login' ? 'login' : 'rede', e.data.erro === 'login' ? 'Entre no SIGAA primeiro e depois clique no favorito.' : 'O SIGAA não respondeu direito. Clique no favorito de novo.'));
  };
  window.addEventListener('message', ao);
  return () => window.removeEventListener('message', ao);
}
