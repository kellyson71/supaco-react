// Interpreta as páginas do SIGAA. Recebe documentos já montados e devolve dados simples, sem rede nem estado.
// As colunas são achadas pelo título, porque cada universidade (e cada professor) muda a quantidade e a ordem delas.
import type { Parcial } from '../suap';

export type TurmaPortal = { nome: string; local: string; horario: string };
export type Portal = {
  nome: string; matricula: string; curso: string; entrada: string; status: string; periodo: string;
  turmas: TurmaPortal[]; atividades: { data: string; turma: string; tipo: string; titulo: string }[];
  /** Quanto do curso já foi cumprido e as horas do currículo, quando o portal mostra. */
  integralizado: number | null; chTotal: number | null;
  /** Índice de rendimento acadêmico, do jeito que o SIGAA mostra. */
  ira: string;
};
export type LinhaBoletim = { periodo: string; codigo: string; nome: string; unidades: (number | null)[]; final: number | null; resultado: number | null; faltas: number | null; situacao: string };
export type LinhaTurma = { periodo: string; codigo: string; nome: string; ch: number; horario: string };
export type NotasTurma = { unidades: (number | null)[]; final: number | null; resultado: number | null; faltas: number | null; situacao: string; parciais: Parcial[] };
export type FrequenciaTurma = { dias: { data: string; faltas: number | null }[]; maximo: number | null; total: number | null };

const txt = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const todos = (r: ParentNode, q: string) => [...r.querySelectorAll(q)];
const PERIODO = /\b(\d{4})\.(\d)\b/;

/** "7,5" (de 0 a 10) → 75, a escala do app. Traço e vazio são "sem nota". */
export const nota = (s: string | undefined | null) => (s && /^\d{1,2}([.,]\d+)?$/.test(s.trim()) ? Math.round(Number(s.replace(',', '.')) * 100) / 10 : null);
const inteiro = (s: string | undefined | null) => (s && /^\d+$/.test(s.trim()) ? Number(s) : null);
const iso = (s: string) => { const m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(s); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };

const MINUSCULAS = new Set(['a', 'as', 'o', 'os', 'e', 'de', 'da', 'das', 'do', 'dos', 'em', 'no', 'na', 'nos', 'nas', 'com', 'para', 'por', 'à', 'às', 'ao', 'aos', 'um', 'uma']);
/** O SIGAA escreve tudo em maiúsculas: "CÁLCULO DIFERENCIAL E INTEGRAL II" → "Cálculo Diferencial e Integral II". */
export const titulo = (s: string) => (s !== s.toUpperCase() ? s : s.toLowerCase().split(' ').map((p, i) =>
  /^[ivx]+$/.test(p) && p !== 'x' ? p.toUpperCase() : i && MINUSCULAS.has(p) ? p : p.replace(/^[^\p{L}]*\p{L}/u, (c) => c.toUpperCase())).join(' '));

const SITUACOES: [RegExp, string][] = [
  [/^(rep|re$|rn|rf|rmf|reprovad)/, 'Reprovado'], [/^(ap|aprovad)/, 'Aprovado'], [/^(tr|trancad)/, 'Trancado'], [/^(ca|cancel)/, 'Cancelado'],
  [/^(cump|incorp|disp|trans)/, 'Dispensado'],
];
/** As siglas e frases do SIGAA ("APROVADO POR NOTA", "REPF") no vocabulário do app. */
export const situacao = (s: string) => SITUACOES.find(([re]) => re.test(semAcento(s)))?.[1] ?? 'Cursando';

/** Tabelas de dados: as que não têm outra tabela dentro (as outras só arrumam a tela). */
const folhas = (doc: ParentNode) => todos(doc, 'table').filter((t) => !t.querySelector('table'));

