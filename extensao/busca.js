// Única parte que fala com o SIGAA, com a sessão que a pessoa abriu no próprio navegador.
// Só busca as páginas do aluno que estão em PAGINAS. A página de login fica em outro endereço, que nada aqui alcança.
const SITES = { ufersa: 'https://sigaa.ufersa.edu.br', ufrn: 'https://sigaa.ufrn.br' };
const PAGINAS = /^\/sigaa\/(portais\/discente\/(discente|turmas)|ava\/([A-Za-z]+\/)*[A-Za-z_]+)\.jsf$/;

/** @returns {Promise<{html?: string, erro?: 'login' | 'rede' | 'recusado'}>} */
async function buscarNoSigaa(fonte, caminho, corpo) {
  const site = Object.hasOwn(SITES, fonte) ? SITES[fonte] : null;
  if (!site || !PAGINAS.test(caminho)) return { erro: 'recusado' };
  let r;
  try {
    r = await fetch(site + caminho, {
      credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(30_000),
      ...(corpo ? { method: 'POST', body: corpo, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } } : {}),
    });
  } catch { return { erro: await semSessao(site) ? 'login' : 'rede' }; }
  if (!r.ok) return { erro: 'rede' };
  // Às vezes a sessão vencida não sai do SIGAA: ele mesmo mostra a tela de entrar
  if (/verTelaLogin|logon|expirada/i.test(new URL(r.url).pathname)) return { erro: 'login' };
  const charset = /charset=([\w-]+)/i.exec(r.headers.get('content-type') ?? '')?.[1] ?? 'iso-8859-1';
  return { html: new TextDecoder(charset).decode(await r.arrayBuffer()) };
}

/** Sem sessão, o SIGAA manda para a página de login, e a busca falha porque ela fica em outro endereço. */
const semSessao = (site) => fetch(`${site}/sigaa/portais/discente/discente.jsf`, { credentials: 'include', cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(15_000) })
  .then((r) => r.type === 'opaqueredirect', () => false);
