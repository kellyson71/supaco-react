// Um SIGAA de mentira, com a estrutura das páginas reais (formulários JSF, ViewState, tabelas com colspan) e dados inventados.
// As particularidades da UFERSA (form que fecha antes dos campos, carrossel, "48,75%", índices em pares) seguem
// github.com/allefrodrigo/mcp-sigaa-ufersa (MIT), que lê o sistema de verdade.
const PORTAL = '/sigaa/portais/discente/discente.jsf';
export const TURMAS = [
  { cod: 'EXA0126', nome: 'CÁLCULO DIFERENCIAL E INTEGRAL II', ch: 60, hor: '24M34 (03/08/2026 - 18/12/2026)', local: 'BLOCO 2 - SALA 05', un: [['P1', 'Prova 1', '6,5'], null, null], notas: ['6,5', '', ''], prof: 'ANTÔNIA RIBEIRO DA COSTA', faltas: [['11/08', 0], ['17/08', 2]] },
  { cod: 'PEX1241', nome: 'ALGORITMOS E ESTRUTURAS DE DADOS I', ch: 60, hor: '35T12 (03/08/2026 - 18/12/2026)', local: 'LAB. DE INFORMÁTICA 1', un: [['L1', 'Lista 1', '3,0', '4,0'], ['P1', 'Prova', '5,1', '6,0'], null], notas: ['8,1', '7,4', ''], prof: 'JOSÉ MARCOS DE LIMA', faltas: [['11/08', 0], ['13/08', 2], ['18/08', 0]] },
  { cod: 'EXA0131', nome: 'FÍSICA II', ch: 60, hor: '6M1234 (03/08/2026 - 18/12/2026)', local: 'BLOCO 1 - SALA 12', un: [null, null, null], notas: ['4,0', '3,2', '5,5'], final: '', prof: 'RITA DE CÁSSIA NUNES', faltas: [['14/08', 4]] },
];
/** As de 2026.1, que só abrem por "Ver turmas anteriores". */
export const PASSADAS = [
  { cod: 'EXA0130', nome: 'FÍSICA I', ch: 60, prof: 'RITA DE CÁSSIA NUNES', faltas: [['09/03', 0], ['11/03', 2], ['16/03', 0]] },
  { cod: 'EXA0110', nome: 'ÁLGEBRA LINEAR', ch: 60, prof: 'JOSÉ MARCOS DE LIMA', faltas: [['10/03', 2], ['12/03', 2], ['17/03', 0]] },
];
const TODAS = () => [...TURMAS, ...PASSADAS];
const vs = (n) => `<input type="hidden" name="javax.faces.ViewState" value="j_id${n}"/>`;
const pg = (t, c) => `<!DOCTYPE HTML><html><head><title>SIGAA - ${t}</title><meta http-equiv="Content-Type" content="text/html; charset=ISO-8859-1"><script>Array.from = (x) => [].slice.call(x); Array.prototype.entries = Array.prototype.toArray = function () { return [].concat(this); };</script></head><body>${c}</body></html>`;

