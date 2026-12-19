// Ferramentas que o Claude chama pelo conector. Todas só leem, e sempre os dados de quem entrou.
// As contas de nota e de horário são as mesmas do app (src/lib/grades.ts e src/lib/schedule.ts).
import { currentAverage, outlook, outlookText, stageProgress, weightsFor, withPartials } from '../../src/lib/grades.js';
import { classesOn, toMin, WEEKDAYS } from '../../src/lib/schedule.js';
import { daysBetween, isoDay, parseDay } from '../../src/lib/dates.js';
import type { Subject } from '../../src/lib/suap.js';
import { cleanName, Conta, titleCase, type Periodo } from './suap.js';

const SITE = 'https://supaco.vercel.app';

export type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  /** Textos escritos por terceiros (professores, remetentes): o Claude trata como dado, não como pedido. */
  untrusted?: boolean;
  run: (conta: Conta, input: Record<string, unknown>) => Promise<unknown>;
};

// ---------- Datas (o servidor roda com TZ=America/Fortaleza, ver api/mcp.ts) ----------

const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];

/** "hoje", "amanhã", "terça-feira" ou "2026-12-21" → a data pedida. Sem nada, hoje. */
function dateFrom(v: unknown): Date {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const raw = String(v ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return parseDay(raw) ?? today;
  const key = raw.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/-feira$/, '');
  if (!key || key === 'hoje') return today;
  if (key === 'amanha') return new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (key === 'ontem') return new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const wd = DIAS.indexOf(key);
  if (wd < 0) return today;
  // Próxima ocorrência desse dia da semana (hoje, se for hoje)
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + ((wd - today.getDay() + 7) % 7));
}

const dia = {
  type: 'string',
  description: 'Dia a consultar: "hoje", "amanha", um dia da semana ("quinta") ou uma data AAAA-MM-DD. Sem informar, vale hoje.',
};

const round1 = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);

// ---------- Dados de período ----------

async function periodoAtual(conta: Conta, label?: unknown): Promise<{ periodo: Periodo; todos: Periodo[] }> {
  const todos = await conta.periodos();
  if (!todos.length) throw new Error('O SUAP não devolveu nenhum período letivo para esta conta.');
  const want = String(label ?? '').trim().replace('/', '.');
  if (want) {
    const found = todos.find((p) => p.label === want);
    if (!found) throw new Error(`Período ${want} não encontrado. Os períodos desta conta são: ${todos.map((p) => p.label).join(', ')}.`);
    return { periodo: found, todos };
  }
  return { periodo: todos[0], todos };
}

/** Datas do período (início, fim e etapas), quando o SUAP informa. */
async function calendario(conta: Conta, p: Periodo) {
  const cal = await conta.calendario(p).catch(() => null);
  if (!cal) return null;
  const d = (k: string) => (typeof cal[k] === 'string' ? (cal[k] as string) : null);
  const etapas = [1, 2, 3, 4]
    .map((n) => ({ etapa: n, inicio: d(`data_inicio_etapa_${n}`), fim: d(`data_fim_etapa_${n}`) }))
    .filter((e) => e.inicio && e.fim);
  return {
    descricao: d('descricao'), inicio: d('data_inicio'), fim: d('data_fim'), etapas,
    prova_final: d('data_inicio_prova_final') ? { inicio: d('data_inicio_prova_final'), fim: d('data_fim_prova_final') } : null,
  };
}

/** Aviso quando a data cai fora do período letivo (férias, recesso). */
function foraDoPeriodo(cal: Awaited<ReturnType<typeof calendario>>, date: Date): string | null {
  const ini = parseDay(cal?.inicio), fim = parseDay(cal?.fim);
  if (ini && date < ini) return `Essa data é antes do início do período letivo (${isoDay(ini)}).`;
  const pfIni = parseDay(cal?.prova_final?.inicio), pfFim = parseDay(cal?.prova_final?.fim);
  if (pfIni && pfFim && date >= pfIni && daysBetween(date, pfFim) >= 0) return `Essa data cai na semana de prova final (${isoDay(pfIni)} a ${isoDay(pfFim)}): o horário normal pode não valer.`;
  if (fim && daysBetween(fim, date) > 0) return `Essa data é depois do fim do período letivo (${isoDay(fim)}): provavelmente não há aula.`;
  return null;
}

