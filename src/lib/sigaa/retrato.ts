// Junta tudo que foi lido do SIGAA num "retrato": os mesmos tipos que o app já usa com o SUAP.
import type { SigaaId } from '../instituicao';
import { HORAS_SIGAA, parseHorarios, type Slot } from '../schedule';
import type { Aula, Avaliacao, Calendario, Cursada, DadosAluno, Eu, Frequencia, Parcial, Periodo, Requisitos, Subject, Turma } from '../suap';
import { TONE_ORDER } from '../tones';
import { titulo, lerAvaliacoes, lerBoletim, lerCapa, lerDocentes, lerFrequencia, lerHistorico, lerNotas, lerPortal, lerTarefas, lerTopicos, type FrequenciaTurma, type LinhaBoletim } from './leitura';
import type { Paginas } from './ponte';

type Anterior = { periodo: string; sigla: string; nome: string; aulas: Aula[]; faltas: number | null; maximo: number | null; professores: Turma['professores'] };
export type Retrato = {
  v: 2; em: number;
  /** Versão do favorito ou da extensão que fez a leitura (ver Paginas.leitor). */
  leitor?: number;
  /** Veio pelo favorito: sem extensão, só a pessoa pode pedir outra leitura. */
  favorito?: boolean; eu: Eu; aluno: DadosAluno; requisitos: Requisitos | null; periodos: Periodo[]; materias: Record<string, Subject[]>;
  /** Turmas deste ano que não estão mais no portal. Já fecharam, então são lidas uma vez e passam de um retrato para o outro. */
  anteriores: Anterior[] | null; calendarios: Record<string, Calendario>;
  historico: Cursada[]; aulas: Aula[]; parciais: Record<string, Parcial[]>; avaliacoes: Avaliacao[]; turmas: Record<string, Turma>;
};

const periodo = (label: string): Periodo => { const [ano, p] = label.split('.').map(Number); return { ano, periodo: p, label }; };
const chave = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const isoDe = (br: string | undefined) => br?.split('/').reverse().join('-') ?? '';

/** O horário de hoje: o SIGAA repete o código com datas quando a turma muda de dia no meio do semestre. */
export function horario(codigo: string, sala: string, hoje: string, fonte: SigaaId = 'ufersa'): Slot[] {
  const blocos = [...codigo.matchAll(/([2-7]+[MTN][1-6]+)(?:\s*\((\d{2}\/\d{2}\/\d{4})\s*-\s*(\d{2}\/\d{2}\/\d{4})\))?/g)].map((m) => ({ cod: m[1], de: isoDe(m[2]), ate: isoDe(m[3]) }));
  const valem = blocos.filter((b) => !b.de || (b.de <= hoje && hoje <= b.ate));
  const vistos = new Set<string>();
  return (valem.length ? valem : blocos).flatMap((b) => parseHorarios(b.cod, sala, HORAS_SIGAA[fonte])).filter((s) => { const k = `${s.day}${s.start}`; return !vistos.has(k) && vistos.add(k); });
}

/** O semestre vai da primeira à última data que aparece nos horários dele. */
function calendario(label: string, horarios: string[]): Calendario | null {
  const datas = horarios.flatMap((h) => [...h.matchAll(/\d{2}\/\d{2}\/\d{4}/g)].map((m) => isoDe(m[0]))).sort();
  if (datas.length < 2) return null;
  const etapas = Object.fromEntries([1, 2, 3, 4].flatMap((n) => [[`data_inicio_etapa_${n}`, null], [`data_fim_etapa_${n}`, null]]));
  return { descricao: label, data_inicio: datas[0], data_fim: datas[datas.length - 1], qtd_etapas: 3, data_inicio_prova_final: '', data_fim_prova_final: '', ...etapas } as Calendario;
}