/** Cabeçalho aberto em colunas, respeitando colspan e rowspan: cada coluna vira a lista dos títulos acima dela. */
function colunas(t: Element) {
  const linhas = todos(t, 'tr').filter((r) => r.closest('thead') || (r.querySelector('th') && !r.querySelector('td')));
  const grade: { t: string; id: string }[][] = linhas.map(() => []);
  linhas.forEach((r, y) => {
    let x = 0;
    for (const c of todos(r, 'th, td')) {
      while (grade[y][x]) x++;
      const cs = Number(c.getAttribute('colspan')) || 1, rs = Number(c.getAttribute('rowspan')) || 1;
      for (let dy = 0; dy < rs && y + dy < grade.length; dy++) for (let dx = 0; dx < cs; dx++) grade[y + dy][x + dx] = { t: txt(c), id: c.id };
      x += cs;
    }
  });
  const n = Math.max(0, ...grade.map((l) => l.length));
  return Array.from({ length: n }, (_, x) => {
    const pilha = grade.map((l) => l[x]).filter(Boolean);
    return { topo: semAcento(pilha[0]?.t ?? ''), base: pilha[pilha.length - 1]?.t ?? '', id: pilha[pilha.length - 1]?.id ?? '' };
  });
}
/** As células de uma linha, com o colspan ocupando as colunas que ele cobre. */
const celulas = (r: Element) => todos(r, 'td').flatMap((c) => [txt(c), ...Array((Number(c.getAttribute('colspan')) || 1) - 1).fill('')]);

const UNIDADE = /^(unid|und|\d+a? (unid|aval|nota)|nota \d|n\d)/, FINAL = /^(rec|rep|prova final|aval.* final|exame|af$|pf$|4a)/, RESULTADO = /^(result|media|nota final|mf$)/, SITUACAO = /^sit/;

/** Unidades, final, resultado, faltas e situação de uma linha, seja no boletim ou na tela de notas da turma. */
function valores(cols: ReturnType<typeof colunas>, v: string[]) {
  const unidades: (number | null)[] = [];
  let topo = '', fim: number | null = null, resultado: number | null = null, faltas: number | null = null, sit = '';
  cols.forEach((c, x) => {
    if (UNIDADE.test(c.topo)) {
      // Unidade dividida em avaliações: a nota dela é a coluna que não é uma avaliação (a última)
      if (c.topo !== topo) unidades.push(null);
      topo = c.topo;
      if (!c.id.startsWith('aval_')) unidades[unidades.length - 1] = nota(v[x]);
    } else if (FINAL.test(c.topo)) fim = nota(v[x]) ?? fim;
    else if (RESULTADO.test(c.topo)) resultado = nota(v[x]);
    else if (c.topo.startsWith('falta')) faltas = inteiro(v[x]);
    else if (SITUACAO.test(c.topo)) sit = v[x] ?? '';
  });
  return { unidades, final: fim as number | null, resultado: resultado as number | null, faltas: faltas as number | null, situacao: situacao(sit) };
}

/** Links da tabela "Turmas do semestre", sem o carrossel de novidades, que repete os nomes. Mesma regra de extensao/ponte.js. */
const linksDeTurma = (doc: ParentNode) => todos(doc, '#turmas-portal td.descricao a[onclick*="jsfcljs"]').filter((a) => !a.closest('#atualizacoes-turma') && txt(a) && !/turmas anteriores|todas as turmas/i.test(txt(a)));

export function lerPortal(doc: Document): Portal {
  const campo: Record<string, string> = {};
  for (const r of todos(doc, 'tr')) {
    const c = todos(r, 'td').filter((x) => x.closest('tr') === r);
    if (c.length < 2 || r.querySelector('table')) continue;
    // Uma linha pode ter mais de um par: "MC: | 7.3 | IRA: | 3.9"
    for (let i = 0; i + 1 < c.length; i += 2) campo[semAcento(txt(c[i])).replace(/:$/, '')] ??= txt(c[i + 1]);
  }
  const turmas = linksDeTurma(doc).map((a) => {
    const info = todos(a.closest('td.descricao')!.closest('tr')!, 'td.info').map(txt);
    const horario = info.find((x) => /\b[2-7]+[MTN][1-6]+\b/.test(x)) ?? '';
    return { nome: titulo(txt(a)), local: info.find((x) => x && x !== horario) ?? '', horario };
  });
  const atividades = todos(doc, '#avaliacao-portal tr, #formAtividades tr').flatMap((r) => {
    const c = todos(r, 'td'), data = iso(txt(c[1])), alvo = c[2]?.querySelector('small') ?? c[2];
    if (!data || !alvo) return [];
    const tipo = txt(alvo.querySelector('strong')).replace(/:$/, ''), inteiro = txt(alvo), corte = tipo ? inteiro.indexOf(tipo) : -1;
    return [{ data, turma: titulo(corte > 0 ? inteiro.slice(0, corte).trim() : ''), tipo, titulo: corte >= 0 ? inteiro.slice(corte + tipo.length).replace(/^\s*:\s*/, '') : inteiro }];
  });
  const pct = todos(doc, 'td').filter((c) => !c.querySelector('td')).map((c) => /^(\d{1,3}(?:[.,]\d+)?)\s*%\s*(do curr[ií]culo )?integralizad/i.exec(txt(c))?.[1]).find(Boolean);
  return {
    nome: titulo(['#info-usuario .usuario', '#perfil-docente .nome', '.usuario span'].map((q) => txt(doc.querySelector(q))).find(Boolean) ?? ''), matricula: campo['matricula'] ?? '', curso: titulo((campo['curso'] ?? '').split(/\s*\/|\s+-\s+/)[0]), entrada: campo['entrada'] ?? '',
    status: titulo(campo['status'] ?? ''), periodo: PERIODO.exec(txt(doc.querySelector('#info-usuario .periodo-atual')))?.[0] ?? '', turmas, atividades,
    integralizado: pct ? Number(pct.replace(',', '.')) : null, ira: /^\d+([.,]\d+)?$/.exec(campo['ira'] ?? '')?.[0] ?? '', chTotal: inteiro(Object.entries(campo).find(([k]) => /total (do )?curriculo/.test(k))?.[1]),
  };
}

