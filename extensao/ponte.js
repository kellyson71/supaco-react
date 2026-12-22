// Liga a página do Supaco à extensão. A página só pode pedir três coisas: "oi", "entrar" e "ler".
const VERSAO = chrome.runtime.getManifest().version;
const mandar = (m) => window.postMessage({ de: 'supaco-extensao', ...m }, location.origin);
const lendo = {};

window.addEventListener('message', async (e) => {
  if (e.source !== window || e.origin !== location.origin || e.data?.de !== 'supaco') return;
  const { tipo, id, anteriores, jaLidas } = e.data, fonte = String(e.data.fonte);
  if (tipo === 'oi') mandar({ tipo: 'oi', id, versao: VERSAO });
  else if (tipo === 'entrar') mandar({ tipo: 'resposta', id, ...(await chrome.runtime.sendMessage({ tipo: 'entrar', fonte })) });
  else if (tipo === 'ler') {
    const ler = leitorDoSigaa((caminho, corpo) => chrome.runtime.sendMessage({ tipo: 'buscar', fonte, caminho, corpo }));
    lendo[fonte] ??= ler((passo) => mandar({ tipo: 'passo', passo }), Array.isArray(jaLidas) ? jaLidas.map(String) : anteriores === true).finally(() => { delete lendo[fonte]; });
    lendo[fonte].then((paginas) => mandar({ tipo: 'resposta', id, paginas }), (err) => mandar({ tipo: 'resposta', id, erro: /^(login|rede|recusado)$/.test(err.message) ? err.message : 'rede' }));
  }
});
chrome.runtime.onMessage.addListener((m) => { if (m.tipo === 'entrou' || m.tipo === 'desistiu') mandar({ tipo: m.tipo }); });
mandar({ tipo: 'oi', versao: VERSAO });