/** As aulas de uma turma: cada dia da frequência, com o tópico que o professor deu nele. */
function diario(freq: FrequenciaTurma | null, capa: Document | null, slots: Slot[], disciplina: string): Aula[] {
  const topicos = capa ? lerTopicos(capa) : [];
  const noDia = (iso: string) => { const [a, m, d] = iso.split('-').map(Number), dia = new Date(a, m - 1, d).getDay(); return slots.filter((x) => x.day === dia).reduce((n, x) => n + x.lessons, 0) || 2; };
  return (freq?.dias ?? []).map((d) => {
    const qtd = Math.max(noDia(d.data), d.faltas ?? 0);
    return { id: 0, etapa: '', conteudo: topicos.filter((x) => x.de <= d.data && d.data <= x.ate).map((x) => x.titulo).join('; '), data: d.data, qtd_aulas: qtd, faltas: d.faltas ?? qtd, disciplina };
  });
}
const somar = (l: Aula[], k: 'qtd_aulas' | 'faltas') => l.reduce((a, x) => a + x[k], 0);

/** Aulas com frequência lançada e faltas de um semestre, o atual ou um que já fechou. Matéria sem frequência lançada não entra. */
export function frequenciaDe(r: Pick<Retrato, 'materias'>, label: string): Frequencia {
  const l = r.materias[label] ?? [], total = l.reduce((a, s) => a + s.workloadDone, 0), faltas = l.reduce((a, s) => a + Math.min(s.absences, s.workloadDone), 0);
  return { total_aulas: total, total_faltas: faltas, total_abonos: 0, percentual_frequencia: total ? Math.round((1 - faltas / total) * 1000) / 10 : 100 };
}

const aberta = (s: string) => s === 'Cursando';