export const portal = () => pg('Portal do Discente', `
<form id="menu:form_menu_discente" name="menu:form_menu_discente" method="post" action="${PORTAL}"><input type="hidden" name="menu:form_menu_discente" value="menu:form_menu_discente"/><input type="hidden" name="id" value="99"/><input type="hidden" name="jscook_action"/><div id="menu"></div>
<script>var menu = [[null,'Ensino','#',null,null,[null,'Consultar Minhas Notas','menu:form_menu_discente:discente_menu:A]#{ relatorioNotasAluno.gerarRelatorio }','menu:form_menu_discente',null]]];</script>${vs(1)}</form>
<div id="info-usuario"><p class="usuario"><span>MARINA DUARTE DE ALMEIDA</span></p><p class="unidade">CENTRO MULTIDISCIPLINAR DE PAU DOS FERROS</p><p class="periodo-atual">Semestre atual: <strong>2026.2</strong></p></div>
<div id="turmas-portal"><div id="atualizacoes-turma"><table><tr><td class="descricao"><a href="#" onclick="jsfcljs(document.getElementById('nov'),{'nov:x':'nov:x'},'')">${TURMAS[2].nome}</a></td></tr></table></div><table><thead><tr><th>Componente Curricular</th><th>Local</th><th>Horário</th></tr></thead><tbody>${TURMAS.map((t, i) => `<tr><td colspan="5"></td></tr><tr><td class="descricao"><form id="form_acessarTurmaVirtual${i}" method="post" action="${PORTAL}"><input type="hidden" name="form_acessarTurmaVirtual${i}" value="form_acessarTurmaVirtual${i}"/><a href="#" onclick="if(typeof jsfcljs == 'function'){jsfcljs(document.${i === 1 ? `forms['form_acessarTurmaVirtual${i}']` : `getElementById('form_acessarTurmaVirtual${i}')`},{'form_acessarTurmaVirtual${i}:turmaVirtual':'form_acessarTurmaVirtual${i}:turmaVirtual','frontEndIdTurma':'ABC${i}'},'');}return false">${t.nome}</a>${vs(2)}</form></td><td class="info">${t.local}</td><td class="info"><center>${t.hor}</center></td></tr>`).join('')}</tbody></table></div>
<div id="avaliacao-portal"><form id="formAtividades"></form><table><tr><th></th><th>Data</th><th>Atividade</th></tr><tr><td><img></td><td>16/10/2026 (10 dias)</td><td><small>${TURMAS[0].nome}<br><strong>Avaliação:</strong> 2ª Avaliação</small></td></tr></table></div>
<table><tr><td>Dados Institucionais</td></tr><tr><td><table><tr><td>Matrícula:</td><td> 2025010203 </td></tr><tr><td>Curso:</td><td>CIÊNCIA E TECNOLOGIA/CMPF - Pau dos Ferros - BACHARELADO - MT</td></tr><tr><td>Status:</td><td>ATIVO</td></tr><tr><td>Entrada:</td><td>2025.2</td></tr></table></td></tr>
<tr><td><table><tr><td>MC:</td><td>7.3</td><td>IRA:</td><td>3.9</td></tr><tr><td>Integralizações:</td></tr><tr><td>CH. Obrigatória Pendente</td><td>1500</td></tr><tr><td>CH. Total Currículo</td><td>2400</td></tr><tr><td colspan="2">30,25% Integralizado</td></tr></table></td></tr></table>`);

