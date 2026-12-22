// Percorre sempre as mesmas telas do SIGAA e devolve o HTML delas; quem interpreta é o Supaco.
// Serve à extensão (ponte.js) e ao favorito (scripts/favorito.js): só muda quem faz a busca.
/** @param {(caminho: string, corpo?: string) => Promise<{html?: string, erro?: string}>} buscar */
function leitorDoSigaa(buscar) {
  const PORTAL = '/sigaa/portais/discente/discente.jsf';
  /** Telas de cada turma, pelo nome no menu da esquerda. */
  const TELAS = { notas: /^(ver )?notas$/i, frequencia: /^frequ[êe]ncia$/i, avaliacoes: /^avalia[çc][õo]es$/i, tarefas: /^tarefas$/i, participantes: /^participantes$/i };

  const texto = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const limpar = (html) => new DOMParser().parseFromString(html, 'text/html');

  async function pagina(caminho, corpo) {
    const r = await buscar(caminho, corpo);
    if (!r?.html) throw new Error(r?.erro ?? 'rede');
    return { html: r.html, doc: limpar(r.html) };
  }

  /** Os links do SIGAA enviam um formulário por JavaScript; isto monta o mesmo envio. */
  function envio(doc, link, padrao) {
    const m = /(?:getElementById\(\s*|forms\[\s*)'([^']+)'\s*[)\]]\s*,\s*\{([^}]*)\}/.exec(link?.getAttribute('onclick') ?? '');
    const form = m && [...doc.forms].find((f) => f.id === m[1] || f.getAttribute('name') === m[1]);
    if (!form) return null;
    const corpo = campos(doc, form);
    for (const [, k, v] of m[2].matchAll(/'([^']+)'\s*:\s*'([^']*)'/g)) corpo.set(k, v);
    return { caminho: caminhoDe(form, padrao), corpo: corpo.toString() };
  }
  const caminhoDe = (form, padrao) => (form.getAttribute('action') || padrao).replace(/^https?:\/\/[^/]+/, '').replace(/[;?#].*$/, '');
  function campos(doc, form) {
    const corpo = new URLSearchParams();
    // form.elements, e não querySelectorAll: há <form> aberto no meio de tabela, e os campos acabam fora dele no documento
    for (const i of form.elements) {
      if (!i.name || i.disabled || /^(submit|button|image|file|reset|fieldset)$/i.test(i.type) || (/^(checkbox|radio)$/i.test(i.type) && !i.checked)) continue;
      corpo.set(i.name, i.value ?? '');
    }
    // Em várias telas o <form> fecha antes dos campos. Sem estes dois, o SIGAA só devolve a mesma página
    const id = form.id || form.getAttribute('name'), estado = doc.querySelector('input[name="javax.faces.ViewState"]')?.getAttribute('value');
    if (id && !corpo.has(id)) corpo.set(id, id);
    if (estado && !corpo.has('javax.faces.ViewState')) corpo.set('javax.faces.ViewState', estado);
    return corpo;
  }

  /** Mesma regra de linksDeTurma em src/lib/sigaa/leitura.ts: as duas listas precisam sair na mesma ordem. */
  const linksDeTurma = (doc) => [...doc.querySelectorAll('#turmas-portal td.descricao a[onclick*="jsfcljs"]')].filter((a) => !a.closest('#atualizacoes-turma') && texto(a) && !/turmas anteriores|todas as turmas/i.test(texto(a)));

  const igualar = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
  /** O SIGAA guarda a turma aberta no servidor e pode responder com outra: só vale se o título for o da turma pedida. */
  const abriu = (doc, nome) => { const t = texto(doc.querySelector('#nomeTurma')) || texto(doc.querySelector('#linkNomeTurma')); return !t || igualar(t).includes(igualar(nome)); };

  /** O boletim com todos os semestres fica no menu do topo ("Consultar Minhas Notas"). */
  async function boletim({ html, doc }) {
    const acao = /["']([^"']*relatorioNotasAluno[^"']*)["']/.exec(html)?.[1];
    const form = [...doc.forms].find((f) => f.querySelector('[name="jscook_action"]')) ?? [...doc.forms].find((f) => /menu/.test(f.id) && /discente/.test(f.id));
    if (!acao || !form) return null;
    const corpo = campos(doc, form);
    corpo.set('jscook_action', acao);
    return (await pagina(caminhoDe(form, PORTAL), corpo.toString())).html;
  }

  /** Abre a turma e as telas pedidas dela. O SIGAA guarda no servidor em que turma a pessoa está, por isso é uma de cada vez. */
  async function abrirTurma(origem, link, nome, telas) {
    const abrir = envio(origem.doc, link, PORTAL);
    const aberta = abrir && await opcional(pagina(abrir.caminho, abrir.corpo));
    const capa = aberta && abriu(aberta.doc, nome) ? aberta : null;
    const turma = { nome, capa: capa?.html ?? null };
    if (capa) for (const tela of telas) {
      const link = [...(capa.doc.querySelector('#barraEsquerda') ?? capa.doc.body).querySelectorAll('[onclick*="jsfcljs"]')].find((a) => TELAS[tela].test(texto(a)));
      const ida = link && envio(capa.doc, link, '/sigaa/ava/index.jsf');
      const p = ida && await opcional(pagina(ida.caminho, ida.corpo));
      turma[tela] = p && abriu(p.doc, nome) ? p.html : null;
    }
    return turma;
  }
  /** Tela que não abriu não impede o resto; só a sessão vencida para tudo. */
  const opcional = (p) => p.catch((e) => { if (e.message === 'login') throw e; return null; });

  /**
   * As turmas do ano que estão em "Ver turmas anteriores": o período vem numa linha separadora. O semestre que acabou de fechar
   * sai do portal e só aparece aqui, então ele também conta; ficam de fora só as turmas que ainda estão abertas no portal.
   */
  function turmasDoAno(doc, portal, jaLidas) {
    let periodo = '';
    const todas = [], hoje = new Date(), dia = hoje.getFullYear() * 10000 + (hoje.getMonth() + 1) * 100 + hoje.getDate();
    for (const r of doc.querySelectorAll('tr')) {
      if (r.querySelector('table')) continue;
      const c = [...r.querySelectorAll('td, th')].map(texto).filter(Boolean);
      if (c.length === 1 && /^\d{4}\.\d$/.test(c[0])) { periodo = c[0]; continue; }
      const m = /^([A-Z]{2,5}\d{2,5})\s*-\s*(.+)$/.exec(c[0] ?? ''), link = r.querySelector('[onclick*="frontEndIdTurma"]');
      const ini = /(\d{2})\/(\d{2})\/(\d{4})\s*-/.exec(c.slice(1).join(' '));
      // Matrícula já feita para um semestre que não começou não é aula
      if (m && link && periodo && !(ini && Number(ini[3] + ini[2] + ini[1]) > dia)) todas.push({ periodo, codigo: m[1], nome: m[2], link });
    }
    const ultimo = todas.map((t) => t.periodo).sort().pop() ?? '';
    const aberto = /\b\d{4}\.\d\b/.exec(texto(portal.querySelector('#info-usuario .periodo-atual')))?.[0] ?? ultimo;
    const abertas = linksDeTurma(portal).map((a) => igualar(texto(a)));
    return todas.filter((t) => t.periodo.slice(0, 4) === ultimo.slice(0, 4) && !(t.periodo === aberto && abertas.includes(igualar(t.nome))) && !jaLidas.includes(`${t.periodo} ${t.codigo}`));
  }
  const HISTORICO = '/sigaa/portais/discente/turmas.jsf';

  /** `anteriores`: true lê todas as turmas do ano que já fecharam; uma lista lê só as que não estão nela ("2026.1 EXA0110"). */
  return async function ler(avisar, anteriores) {
    const comAnteriores = anteriores === true || Array.isArray(anteriores), jaLidas = Array.isArray(anteriores) ? anteriores : [];
    const portal = await pagina(PORTAL);
    const nomes = linksDeTurma(portal.doc).map(texto);
    avisar({ feito: 1, total: nomes.length + 2, nome: 'Seu portal' });
    const notas = await opcional(boletim(portal));
    const historico = await opcional(pagina(HISTORICO));
    const passadas = comAnteriores && historico ? turmasDoAno(historico.doc, portal.doc, jaLidas) : [];
    const total = nomes.length + passadas.length + 2;

    const turmas = [];
    for (const [n, nome] of nomes.entries()) {
      avisar({ feito: n + 2, total, nome });
      const origem = await pagina(PORTAL);
      turmas.push(await abrirTurma(origem, linksDeTurma(origem.doc)[n], nome, Object.keys(TELAS)));
    }
    // Semestre que já fechou não muda: o Supaco só pede uma vez
    const fechadas = [];
    for (const [n, { periodo, codigo, nome }] of passadas.entries()) {
      avisar({ feito: nomes.length + n + 2, total, nome });
      const origem = await opcional(pagina(HISTORICO)), alvo = origem && turmasDoAno(origem.doc, portal.doc, jaLidas)[n];
      if (alvo) fechadas.push({ periodo, codigo, ...await abrirTurma(origem, alvo.link, nome, ['frequencia', 'participantes']) });
    }
    avisar({ feito: total, total, nome: '' });
    return { leitor: 2, portal: portal.html, notas, historico: historico?.html ?? null, turmas, anteriores: comAnteriores && historico ? fechadas : null };
  };
}