export function montar(p: Paginas, html: (s: string) => Document, agora = new Date(), antes: Retrato | null = null, fonte: SigaaId = 'ufersa'): Retrato {
  const portal = lerPortal(html(p.portal));
  if (!portal.matricula || !portal.nome) throw new Error('formato');
  const hoje = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`;
  const boletim = p.notas ? lerBoletim(html(p.notas)) : [], cursadas = p.historico ? lerHistorico(html(p.historico)) : [];
  const atual = portal.periodo || [...boletim, ...cursadas].map((x) => x.periodo).sort().pop() || `${agora.getFullYear()}.${agora.getMonth() < 6 ? 1 : 2}`;

  const aulas: Aula[] = [], parciais: Retrato['parciais'] = {}, turmas: Retrato['turmas'] = {}, avaliacoes: Avaliacao[] = [];
  const materia = (sigla: string, nome: string, label: string, b: Omit<LinhaBoletim, 'periodo' | 'codigo' | 'nome'> | undefined, ch: number, slots: Slot[], sala: string): Subject => {
    // A resolução prevê três unidades; o que o SIGAA mostrar vale mais do que a regra
    const unidades = b?.unidades.length ? b.unidades : [null, null, null], faltas = b?.faltas ?? 0, status = b?.situacao ?? 'Cursando';
    const fechou = unidades.every((u) => u !== null), media = fechou ? unidades.reduce<number>((a, u) => a + u!, 0) / unidades.length : null;
    return {
      code: `${sigla}-${label}`, name: nome, sigla, status, stages: unidades.length, grades: unidades, finalExam: b?.final ?? null,
      average: media === null ? (aberta(status) ? null : b?.resultado ?? null) : Math.round(media * 10) / 10, finalAverage: b?.final != null || !aberta(status) ? b?.resultado ?? null : null,
      absences: faltas, workload: ch, workloadDone: 0, attendance: 100, limit: Math.floor(ch * 0.25), rooms: sala ? [sala] : [], slots,
    };
  };

  const doPeriodo = portal.turmas.map((t, n) => {
    const pg = p.turmas[n], capa = pg?.capa ? html(pg.capa) : null, cab = capa && lerCapa(capa, t.nome);
    const linha = cursadas.find((x) => x.periodo === atual && chave(x.nome) === chave(t.nome)), doBoletim = boletim.find((x) => x.periodo === atual && chave(x.nome) === chave(t.nome));
    const sigla = cab?.codigo ?? linha?.codigo ?? doBoletim?.codigo ?? `TURMA${n + 1}`, ch = cab?.ch || linha?.ch || 0;
    const notas = pg?.notas ? lerNotas(html(pg.notas)) : null, freq = pg?.frequencia ? lerFrequencia(html(pg.frequencia)) : null;
    const slots = horario(t.horario || linha?.horario || '', t.local, hoje, fonte);
    // A tela da turma tem a nota antes do boletim; o boletim completa o que ela não trouxer
    const base = notas ?? doBoletim, s = materia(sigla, t.nome, atual, base && { ...base, final: base.final ?? doBoletim?.final ?? null, resultado: base.resultado ?? doBoletim?.resultado ?? null, faltas: base.faltas ?? doBoletim?.faltas ?? null, situacao: aberta(base.situacao) ? doBoletim?.situacao ?? base.situacao : base.situacao }, ch, slots, t.local);
    if (notas?.parciais.length) parciais[s.code] = notas.parciais;
    if (pg?.participantes) turmas[s.code] = { professores: lerDocentes(html(pg.participantes)).map((d) => ({ ...d, matricula: '' })), colegas: [], materiais: [] };
    if (pg?.avaliacoes) lerAvaliacoes(html(pg.avaliacoes)).filter((a) => a.data >= hoje).forEach((a) => avaliacoes.push({ id: null, tipo: 'Avaliação', sigla: '', descricao: a.descricao, data: a.data, nota_maxima: 10, peso: null, diario: `${sigla} - ${t.nome}`, etapa: null }));
    if (pg?.tarefas) lerTarefas(html(pg.tarefas)).filter((a) => a.data >= hoje).forEach((a) => avaliacoes.push({ id: null, tipo: 'Tarefa', sigla: '', descricao: a.descricao, data: a.data, nota_maxima: 10, peso: null, diario: `${sigla} - ${t.nome}`, etapa: null }));

    const minhas = diario(freq, capa, slots, `${sigla} - ${t.nome}`), dadas = somar(minhas, 'qtd_aulas'), faltei = somar(minhas, 'faltas');
    const absences = Math.max(s.absences, faltei, freq?.total ?? 0);
    aulas.push(...minhas);
    return { ...s, absences, workloadDone: dadas, attendance: dadas ? Math.round((1 - Math.min(absences, dadas) / dadas) * 100) : 100, limit: freq?.maximo ?? s.limit };
  });
  portal.atividades.filter((a) => a.data >= hoje).forEach((a) => {
    const s = doPeriodo.find((x) => chave(x.name) === chave(a.turma)), diario = s ? `${s.sigla} - ${s.name}` : a.turma;
    if (!avaliacoes.some((x) => x.data === a.data && x.diario === diario && chave(x.descricao) === chave(a.titulo))) avaliacoes.push({ id: null, tipo: a.tipo || 'Atividade', sigla: '', descricao: a.titulo, data: a.data, nota_maxima: 10, peso: null, diario, etapa: null });
  });

  // Semestres do ano que já fecharam: lidos agora, ou os que a leitura passada trouxe
  const novas = p.anteriores?.filter((t) => t.capa).map((t): Anterior => {
    const nome = titulo(t.nome), capa = t.capa ? html(t.capa) : null, freq = t.frequencia ? lerFrequencia(html(t.frequencia)) : null;
    const slots = horario(cursadas.find((x) => x.periodo === t.periodo && x.codigo === t.codigo)?.horario ?? '', '', hoje, fonte);
    return { periodo: t.periodo, sigla: t.codigo, nome, aulas: diario(freq, capa, slots, `${t.codigo} - ${nome}`), faltas: freq?.total ?? null, maximo: freq?.maximo ?? null,
      professores: t.participantes ? lerDocentes(html(t.participantes)).map((d) => ({ ...d, matricula: '' })) : [] };
  });
  const guardadas = antes?.eu.identificacao === portal.matricula ? antes.anteriores : null, id = (a: { periodo: string; sigla: string }) => `${a.periodo} ${a.sigla}`;
  const noPortal = new Set(doPeriodo.map((s) => `${atual} ${s.sigla}`));
  const anteriores = novas || guardadas ? [...new Map([...guardadas ?? [], ...novas ?? []].map((a) => [id(a), a])).values()].filter((a) => !noPortal.has(id(a))) : null;
  const doDiario = (s: Subject, l: string): Subject => {
    const a = anteriores?.find((x) => x.periodo === l && x.sigla === s.sigla);
    if (!a) return s;
    turmas[s.code] = { professores: a.professores, colegas: [], materiais: [] };
    const dadas = somar(a.aulas, 'qtd_aulas'), absences = Math.max(s.absences, somar(a.aulas, 'faltas'), a.faltas ?? 0);
    return { ...s, absences, workloadDone: dadas, attendance: dadas ? Math.round((1 - Math.min(absences, dadas) / dadas) * 100) : 100, limit: a.maximo ?? s.limit };
  };
  anteriores?.forEach((a) => aulas.push(...a.aulas));
  aulas.sort((a, b) => b.data.localeCompare(a.data)).forEach((a, i) => { a.id = i + 1; });

  const labels = [...new Set([atual, ...boletim.map((x) => x.periodo), ...cursadas.map((x) => x.periodo)])].sort().reverse();
  const tom = (l: Subject[]) => l.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((s, i) => ({ ...s, tone: TONE_ORDER[i % TONE_ORDER.length] }));
  const materias = Object.fromEntries(labels.map((l) => {
    const antigas = new Map<string, Subject>();
    cursadas.filter((x) => x.periodo === l).forEach((x) => antigas.set(x.codigo, materia(x.codigo, x.nome, l, undefined, x.ch, [], '')));
    boletim.filter((x) => x.periodo === l).forEach((x) => antigas.set(x.codigo, materia(x.codigo, x.nome, l, x, antigas.get(x.codigo)?.workload ?? 0, [], '')));
    antigas.forEach((s, k) => antigas.set(k, doDiario(s, l)));
    // No semestre atual, as turmas do portal mandam; o boletim só acrescenta o que já saiu de lá (consolidada, trancada)
    if (l === atual) doPeriodo.forEach((s) => antigas.set(s.sigla, s));
    // Semestre passado sem nota em lugar nenhum: não dá para dizer que ainda está cursando
    return [l, tom([...antigas.values()].map((s) => (l !== atual && aberta(s.status) ? { ...s, status: 'Sem resultado' } : s)))];
  }));
  const historico = labels.flatMap((l) => materias[l].map((s): Cursada => ({ periodo: l, code: s.code, sigla: s.sigla, name: s.name, situacao: s.status, media: s.finalAverage ?? s.average, ch: s.workload, dadas: s.workloadDone || s.workload, faltas: s.absences, final: s.finalExam })));

  const entrada = /(\d{4}\.\d)/.exec(portal.entrada)?.[1] ?? labels[labels.length - 1], [primeiro, ...resto] = portal.nome.split(' ');
  const { integralizado: pct, chTotal } = portal, cumprida = pct !== null && chTotal ? Math.round((chTotal * pct) / 100) : 0;
  return {
    v: 2, leitor: p.leitor ?? 1, anteriores, em: agora.getTime(), periodos: labels.map(periodo), materias, historico, parciais, turmas,
    calendarios: Object.fromEntries(labels.flatMap((l) => { const c = calendario(l, [...(l === atual ? portal.turmas.map((t) => t.horario) : []), ...cursadas.filter((x) => x.periodo === l).map((x) => x.horario)]); return c ? [[l, c]] : []; })),
    aulas, avaliacoes: avaliacoes.sort((a, b) => a.data!.localeCompare(b.data!)),
    eu: { identificacao: portal.matricula, nome: portal.nome, nome_usual: [primeiro, resto.at(-1)].filter(Boolean).join(' '), primeiro_nome: primeiro, email: '', email_academico: '', email_google_classroom: '', campus: '', foto: '', tipo_usuario: 'Aluno' },
    aluno: { ingresso: entrada, curso: portal.curso, matriz: '', ira: portal.ira, situacao: portal.status, periodo_referencia: labels.length, qtd_periodos: 0, email_academico: '' },
    requisitos: pct !== null && chTotal ? { percentual_cumprida: pct, totais: { ch_esperada: chTotal, ch_cumprida: cumprida, ch_pendente: chTotal - cumprida } } : null,
  };
}