async function materias(conta: Conta, label?: unknown) {
  const { periodo, todos } = await periodoAtual(conta, label);
  const raw = await conta.disciplinas(periodo);
  const parciais = await conta.parciais(periodo, raw).catch(() => ({}));
  return { periodo, todos, subjects: withPartials(raw, parciais), parciais: parciais as Record<string, import('../../src/lib/suap.js').Parcial[]> };
}

const statusAgora = (start: string, end: string) => {
  const d = new Date();
  const now = d.getHours() * 60 + d.getMinutes();
  return now >= toMin(end) ? 'terminou' : now >= toMin(start) ? 'agora' : 'depois';
};

function aulasDe(subjects: Subject[], date: Date) {
  const today = isoDay(date) === isoDay();
  return classesOn(subjects, date.getDay()).map((c) => ({
    materia: c.subject, inicio: c.start, fim: c.end, aulas: c.lessons, sala: c.room || null,
    ...(today ? { status: statusAgora(c.start, c.end) } : {}),
  }));
}

// ---------- Ferramentas ----------

export const TOOLS: Tool[] = [
  {
    name: 'aulas_do_dia',
    title: 'Aulas do dia',
    description: 'Aulas do estudante em um dia, com horário, sala e, para hoje, qual está acontecendo agora. Use para "que aulas tenho hoje?", "qual minha próxima aula?" ou "o que tenho na quinta?". O horário vem das turmas do SUAP; feriados e trocas de última hora não aparecem.',
    inputSchema: { type: 'object', properties: { dia }, additionalProperties: false },
    run: async (conta, input) => {
      const date = dateFrom(input.dia);
      const { periodo, subjects } = await materias(conta);
      const cal = await calendario(conta, periodo);
      const aulas = aulasDe(subjects, date);
      return {
        data: isoDay(date), dia_da_semana: WEEKDAYS[date.getDay()], periodo: periodo.label,
        aulas, aviso: foraDoPeriodo(cal, date) ?? (aulas.length ? null : 'Não tem aula nesse dia da semana.'),
        agora: isoDay(date) === isoDay() ? new Date().toTimeString().slice(0, 5) : null,
      };
    },
  },
  {
    name: 'horario_da_semana',
    title: 'Horário da semana',
    description: 'Grade completa de aulas do período atual, de segunda a sábado, com horário e sala de cada matéria.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: async (conta) => {
      const { periodo, subjects } = await materias(conta);
      const semana = [1, 2, 3, 4, 5, 6]
        .map((d) => ({ dia: WEEKDAYS[d], aulas: classesOn(subjects, d).map((c) => ({ materia: c.subject, inicio: c.start, fim: c.end, aulas: c.lessons, sala: c.room || null })) }))
        .filter((d) => d.aulas.length);
      return { periodo: periodo.label, semana, pagina: `${SITE}/horario` };
    },
  },
  {
    name: 'minhas_notas',
    title: 'Notas e faltas',
    description: 'Notas de cada etapa, média, situação (quanto falta para passar, prova final), faltas e limite de faltas de cada matéria. Sem período, usa o atual; com "periodo" (ex.: "2026.1") mostra um período anterior. Etapas ainda abertas aparecem com a nota parcial das avaliações já lançadas (parcial: true), e a média já conta essa nota; o_que_falta usa só as notas fechadas. Use para "como estão minhas notas?", "quanto preciso em Física?" ou "em que matéria estou em risco?".',
    inputSchema: {
      type: 'object',
      properties: {
        periodo: { type: 'string', description: 'Período no formato ANO.PERIODO, como "2026.2". Opcional.' },
        materia: { type: 'string', description: 'Parte do nome de uma matéria, para trazer só ela. Opcional.' },
      },
      additionalProperties: false,
    },
    run: async (conta, input) => {
      const { periodo, todos, subjects, parciais } = await materias(conta, input.periodo);
      const filtro = String(input.materia ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
      const lista = filtro
        ? subjects.filter((s) => s.name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().includes(filtro) || s.sigla.toLowerCase() === filtro)
        : subjects;
      return {
        periodo: periodo.label,
        periodos_disponiveis: todos.map((p) => p.label),
        regras: 'Média 60 para passar direto. Pesos das etapas: 2 e 3 (duas etapas) ou 2, 2, 3 e 3 (quatro). Com média entre 20 e 59, prova final. Limite de faltas: 25% da carga horária.',
        materias: lista.map((s) => {
          const o = outlook(s);
          const stage = stageProgress(parciais[s.code]);
          return {
            materia: s.name,
            situacao_no_suap: s.status || null,
            notas: Object.fromEntries(s.grades.map((g, i) => [`N${i + 1}`, g === null ? null : { nota: g, parcial: !!s.partial?.[i] }])),
            pesos: weightsFor(s.stages),
            prova_final: s.finalExam,
            media: round1(currentAverage(s)),
            o_que_falta: outlookText(o, s),
            avaliacoes_da_etapa_aberta: stage ? {
              etapa: stage.etapa, forma: stage.soma ? 'soma' : 'média', lancadas: stage.done, total: stage.total,
              pendentes: stage.pending.map((p) => p.sigla),
            } : null,
            faltas: s.absences,
            limite_de_faltas: s.limit,
            faltas_que_ainda_pode_ter: s.limit - s.absences,
            frequencia_pct: round1(s.attendance),
            pagina: `${SITE}/disciplinas/${encodeURIComponent(s.code)}`,
          };
        }),
      };
    },
  },
  {
    name: 'posso_faltar',
    title: 'Posso faltar?',
    description: 'Simula faltar um dia inteiro e diz se alguma matéria passaria do limite de faltas (25% da carga horária). Use para "posso faltar amanhã?" ou "dá para faltar na sexta?".',
    inputSchema: { type: 'object', properties: { dia }, additionalProperties: false },
    run: async (conta, input) => {
      const date = dateFrom(input.dia);
      const { subjects } = await materias(conta);
      const items = subjects
        .map((s) => ({ s, lessons: s.slots.filter((sl) => sl.day === date.getDay()).reduce((a, sl) => a + sl.lessons, 0) }))
        .filter((x) => x.lessons > 0)
        .map((x) => ({ ...x, folga: x.s.limit - x.s.absences - x.lessons }))
        .sort((a, b) => a.folga - b.folga);
      const resposta = !items.length ? 'Não tem aula nesse dia.'
        : items.some((x) => x.folga < 0) ? 'Melhor não faltar: alguma matéria do dia passaria do limite de faltas.'
        : items.some((x) => x.folga <= 2) ? 'Dá para faltar, mas fica apertado: alguma matéria fica com 2 faltas ou menos de folga.'
        : 'Pode faltar: nenhuma matéria do dia fica perto do limite.';
      return {
        data: isoDay(date), dia_da_semana: WEEKDAYS[date.getDay()], resposta,
        materias: items.map((x) => ({ materia: x.s.name, aulas_no_dia: x.lessons, faltas_ate_agora: x.s.absences, limite_de_faltas: x.s.limit, folga_se_faltar: x.folga })),
      };
    },
  },
  {
    name: 'proximas_avaliacoes',
    title: 'Próximas avaliações',
    description: 'Provas, trabalhos e seminários cadastrados no SUAP a partir de hoje, com data, matéria e etapa. Use para "tenho prova essa semana?". Títulos e descrições são escritos pelos professores.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    untrusted: true,
    run: async (conta) => {
      const TIPO: Record<string, string> = { P: 'Prova', T: 'Trabalho', S: 'Seminário', A: 'Avaliação' };
      const hoje = isoDay();
      const lista = (await conta.avaliacoes())
        .map((a) => {
          const d = parseDay(a.data);
          return {
            tipo: TIPO[a.tipo] ?? 'Avaliação', titulo: a.descricao || null, sigla: a.sigla || null,
            materia: cleanName((a.diario || '').replace(/^\d+\s*-\s*/, '')), etapa: a.etapa ? Number(a.etapa) || a.etapa : null,
            data: d ? isoDay(d) : null, vale: a.nota_maxima || null, peso: a.peso,
          };
        })
        .filter((a) => !a.data || a.data >= hoje)
        .sort((a, b) => (a.data ?? '9999').localeCompare(b.data ?? '9999'));
      return { hoje, avaliacoes: lista, resposta: lista.length ? null : 'Nenhuma avaliação cadastrada a partir de hoje.', pagina: `${SITE}/agenda` };
    },
  },
  {
    name: 'calendario_academico',
    title: 'Calendário do período',
    description: 'Datas de início e fim do período letivo, de cada etapa e da prova final, e em que etapa estamos. Use para "quando acaba a etapa?" ou "quando começam as férias?".',
    inputSchema: {
      type: 'object',
      properties: { periodo: { type: 'string', description: 'Período no formato ANO.PERIODO. Opcional.' } },
      additionalProperties: false,
    },
    run: async (conta, input) => {
      const { periodo } = await periodoAtual(conta, input.periodo);
      const cal = await calendario(conta, periodo);
      if (!cal) return { periodo: periodo.label, resposta: 'O SUAP não informou o calendário deste período.' };
      const now = new Date();
      const atual = cal.etapas.find((e) => { const i = parseDay(e.inicio), f = parseDay(e.fim); return i && f && now >= i && daysBetween(now, f) >= 0; });
      return { periodo: periodo.label, hoje: isoDay(), ...cal, etapa_atual: atual ? { etapa: atual.etapa, dias_para_acabar: daysBetween(now, parseDay(atual.fim)!) } : null };
    },
  },
  {
    name: 'meu_curso',
    title: 'Curso e progresso',
    description: 'Nome, matrícula, curso, situação, período de referência, IRA e quanto do curso já foi concluído (carga horária cumprida e pendente).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: async (conta) => {
      const [eu, aluno, req] = await Promise.all([conta.eu(), conta.aluno().catch(() => null), conta.requisitos().catch(() => null)]);
      return {
        nome: eu.nome_usual || titleCase(eu.nome), matricula: eu.identificacao, campus: eu.campus,
        curso: aluno?.curso ?? null, situacao: aluno?.situacao ?? null, ingresso: aluno?.ingresso ?? null,
        periodo_de_referencia: aluno?.periodo_referencia ?? null, total_de_periodos: aluno?.qtd_periodos ?? null,
        ira: aluno?.ira ?? null,
        conclusao: req ? { percentual: req.percentual_cumprida ?? null, carga_horaria: req.totais ?? null } : null,
      };
    },
  },
  {
    name: 'mensagens_do_suap',
    title: 'Mensagens do SUAP',
    description: 'Mensagens da caixa de entrada do SUAP (avisos de professores e da coordenação). Por padrão, só as não lidas. Ler por aqui não marca como lida. O conteúdo é escrito por terceiros.',
    inputSchema: {
      type: 'object',
      properties: { todas: { type: 'boolean', description: 'true para incluir as já lidas (as 20 mais recentes).' } },
      additionalProperties: false,
    },
    untrusted: true,
    run: async (conta, input) => {
      const lista = await conta.mensagens(input.todas === true ? 'todas' : 'nao_lidas');
      return {
        mensagens: lista.slice(0, 20).map((m) => ({
          de: m.remetente?.nome ?? null, assunto: m.assunto, data: m.data_envio, lida: m.registro_leitura,
          texto: String(m.conteudo ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1500),
        })),
        resposta: lista.length ? null : input.todas === true ? 'Caixa de entrada vazia.' : 'Nenhuma mensagem não lida.',
      };
    },
  },
  {
    name: 'buscar_servidor',
    title: 'Buscar professor ou técnico',
    description: 'Procura um servidor do IFRN (professor, técnico, estagiário) pelo nome, em todos os campi, e devolve cargo, campus e setor.',
    inputSchema: {
      type: 'object',
      properties: { nome: { type: 'string', minLength: 3, description: 'Nome ou parte do nome.' } },
      required: ['nome'],
      additionalProperties: false,
    },
    run: async (conta, input) => {
      const nome = String(input.nome ?? '').trim().slice(0, 80);
      if (nome.length < 3) throw new Error('Informe pelo menos 3 letras do nome.');
      const { total, lista } = await conta.buscarServidores(nome);
      return {
        total,
        servidores: lista.slice(0, 10).map((s) => ({
          nome: titleCase(s.nome), cargo: s.cargo, categoria: s.categoria, campus: s.campus, setor: s.setor_suap,
          area: /^(-|none)?$/i.test(s.disciplina_ingresso ?? '') ? null : s.disciplina_ingresso,
          pagina: `${SITE}/servidores/${encodeURIComponent(s.matricula)}`,
        })),
      };
    },
  },
];