/** "Consultar Minhas Notas": uma tabela por semestre, com o período no título dela. */
export function lerBoletim(doc: Document): LinhaBoletim[] {
  return folhas(doc).flatMap((t) => {
    const periodo = (PERIODO.exec(txt(t.querySelector('caption'))) ?? PERIODO.exec(txt(t.previousElementSibling)))?.[0];
    const cols = colunas(t), cod = cols.findIndex((c) => /^cod/.test(c.topo)), nome = cols.findIndex((c) => /^(discip|compon|nome)/.test(c.topo));
    if (!periodo || cod < 0 || nome < 0) return [];
    return todos(t, 'tr').filter((r) => !r.closest('thead')).map(celulas).filter((v) => v.length > nome && v[cod]).map((v) => ({ periodo, codigo: v[cod], nome: titulo(v[nome]), ...valores(cols, v) }));
  });
}

/** "Ver turmas anteriores": código, carga horária e horário de cada turma, com o período numa linha separadora. */
export function lerHistorico(doc: Document): LinhaTurma[] {
  const out: LinhaTurma[] = [];
  let periodo = '';
  for (const r of todos(doc, 'tr').filter((x) => !x.querySelector('table'))) {
    const c = todos(r, 'td, th').map(txt).filter(Boolean), sozinho = c.length === 1 && /^(\d{4}\.\d)$/.exec(c[0]);
    if (sozinho) { periodo = sozinho[1]; continue; }
    const m = /^([A-Z]{2,5}\d{2,5})\s*-\s*(.+)$/.exec(c[0] ?? '');
    if (!m || !periodo) continue;
    out.push({ periodo, codigo: m[1], nome: titulo(m[2]), ch: Number(/^(\d+)\s*h/i.exec(c.find((x) => /^\d+\s*h/i.test(x)) ?? '')?.[1] ?? 0), horario: c.slice(1).find((x) => /\b[2-7]+[MTN][1-6]+\b/.test(x)) ?? '' });
  }
  return out;
}

/** Código e carga horária da turma: "PEX0101 - CÁLCULO I (60h) (2026.2)". O menu "Trocar de Turma" lista todas assim, então vale a que tem o nome dela. */
export const lerCapa = (doc: Document, nome: string) => {
  const alvo = semAcento(nome).replace(/\s+/g, ' ').trim();
  const m = [...txt(doc.body).matchAll(/\b([A-Z]{2,5}\d{2,5})\s*-\s*(.{3,120}?)\s*\((\d+)\s*h\w*\)/g)].find((x) => semAcento(x[2]) === alvo);
  if (m) return { codigo: m[1], ch: Number(m[3]) };
  const codigo = /^[A-Z]{2,5}\d{2,5}/.exec(txt(doc.querySelector('#linkCodigoTurma')))?.[0];
  return codigo ? { codigo, ch: 0 } : null;
};

/** Tópicos de aula da turma: o conteúdo de cada dia. */
export const lerTopicos = (doc: Document) => todos(doc, '.topico-aula').flatMap((t) => {
  const m = /^(.*?)\s*\((\d{2}\/\d{2}\/\d{4})\s*(?:-|a)\s*(\d{2}\/\d{2}\/\d{4})\)/.exec(txt(t.querySelector('.titulo') ?? t));
  return m ? [{ titulo: m[1], de: iso(m[2])!, ate: iso(m[3])! }] : [];
});

