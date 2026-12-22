// A janelinha que abre ao clicar no ícone: atualiza as notas no Supaco ou abre o SIGAA.
const CASA = chrome.runtime.getManifest().content_scripts[0].matches[0].replace(/\*$/, '');
const SIGAA = { ufrn: 'https://sigaa.ufrn.br', ufersa: 'https://sigaa.ufersa.edu.br' };
const $ = (id) => document.getElementById(id);
const abas = (url) => chrome.tabs.query({ url: `${url}*` });
const mostrar = async (aba) => { await chrome.tabs.update(aba.id, { active: true }); await chrome.windows.update(aba.windowId, { focused: true }).catch(() => {}); window.close(); };

(async () => {
  const [supaco] = await abas(CASA);
  $('estado').textContent = supaco ? 'O Supaco está aberto em outra aba.' : 'A extensão está pronta. Ela trabalha quando você abre o Supaco.';
  if (!supaco) $('atualizar').textContent = 'Abrir o Supaco';
  $('atualizar').onclick = async () => {
    if (!supaco) { await chrome.tabs.create({ url: CASA }); return window.close(); }
    // A página trata como se a pessoa tivesse acabado de entrar no SIGAA: lê tudo de novo
    await chrome.tabs.sendMessage(supaco.id, { tipo: 'entrou' }).catch(() => chrome.tabs.reload(supaco.id));
    await mostrar(supaco);
  };
  for (const [id, site] of Object.entries(SIGAA)) $(id).onclick = async () => {
    const [aberta] = await abas(`${site}/`);
    if (aberta) return mostrar(aberta);
    await chrome.tabs.create({ url: `${site}/sigaa/verTelaLogin.do` });
    window.close();
  };
})();
