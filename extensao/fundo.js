// Busca as páginas que a ponte pede (busca.js) e cuida da aba em que a pessoa entra no SIGAA.
if (typeof importScripts === 'function') importScripts('busca.js');
const PORTAL = /^https:\/\/sigaa\.(ufersa\.edu|ufrn)\.br\/sigaa\/portais\/discente\//;

/** Abre o SIGAA numa aba para a pessoa entrar. Quando o portal do aluno aparecer, volta para o Supaco. */
async function entrar(supaco, fonte) {
  if (!Object.hasOwn(SITES, fonte)) throw new Error('recusado');
  const aba = await chrome.tabs.create({ url: `${SITES[fonte]}/sigaa/verTelaLogin.do`, index: supaco.index + 1 });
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
  if (m.tipo === 'buscar') { buscarNoSigaa(m.fonte, m.caminho, m.corpo).then(responder); return true; }
  if (m.tipo === 'entrar') { entrar(quem.tab, m.fonte).then(() => responder({ ok: true }), () => responder({ erro: 'rede' })); return true; }
});

// Acabou de ser instalada: volta sozinha para a página do Supaco que estava esperando por ela.
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason !== 'install') return;
  const casas = chrome.runtime.getManifest().content_scripts[0].matches.map((x) => x.replace(/\*$/, 'sigaa'));
  const [aba] = await chrome.tabs.query({ url: casas });
  if (!aba) return void chrome.tabs.create({ url: casas[0] });
  await chrome.tabs.reload(aba.id);
  await chrome.tabs.update(aba.id, { active: true });
  // Sem janela em foco o Chrome recusa; a aba já está escolhida
  chrome.windows.update(aba.windowId, { focused: true }).catch(() => {});
});
