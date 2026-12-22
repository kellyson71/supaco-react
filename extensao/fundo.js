// Única parte que fala com o SIGAA, com a sessão que a pessoa abriu no próprio navegador.
// Só busca as páginas do aluno que estão em PAGINAS; a página de login fica em outro endereço, ao qual a extensão não tem acesso.
const SIGAA = 'https://sigaa.ufersa.edu.br';
const PAGINAS = /^\/sigaa\/(portais\/discente\/(discente|turmas)|ava\/([A-Za-z]+\/)*[A-Za-z_]+)\.jsf$/;
const PORTAL = /^https:\/\/sigaa\.ufersa\.edu\.br\/sigaa\/portais\/discente\//;

/** @returns {Promise<{html?: string, erro?: 'login' | 'rede' | 'recusado'}>} */
async function buscar(caminho, corpo) {
  if (!PAGINAS.test(caminho)) return { erro: 'recusado' };
  let r;
  try {
    r = await fetch(SIGAA + caminho, {
      credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(30_000),
      ...(corpo ? { method: 'POST', body: corpo, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } } : {}),
    });
  } catch { return { erro: await semSessao() ? 'login' : 'rede' }; }
  if (!r.ok) return { erro: 'rede' };
  // Às vezes a sessão vencida não sai do SIGAA: ele mesmo mostra a tela de entrar
  if (/verTelaLogin|logon|expirada/i.test(new URL(r.url).pathname)) return { erro: 'login' };
  const charset = /charset=([\w-]+)/i.exec(r.headers.get('content-type') ?? '')?.[1] ?? 'iso-8859-1';
  return { html: new TextDecoder(charset).decode(await r.arrayBuffer()) };
}

/** Sem sessão, o SIGAA manda para a página de login, e a busca falha porque a extensão não alcança aquele endereço. */
const semSessao = () => fetch(`${SIGAA}/sigaa/portais/discente/discente.jsf`, { credentials: 'include', cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(15_000) })
  .then((r) => r.type === 'opaqueredirect', () => false);

/** Abre o SIGAA numa aba para a pessoa entrar. Quando o portal do aluno aparecer, volta para o Supaco. */
async function entrar(supaco) {
  const aba = await chrome.tabs.create({ url: `${SIGAA}/sigaa/verTelaLogin.do`, index: supaco.index + 1 });
  await chrome.storage.session.set({ login: { aba: aba.id, supaco: supaco.id } });
}

chrome.tabs.onUpdated.addListener(async (id, mudou, aba) => {
  if (mudou.status !== 'complete' || !PORTAL.test(aba.url ?? '')) return;
  const { login } = await chrome.storage.session.get('login');
  if (login?.aba !== id) return;
  await chrome.storage.session.remove('login');
  try {
    await chrome.tabs.sendMessage(login.supaco, { tipo: 'entrou' });
    await chrome.tabs.update(login.supaco, { active: true });
    await chrome.tabs.remove(id);
  } catch { /* a aba do Supaco foi fechada: a do SIGAA fica aberta */ }
});

chrome.tabs.onRemoved.addListener(async (id) => {
  const { login } = await chrome.storage.session.get('login');
  if (login?.aba !== id) return;
  await chrome.storage.session.remove('login');
  chrome.tabs.sendMessage(login.supaco, { tipo: 'desistiu' }).catch(() => { /* também fechou */ });
});

chrome.runtime.onMessage.addListener((m, quem, responder) => {
  if (quem.id !== chrome.runtime.id || !quem.tab) return;
  if (m.tipo === 'buscar') { buscar(m.caminho, m.corpo).then(responder); return true; }
  if (m.tipo === 'entrar') { entrar(quem.tab).then(() => responder({ ok: true }), () => responder({ erro: 'rede' })); return true; }
});