export function lerNotas(doc: Document): NotasTurma | null {
  const t = folhas(doc).find((x) => { const c = colunas(x); return c.some((k) => /^matr/.test(k.topo)) && c.some((k) => UNIDADE.test(k.topo)); });
  const v = t && todos(t, 'tr').map(celulas).find((c) => /^\d{6,}$/.test(c[0] ?? ''));
  if (!t || !v) return null;
  const cols = colunas(t), campo = (id: string, k: string) => (doc.getElementById(`${k}_${id}`) as HTMLInputElement | null)?.getAttribute('value') ?? '';
  let etapa = 0, topo = '';
  const parciais: Parcial[] = [];
  cols.forEach((c, x) => {
    if (!UNIDADE.test(c.topo)) return;
    if (c.topo !== topo) { etapa++; topo = c.topo; }
    if (!c.id.startsWith('aval_')) return;
    const id = c.id.slice(5), max = nota(campo(id, 'notaAval'));
    // Avaliação que vale menos de 10 é parte da soma da unidade
    parciais.push({ etapa, sigla: campo(id, 'abrevAval') || c.base, tipo: campo(id, 'denAval') || c.base, data: null, nota: nota(v[x]), soma: max !== null && max < 100, max });
  });
  return { ...valores(cols, v), parciais };
}

export function lerFrequencia(doc: Document): FrequenciaTurma {
  const maximo = inteiro(/m[áa]ximo de faltas[^\d]{0,40}(\d+)/i.exec(txt(doc.body))?.[1]);
  const t = folhas(doc).find((x) => { const h = semAcento(txt(x.querySelector('tr'))); return h.includes('data') && h.includes('situacao'); });
  const dias = t ? todos(t, 'tr').flatMap((r) => {
    const c = todos(r, 'td').map(txt), data = iso(c[0] ?? ''), s = semAcento(c[1] ?? '');
    if (!data || !s || /nao (registrad|informad|lancad)/.test(s)) return [];
    // "2 Falta(s)" diz quantas; só "Falta" vale o dia todo, que quem monta as aulas sabe quanto é
    return [{ data, faltas: s.startsWith('presen') ? 0 : /falta|ausen/.test(s) ? inteiro(/(\d+)/.exec(s)?.[1]) : 0 }];
  }) : [];
  // "Total de Faltas Justificadas" é outra linha
  return { dias, maximo, total: inteiro(/total de faltas\s*:?\s*(\d+)/i.exec(txt(doc.body))?.[1]) };
}

export function lerAvaliacoes(doc: Document) {
  const t = folhas(doc).find((x) => { const h = semAcento(txt(x.querySelector('tr'))); return h.includes('data') && h.includes('descricao'); });
  return t ? todos(t, 'tr').flatMap((r) => { const c = todos(r, 'td').map(txt), data = iso(c[0] ?? ''); return data && c.length > 1 ? [{ data, descricao: c[c.length - 1] || c[1] }] : []; }) : [];
}

/** Tarefas da turma: uma linha com o título e o prazo ("de 01/10/2026 a 09/10/2026"), e a descrição na linha de baixo. */
export function lerTarefas(doc: Document) {
  const quadro = todos(doc, 'fieldset').find((f) => /^tarefas$/i.test(txt(f.querySelector('legend'))));
  return quadro ? todos(quadro, 'tr').flatMap((r) => {
    const c = todos(r, 'td').map(txt), datas = [...(c[1] ?? '').matchAll(/\d{2}\/\d{2}\/\d{4}/g)], data = iso(datas.at(-1)?.[0] ?? '');
    return c.length > 1 && c[0] && data ? [{ data, descricao: c[0] }] : [];
  }) : [];
}

/** Só os professores: quem tem matrícula de aluno fica de fora e nem é guardado. */
export const lerDocentes = (doc: Document) => todos(doc, 'td[valign="top"]').flatMap((c) => {
  const nome = txt(c.querySelector('strong')), t = txt(c);
  if (!nome || /:$/.test(nome) || /matr[ií]cula:/i.test(t) || !/(forma[çc][ãa]o|departamento|usu[áa]rio):/i.test(t)) return [];
  return [{ nome: titulo(nome.replace(/\s*\(\d+h?\)$/, '')), foto: '' }];
});
