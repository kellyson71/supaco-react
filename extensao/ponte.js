// Liga a página do Supaco à extensão. A página só pode pedir três coisas: "oi", "entrar" e "ler".
// "ler" percorre sempre as mesmas telas do SIGAA e devolve o HTML delas; quem interpreta é o Supaco.
const VERSAO = chrome.runtime.getManifest().version;
const PORTAL = '/sigaa/portais/discente/discente.jsf';
/** Telas de cada turma, pelo nome no menu da esquerda. */
const TELAS = { notas: /^(ver )?notas$/i, frequencia: /^frequ[êe]ncia$/i, avaliacoes: /^avalia[çc][õo]es$/i, participantes: /^participantes$/i };

const mandar = (m) => window.postMessage({ de: 'supaco-extensao', ...m }, location.origin);
const texto = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const limpar = (html) => new DOMParser().parseFromString(html, 'text/html');

async function pagina(caminho, corpo) {
  const r = await chrome.runtime.sendMessage({ tipo: 'buscar', caminho, corpo });
  if (!r?.html) throw new Error(r?.erro ?? 'rede');
  return { html: r.html, doc: limpar(r.html) };
}

/** Os links do SIGAA enviam um formulário por JavaScript; isto monta o mesmo envio. */
function envio(doc, link, padrao) {
  const m = /getElementById\('([^']+)'\)\s*,\s*\{([^}]*)\}/.exec(link.getAttribute('onclick') ?? '');
  const form = m && doc.getElementById(m[1]);
  if (!form) return null;
  const corpo = campos(form);
  for (const [, k, v] of m[2].matchAll(/'([^']+)'\s*:\s*'([^']*)'/g)) corpo.set(k, v);
  return { caminho: caminhoDe(form, padrao), corpo: corpo.toString() };
}
const caminhoDe = (form, padrao) => (form.getAttribute('action') || padrao).replace(/^https?:\/\/[^/]+/, '').replace(/[;?#].*$/, '');
function campos(form) {
  const corpo = new URLSearchParams();
  for (const i of form.querySelectorAll('input[name]')) {
    if (/^(submit|button|image|file)$/i.test(i.type) || (/^(checkbox|radio)$/i.test(i.type) && !i.hasAttribute('checked'))) continue;
    corpo.set(i.name, i.getAttribute('value') ?? '');
  }
  return corpo;
}

const linksDeTurma = (doc) => [...doc.querySelectorAll('td.descricao a[onclick]')].filter((a) => /frontEndIdTurma/.test(a.getAttribute('onclick')));

/** O boletim com todos os semestres fica no menu do topo ("Consultar Minhas Notas"). */
async function boletim({ html, doc }) {
  const acao = /["']([^"']*relatorioNotasAluno\.gerarRelatorio[^"']*)["']/.exec(html)?.[1];
  const form = [...doc.forms].find((f) => f.querySelector('[name="jscook_action"]')) ?? [...doc.forms].find((f) => /menu/.test(f.id) && /discente/.test(f.id));
  if (!acao || !form) return null;
  const corpo = campos(form);
  corpo.set('jscook_action', acao);
  return (await pagina(caminhoDe(form, PORTAL), corpo.toString())).html;
}

let lendo = null;
async function ler(avisar) {
  const portal = await pagina(PORTAL);
  const nomes = linksDeTurma(portal.doc).map(texto);
  avisar({ feito: 1, total: nomes.length + 2, nome: 'Seu portal' });
  const opcional = (p) => p.catch((e) => { if (e.message === 'login') throw e; return null; });
  const notas = await opcional(boletim(portal));
  const historico = await opcional(pagina('/sigaa/portais/discente/turmas.jsf').then((p) => p.html));

  // Uma turma de cada vez: o SIGAA guarda no servidor em que tela a pessoa está
  const turmas = [];
  for (const [n, nome] of nomes.entries()) {
    avisar({ feito: n + 2, total: nomes.length + 2, nome });
    const atual = await pagina(PORTAL);
    const abrir = envio(atual.doc, linksDeTurma(atual.doc)[n], PORTAL);
    const capa = abrir && await opcional(pagina(abrir.caminho, abrir.corpo));
    const turma = { nome, capa: capa?.html ?? null };
    if (capa) for (const [tela, rotulo] of Object.entries(TELAS)) {
      const link = [...capa.doc.querySelectorAll('a[onclick]')].find((a) => rotulo.test(texto(a)));
      const ida = link && envio(capa.doc, link, '/sigaa/ava/index.jsf');
      turma[tela] = ida ? (await opcional(pagina(ida.caminho, ida.corpo)))?.html ?? null : null;
    }
    turmas.push(turma);
  }
  avisar({ feito: nomes.length + 2, total: nomes.length + 2, nome: '' });
  return { portal: portal.html, notas, historico, turmas };
}

window.addEventListener('message', async (e) => {
  if (e.source !== window || e.origin !== location.origin || e.data?.de !== 'supaco') return;
  const { tipo, id } = e.data;
  if (tipo === 'oi') mandar({ tipo: 'oi', id, versao: VERSAO });
  else if (tipo === 'entrar') mandar({ tipo: 'resposta', id, ...(await chrome.runtime.sendMessage({ tipo: 'entrar' })) });
  else if (tipo === 'ler') {
    lendo ??= ler((passo) => mandar({ tipo: 'passo', passo })).finally(() => { lendo = null; });
    lendo.then((paginas) => mandar({ tipo: 'resposta', id, paginas }), (err) => mandar({ tipo: 'resposta', id, erro: /^(login|rede|recusado)$/.test(err.message) ? err.message : 'rede' }));
  }
});
chrome.runtime.onMessage.addListener((m) => { if (m.tipo === 'entrou' || m.tipo === 'desistiu') mandar({ tipo: m.tipo }); });
mandar({ tipo: 'oi', versao: VERSAO });
