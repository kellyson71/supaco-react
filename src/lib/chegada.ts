// Conta, sem dizer de quem, até onde vai quem abre o Supaco: chegou, tocou em entrar, entrou, assistiu à retrospectiva.
// Cada aparelho soma uma vez por dia em cada passo. Não há código de aparelho nem de pessoa: só a soma chega ao servidor.
import { onSessionChange, session } from './api';
import { isoDay } from './dates';
import { ehOrigem, ehPorta, origemDe, portaDe, type Origem, type Passo, type Porta } from './funil';
import { isStandalone } from './hooks';
import { contaUso } from './uso';

type Chegada = { dia: string; origem: Origem; porta: Porta; passos: Passo[] };
const KEY = 'supaco:chegada';

const robo = () => navigator.webdriver || /bot|crawl|spider|preview|lighthouse|headless/i.test(navigator.userAgent);
const ligada = () => import.meta.env.PROD && !robo() && contaUso();

function ler(): Chegada | null {
  try {
    const c: Chegada | null = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return c?.dia === isoDay() && ehOrigem(c.origem) && ehPorta(c.porta) && Array.isArray(c.passos) ? c : null;
  } catch { return null; }
}
const nova = (): Chegada => ({
  dia: isoDay(), passos: [], porta: portaDe(window.location.pathname),
  origem: origemDe({ ua: navigator.userAgent, referrer: document.referrer, busca: window.location.search, instalado: isStandalone(), site: window.location.hostname }),
});

/** De onde a pessoa veio hoje. Fica com quem entra pela primeira vez, para saber se quem vem de cada lugar volta. */
export const origemDeHoje = () => ler()?.origem ?? '';

export function passo(p: Passo) {
  if (!ligada()) return;
  const c = ler() ?? nova();
  if (c.passos.includes(p)) return;
  // Quem já estava na conta e reviu a retrospectiva entra na contagem de telas, não no caminho de quem chegou
  if (p === 'assistiu' && !c.passos.includes('entrou')) return;
  // Sem conseguir guardar, contaria de novo a cada abertura: melhor não contar
  try { localStorage.setItem(KEY, JSON.stringify({ ...c, passos: [...c.passos, p] })); } catch { return; }
  // `keepalive` termina o envio mesmo com a página saindo para o site do SUAP
  void fetch('/api/uso?op=passo', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ origem: c.origem, porta: c.porta, passo: p }) }).catch(() => { /* sem internet: não conta */ });
}

/** Tocou num dos jeitos de entrar. O `tocou` conta o aparelho uma vez só, mesmo que a pessoa tente dois. */
export const tocouEmEntrar = (por: 'suap' | 'sigaa' | 'senha') => { passo('tocou'); passo(por); };

export function contarChegada() {
  let dentro = session.isLoggedIn;
  passo(dentro ? 'ja-dentro' : 'chegou');
  onSessionChange(() => {
    const agora = session.isLoggedIn;
    if (agora && !dentro) passo('entrou');
    dentro = agora;
  });
}