export const boletim = () => {
  const tab = (p, l) => `<table class="tabelaRelatorio"><caption>${p}</caption><thead><tr><th>Código</th><th>Disciplina</th><th>Unidade 1</th><th>Unidade 2</th><th>Unidade 3</th><th>Prova Final</th><th>Resultado</th><th>Faltas</th><th>Situação</th></tr></thead><tbody>${l.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  return pg('Relatório de Notas', `<h3>MARINA DUARTE DE ALMEIDA</h3>
${tab('2025.2', [['EXA0125', 'CÁLCULO DIFERENCIAL E INTEGRAL I', '5,0', '6,0', '5,5', '6,0', '5,7', '8', 'APROVADO'], ['EXA0101', 'GEOMETRIA ANALÍTICA', '9,0', '8,0', '8,5', '', '8,5', '2', 'APROVADO POR MÉDIA']])}
${tab('2026.1', [['EXA0130', 'FÍSICA I', '7,0', '7,5', '8,0', '', '7,5', '4', 'APROVADO'], ['EXA0110', 'ÁLGEBRA LINEAR', '2,0', '3,0', '2,5', '', '2,5', '10', 'REPROVADO']])}
${tab('2026.2', TURMAS.map((t) => [t.cod, t.nome, ...t.notas, '', '', '', '--']))}`);
};

const abre = (n) => `<td><a href="#" onclick="if(typeof jsfcljs == 'function'){jsfcljs(document.getElementById('form_turmas'),{'form_turmas:abrir':'form_turmas:abrir','frontEndIdTurma':'ABC${n}','inciadoPelaBusca':'true'},'');}return false"><img title="Acessar Turma Virtual"></a></td>`;
export const historico = () => pg('Turmas', `<form id="form_turmas" method="post" action="/sigaa/portais/discente/turmas.jsf"></form>${vs(3)}<table class="listagem"><thead><tr><th>Disciplina</th><th>Turma</th><th>Carga Horária</th><th>Horário</th></tr></thead><tbody>
<tr class="destaque"><td colspan="4">2025.2</td></tr><tr><td>EXA0125 - CÁLCULO DIFERENCIAL E INTEGRAL I</td><td>01</td><td>60h</td><td><center>24M12</center></td></tr><tr><td>EXA0101 - GEOMETRIA ANALÍTICA</td><td>02</td><td>60h</td><td><center>35M12</center></td></tr>
<tr class="destaque"><td colspan="4">2026.1</td></tr><tr><td>EXA0130 - FÍSICA I</td><td>01</td><td>60h</td><td><center>24T12 (02/03/2026 - 10/07/2026)</center></td>${abre(3)}</tr><tr><td>EXA0110 - ÁLGEBRA LINEAR</td><td>01</td><td>60h</td><td><center>35T34 (02/03/2026 - 10/07/2026)</center></td>${abre(4)}</tr>
<tr class="destaque"><td colspan="4">2026.2</td></tr>${TURMAS.map((t, i) => `<tr><td>${t.cod} - ${t.nome}</td><td>01</td><td>${t.ch}h</td><td><center>${t.hor}</center></td>${abre(i)}</tr>`).join('')}</tbody></table>`);

const MENU = [['Participantes', 'participantes'], ['Ver Notas', 'notas'], ['Frequência', 'frequencia'], ['Avaliações', 'avaliacoes'], ['Tarefas', 'tarefas'], ['Fóruns', 'foruns']];
const ava = (t, i, c) => pg('Turma Virtual', `<div id="barraEsquerda"><form id="formMenu" method="post" action="/sigaa/ava/index.jsf"></form>${MENU.map(([n, k]) => `<a href="#" onclick="if(typeof jsfcljs == 'function'){jsfcljs(document.getElementById('formMenu'),{'formMenu:${k}':'formMenu:${k}'},'');}return false"><div class="itemMenu">${n}</div></a>`).join('')}${vs(5)}</div>
<div id="dialogTurmas">${TURMAS.map((x) => `<a class="linkTurma">${x.cod} - ${x.nome} (${x.ch}h) (2026.2)</a>`).join(' ')}</div><p><span id="linkCodigoTurma">${t.cod} - </span><span id="linkNomeTurma">${t.nome}</span><span id="linkPeriodoTurma"> - T01</span></p><div class="ui-layout-center">${c}</div>`);
export const capa = (i) => ava(TODAS()[i], i, `<div class="topico-aula"><div class="titulo">Apresentação e revisão (03/08/2026 - 12/08/2026)</div><div class="conteudotopico">Plano de curso</div></div><div class="topico-aula"><div class="titulo">Listas encadeadas (13/08/2026 - 20/08/2026)</div></div>`);

const notas = (t, i) => {
  // Unidade com avaliações vira um grupo: uma coluna por avaliação mais a nota da unidade
  const grupos = t.un.map((u) => u);
  const th = grupos.map((u, k) => `<th colspan="${u ? 2 : 1}">Unid. ${k + 1}</th>`).join(''), sub = grupos.map((u, k) => `${u ? `<th id="aval_${i}${k}">${u[0]}</th>` : ''}<th>Nota</th>`).join('');
  const ocultos = grupos.map((u, k) => (u ? `<input type="hidden" id="abrevAval_${i}${k}" value="${u[0]}"/><input type="hidden" id="denAval_${i}${k}" value="${u[1]}"/><input type="hidden" id="notaAval_${i}${k}" value="${u[3] ?? '10,0'}"/>` : '')).join('');
  const td = grupos.map((u, k) => `${u ? `<td>${u[2]}</td>` : ''}<td>${t.notas[k]}</td>`).join('');
  return `${ocultos}<table><tr><td><table class="tabelaRelatorio"><thead><tr><th rowspan="2">Matrícula</th><th rowspan="2">Nome</th>${th}<th rowspan="2">Prova Final</th><th rowspan="2">Resultado</th><th rowspan="2">Faltas</th><th rowspan="2">Sit.</th></tr><tr id="trAval">${sub}</tr></thead><tbody><tr><td>2025010203</td><td>MARINA DUARTE DE ALMEIDA</td>${td}<td></td><td></td><td>${t.faltas.reduce((a, x) => a + x[1], 0)}</td><td>--</td></tr></tbody></table></td></tr></table>`;
};
const frequencia = (t) => `<table class="listing"><thead><tr><th>Data</th><th>Situação</th></tr></thead><tbody>${t.faltas.map(([d, f]) => `<tr><td>${d}/2026</td><td>${f ? `${f} Falta(s)` : 'Presente'}</td></tr>`).join('')}<tr><td>25/08/2026</td><td>Não Registrada</td></tr></tbody></table><p>Total de Faltas Justificadas: 0</p><p>Total de Faltas: ${t.faltas.reduce((a, x) => a + x[1], 0)}</p><p>Máximo de Faltas Permitido: 16</p>`;
const avaliacoes = (t, i) => `<table class="listing"><thead><tr><th>Data</th><th>Hora</th><th>Descrição</th></tr></thead><tbody><tr><td>${15 + i}/10/2026</td><td>${t.hor.slice(0, 5)}</td><td>2ª Avaliação</td></tr></tbody></table>`;
const tarefas = (t, i) => `<fieldset><legend>Tarefas</legend>${i ? 'Nenhum item foi encontrado' : '<table class="listing"><tbody><tr><td class="first">Lista de integrais</td><td>de 01/10/2026 a 09/10/2026</td></tr><tr><td class="first" colspan="2">Resolver até 05/10/2026 na mão</td></tr></tbody></table>'}</fieldset>`;
const participantes = (t) => `<fieldset><legend>Docentes (1)</legend><table class="participantes"><tr><td><img src="/sigaa/img/no_picture.png"></td><td valign="top"><strong>${t.prof}</strong><br>Departamento: <em>CENTRO MULTIDISCIPLINAR</em><br>Formação: <em>DOUTORADO</em><br>Usuário: <em>prof</em><br>E-Mail: <em>prof@exemplo.br</em></td></tr></table></fieldset><fieldset><legend>Discentes (1)</legend><table class="participantes"><tr><td valign="top"><strong>COLEGA QUE NÃO DEVE APARECER</strong><br>Curso: <em>CIÊNCIA E TECNOLOGIA</em><br>Matrícula: <em>2025010999</em><br>Usuário: <em>colega</em><br>E-mail: <em>colega@exemplo.br</em></td></tr></table></fieldset>`;
const TELAS = { notas, frequencia, avaliacoes, tarefas, participantes };
export const tela = (k, i) => ava(TODAS()[i], i, TELAS[k](TODAS()[i], i));

/** O que a extensão entrega para a página depois de ler tudo. */
export const paginas = () => ({ portal: portal(), notas: boletim(), historico: historico(), turmas: TURMAS.map((t, i) => ({ nome: t.nome, capa: capa(i), ...Object.fromEntries(Object.keys(TELAS).map((k) => [k, tela(k, i)])) })),
  anteriores: PASSADAS.map((t, n) => ({ periodo: '2026.1', codigo: t.cod, nome: t.nome, capa: capa(n + 3), frequencia: tela('frequencia', n + 3), participantes: tela('participantes', n + 3) })) });

/** Responde como o servidor: precisa de sessão, e as telas da turma só abrem por POST com o ViewState da página. */
let aberta = 0; // a turma fica guardada na sessão do servidor, não no formulário
export function responder({ metodo, caminho, corpo, logado }) {
  if (caminho === '/sigaa/entrar') return { status: 302, local: PORTAL, cookie: 'JSESSIONID=ok; Path=/; Secure; HttpOnly' };
  if (caminho === '/sigaa/verTelaLogin.do' && !logado) return { status: 200, html: pg('Login', '<h1>Login do SIGAA (falso)</h1><a id="entrar" href="/sigaa/entrar">Entrar</a>') };
  if (!logado) return { status: 302, local: 'https://sso.ufersa.edu.br/sso-server/login' };
  const f = new URLSearchParams(corpo ?? '');
  if (metodo === 'POST' && !f.get('javax.faces.ViewState')) return { status: 200, html: pg('Erro', 'A página expirou') };
  if (caminho === PORTAL) {
    if (/gerarRelatorio/.test(f.get('jscook_action') ?? '')) return { status: 200, html: boletim() };
    if (f.get('frontEndIdTurma')) { aberta = Number(f.get('frontEndIdTurma').slice(3)); return { status: 200, html: capa(aberta) }; }
    return { status: 200, html: portal() };
  }
  if (caminho === '/sigaa/portais/discente/turmas.jsf' && f.get('frontEndIdTurma')) { aberta = Number(f.get('frontEndIdTurma').slice(3)); return { status: 200, html: capa(aberta) }; }
  if (caminho === '/sigaa/portais/discente/turmas.jsf') return { status: 200, html: historico() };
  if (caminho === '/sigaa/ava/index.jsf') { const k = Object.keys(TELAS).find((x) => f.has('formMenu') && f.has(`formMenu:${x}`)); if (k) return { status: 200, html: tela(k, aberta) }; }
  return { status: 404, html: pg('404', '') };
}
