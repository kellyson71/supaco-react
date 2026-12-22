// Modo zueira: decide se dá para faltar uma aula pesando vários fatores e responde com frase e meme.
import { currentAverage, PASS, stageProgress } from './grades';
import { presenceByDay, streaks } from './semester';
import type { Task } from './classroom';
import { classesOn, nowMin, toMin, WEEKDAYS, type ClassItem } from './schedule';
import { daysBetween, isoDay, parseDay } from './dates';
import { aulaMatchesSubject, cleanName, type Aula, type Avaliacao, type Calendario, type Parcial, type Subject } from './suap';

export const memeSrc = (id: string) => `/memes/${id}.webp`;

/** Todos os memes, com o texto que já está na imagem (só para leitor de tela). */
export const MEMES: Record<string, string> = {
  'falte-aula-filho': 'falte aula filho', 'falte-meu-filho': 'falte meu filho', 'falte-amanha': 'falte amanhã',
  caralho: 'caralho', 'senhor-cinema': 'puta que pariu, senhor cinema', 'fim-nao-esta-proximo': 'o fim não está próximo',
  'fim-esta-proximo': 'o fim está próximo', reflita: 'reflita', 'alem-do-infinito': 'você foi além do infinito, bro',
  arrogante: 'arrogante', 'nao-sobrou-nada': 'não sobrou nada', 'baixo-em-disposicao': 'baixo em disposição', 'to-cansado-pai': 'to cansado, pai',
  'como-vamos-contar-pra-ele': 'como vamos contar pra ele', 'como-vou-me-adaptar': 'como vou me adaptar a essa merda',
  'calma-meu-patrao': 'calma meu patrão', tragico: 'trágico', 'e-os-guri': 'é os guri, não adianta',
  'probabilidade-fe': '1% de probabilidade, 99% de fé', 'bom-argumento': 'bom argumento, mas não muda', 'vai-se-atrever': 'vai se atrever?',
  'homem-de-fe': 'homem de fé', 'evento-canonico': 'é o evento canônico, não tem jeito', 'chega-acabou-a-graca': 'chega, acabou a graça',
  'quem-nao-arrisca': 'quem não arrisca não petisca', 'nao-ha-razoes-pra-sorrir': 'não há razões pra sorrir', 'eu-faria-esse-acordo': 'eu faria esse acordo',
};

/** Memes com palavrão escrito na imagem: dá para desligar em Aparência. */
const PALAVRAO = ['caralho', 'senhor-cinema', 'como-vou-me-adaptar'];
/** O gosto da pessoa: o que ela favoritou, o que achou sem graça e se aceita palavrão. */
export type Gosto = { amei: string[]; nao: string[]; palavrao: boolean };

/** Tira o que a pessoa não quer ver e traz as favoritas para a frente. Se não sobrar nada, só o palavrão continua fora. */
export function aGosto(ids: string[], g?: Gosto): string[] {
  if (!g) return ids;
  const limpos = g.palavrao ? ids : ids.filter((id) => !PALAVRAO.includes(id));
  const ok = limpos.filter((id) => !g.nao.includes(id));
  const lista = ok.length ? ok : limpos.length ? limpos : ['reflita'];
  return [...lista.filter((id) => g.amei.includes(id)), ...lista.filter((id) => !g.amei.includes(id))];
}

export const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const plural = (v: number, one: string, many: string) => `${v} ${v === 1 ? one : many}`;

// ---------- Próximas aulas ----------

export type Target = { item: ClassItem; subject: Subject; date: string; when: string; daysAhead: number };

/** As próximas aulas que ainda não começaram, de hoje em diante. */
export function upcoming(subjects: Subject[], now: Date, holiday?: boolean, max = 4): Target[] {
  const out: Target[] = [];
  const mm = nowMin(now);
  for (let i = 0; i <= 7 && out.length < max; i++) {
    const d = new Date(now); d.setDate(d.getDate() + i);
    if (i === 0 && holiday) continue;
    for (const item of classesOn(subjects, d.getDay())) {
      if (i === 0 && toMin(item.start) <= mm) continue;
      const subject = subjects.find((s) => s.code === item.code);
      if (subject && out.length < max) out.push({ item, subject, date: isoDay(d), when: i === 0 ? 'hoje' : i === 1 ? 'amanhã' : WEEKDAYS[d.getDay()].toLowerCase(), daysAhead: i });
    }
  }
  return out;
}

export type DayGroup = { date: string; when: string; targets: Target[] };

/** Os próximos dias com aula (o primeiro só com o que ainda não começou), cada um com suas aulas. */
export function dayGroups(subjects: Subject[], now: Date, holiday?: boolean, max = 6): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const t of upcoming(subjects, now, holiday, 60)) {
    const g = groups[groups.length - 1];
    if (g && g.date === t.date) g.targets.push(t);
    else if (groups.length < max) groups.push({ date: t.date, when: t.when, targets: [t] });
  }
  return groups;
}

/** As aulas que faltam no primeiro dia que ainda tem aula (hoje, ou o próximo dia letivo). */
export function dayTargets(subjects: Subject[], now: Date, holiday?: boolean): Target[] {
  const all = upcoming(subjects, now, holiday, 12);
  return all.filter((t) => t.date === all[0]?.date);
}

// ---------- Decisão ----------

export type Verdict = 'pode' | 'depende' | 'melhor-nao' | 'zerou' | 'estourou';

/** Cada coisa que pesa na decisão. */
export type Reason =
  | 'folga' | 'sobra' | 'reta-final' | 'nota-boa' | 'cansado' | 'precisa-pouco' | 'aula-unica' | 'cedo' | 'sextou' | 'prof-relaxado'
  | 'comeco' | 'sem-nota' | 'nota-baixa' | 'prova' | 'limite' | 'gastando-rapido' | 'duas-seguidas' | 'cara'
  | 'precisa' | 'tarefa' | 'vicio' | 'sequencia'
  | 'zerou' | 'estourou';

export type Factor = { reason: Reason; weight: number; label: string };

export type Facts = {
  left: number; after: number; cost: number; used: number; limit: number;
  /** Quanto do semestre já passou (0 a 1) e quantas semanas faltam; null sem calendário. */
  progress: number | null; weeksLeft: number | null;
  /** Aulas da matéria que ainda vão acontecer. */
  remaining: number;
  avg: number | null; hasGrades: boolean;
  examIn: number | null;
  dayLessons: number;
  name: string;
  /** Nota que falta na próxima avaliação da etapa, e qual é ela. */
  need: number | null; needSigla: string;
  task: string;
  start: string;
  /** "segundas", "terças"... e quanto das aulas desse dia da semana a pessoa já faltou. */
  weekday: string; weekdayPct: number;
  /** Aulas que o professor lançou, contra as que o horário previa até hoje. */
  profDone: number; profExpected: number;
  streak: number;
};

export type Decision = { target: Target; verdict: Verdict; factors: Factor[]; main: Reason; facts: Facts; score: number };

export type Ctx = {
  subjects: Subject[]; now: Date; aulas?: Aula[]; cal?: Calendario | null; avaliacoes?: Avaliacao[];
  parciais?: Record<string, Parcial[]>; tasks?: Task[];
};

const WEEKDAY_PLURAL = ['domingos', 'segundas', 'terças', 'quartas', 'quintas', 'sextas', 'sábados'];
const flat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function decide(target: Target, { subjects, now, aulas, cal, avaliacoes, parciais, tasks }: Ctx): Decision {
  const s = target.subject;
  const cost = target.item.lessons;
  const left = s.limit - s.absences;
  const after = left - cost;
  const day0 = parseDay(target.date) ?? now;
  const dow = day0.getDay();

  const start = parseDay(cal?.data_inicio), end = parseDay(cal?.data_fim);
  const total = start && end ? daysBetween(start, end) : 0;
  const progress = total > 0 ? Math.max(0, Math.min(1, daysBetween(start!, now) / total)) : null;
  const weeksLeft = end ? Math.max(0, Math.ceil(daysBetween(now, end) / 7)) : null;
  const remaining = Math.max(0, s.workload - s.workloadDone);

  // Etapa fechada vale mais; sem ela, a média das avaliações já lançadas (A1, A2...) dá a noção
  const closed = s.grades.some((g) => g !== null) || s.finalAverage !== null;
  const stage = stageProgress(parciais?.[s.code]);
  const partial = (parciais?.[s.code] ?? []).map((x) => x.nota).filter((x): x is number => x !== null);
  const hasGrades = closed || partial.length > 0;
  const avg = closed ? currentAverage(s) : partial.length ? partial.reduce((a, b) => a + b, 0) / partial.length : null;
  const avgLabel = closed && !(s.partial?.some(Boolean)) ? 'média' : 'parcial';

  const examIn = (avaliacoes ?? [])
    .filter((a) => a.data && ((s.sigla && a.diario?.includes(s.sigla)) || cleanName(a.diario || '').toLowerCase() === s.name.toLowerCase()))
    .map((a) => daysBetween(day0, parseDay(a.data)!))
    .filter((d) => d >= 0 && d <= 7)
    .sort((a, b) => a - b)[0] ?? null;

  const mine = (aulas ?? []).filter((a) => aulaMatchesSubject(a, s)).sort((a, b) => b.data.localeCompare(a.data));
  const missedLast = !!mine[0] && mine[0].faltas > 0;
  const dayClasses = classesOn(subjects, dow);
  const dayLessons = dayClasses.reduce((n, c) => n + c.lessons, 0);

  // Tarefa do Classroom da matéria vencendo no dia da aula
  const name = flat(s.name);
  const task = (tasks ?? []).find((t) => t.due && isoDay(new Date(t.due)) === target.date && (flat(t.course).includes(name) || name.includes(flat(t.course))))?.title ?? '';

  // Seu histórico nesse dia da semana, em todas as matérias
  const sameDow = (aulas ?? []).filter((a) => parseDay(a.data)?.getDay() === dow);
  const dowLessons = sameDow.reduce((n, a) => n + a.qtd_aulas, 0);
  const weekdayPct = dowLessons ? sameDow.reduce((n, a) => n + a.faltas, 0) / dowLessons : 0;
  const dowDays = new Set(sameDow.map((a) => a.data)).size;

  // Quantas aulas o professor lançou, contra as que o horário previa do começo do semestre até ontem
  let profExpected = 0;
  if (start) {
    const days = new Set(s.slots.map((sl) => sl.day));
    for (const d = new Date(start); isoDay(d) < isoDay(now); d.setDate(d.getDate() + 1)) if (days.has(d.getDay())) profExpected++;
  }
  const profDone = new Set(mine.map((a) => a.data)).size;

  const streak = aulas ? streaks(presenceByDay(aulas)).current : 0;

  const facts: Facts = {
    left, after, cost, used: s.absences, limit: s.limit, progress, weeksLeft, remaining, avg, hasGrades, examIn, dayLessons, name: s.name,
    need: stage?.needed ?? null, needSigla: stage?.soma && stage.pending.length > 1 ? stage.pending.map((x) => x.sigla).join(' + ') : stage?.next ?? 'próxima', task, start: target.item.start,
    weekday: WEEKDAY_PLURAL[dow], weekdayPct, profDone, profExpected, streak,
  };
  const factors: Factor[] = [];
  const add = (reason: Reason, weight: number, label: string) => factors.push({ reason, weight, label });

  if (left < 0) {
    add('estourou', -10, `${plural(-left, 'falta', 'faltas')} além do limite`);
    return { target, verdict: 'estourou', factors, main: 'estourou', facts, score: -10 };
  }
  if (after < 0) {
    add('zerou', -10, left === 0 ? 'nenhuma falta sobrando' : `sobra ${left}, essa custa ${cost}`);
    return { target, verdict: 'zerou', factors, main: 'zerou', facts, score: -10 };
  }

  const usedPct = s.limit > 0 ? s.absences / s.limit : 0;

  // Contra faltar
  if (after <= 2) add('limite', -3, `sobraria ${plural(after, 'falta', 'faltas')}`);
  if (examIn !== null) add('prova', -3, examIn === 0 ? 'avaliação no mesmo dia' : `avaliação em ${plural(examIn, 'dia', 'dias')}`);
  if (stage?.needed != null && stage.needed > 70) add('precisa', -2, `precisa de ${stage.needed} na ${facts.needSigla}`);
  if (avg !== null && avg < PASS) add('nota-baixa', -2, `${avgLabel} ${Math.round(avg)}`);
  if (progress !== null && usedPct - progress > 0.2 && s.absences > 0) add('gastando-rapido', -2, `${Math.round(usedPct * 100)}% das faltas em ${Math.round(progress * 100)}% do semestre`);
  if (task) add('tarefa', -1, 'tarefa do Classroom para o dia');
  if (missedLast) add('duas-seguidas', -1, 'faltou a última aula');
  if (cost >= 3) add('cara', -1, `custa ${cost} faltas de uma vez`);
  if (dowDays >= 3 && weekdayPct >= 0.4) add('vicio', -1, `faltou ${Math.round(weekdayPct * 100)}% das ${facts.weekday}`);
  if (streak >= 5) add('sequencia', -1, `${streak} dias seguidos sem faltar`);
  if (progress !== null && progress < 0.25) add('comeco', -1, `começo do semestre (${Math.round(progress * 100)}%)`);
  // Não ter nota é normal em boa parte do semestre: só informa, não muda o veredito
  if (!hasGrades) add('sem-nota', 0, 'sem nota lançada');

  // A favor
  if (left >= remaining && remaining > 0) add('sobra', 3, `${left} faltas para ${plural(remaining, 'aula restante', 'aulas restantes')}`);
  if (progress !== null && progress > 0.8 && after >= 3) add('reta-final', 2, weeksLeft !== null ? `${plural(weeksLeft, 'semana', 'semanas')} para acabar` : 'fim do semestre');
  if (after >= 6) add('folga', 2, `${left} faltas sobrando`);
  else if (after >= 3) add('folga', 1, `${left} faltas sobrando`);
  if (stage?.needed != null && stage.needed <= 30) add('precisa-pouco', 1, stage.needed === 0 ? `etapa já garantida em ${PASS}` : `só precisa de ${stage.needed} na ${facts.needSigla}`);
  if (avg !== null && avg >= 80) add('nota-boa', 1, `${avgLabel} ${Math.round(avg)}`);
  if (dayClasses.length === 1) add('aula-unica', 1, 'única aula do dia');
  if (dayLessons >= 5) add('cansado', 1, `${dayLessons} aulas no dia`);
  if (toMin(target.item.start) <= 7 * 60 + 45) add('cedo', 1, `aula às ${target.item.start}`);
  if (dow === 5 && dayClasses[dayClasses.length - 1]?.start === target.item.start && toMin(target.item.start) >= 15 * 60) add('sextou', 1, 'última aula de sexta');
  // Só vale com histórico de verdade: matéria sem nenhuma aula lançada não diz nada sobre o professor
  if (profExpected >= 4 && profDone >= 2 && profDone / profExpected < 0.6) add('prof-relaxado', 1, `professor lançou ${profDone} de ${profExpected} aulas`);

  const score = factors.reduce((n, f) => n + f.weight, 0);
  const verdict: Verdict = score >= 1 ? 'pode' : score >= -2 ? 'depende' : 'melhor-nao';

  // O motivo principal é o que mais pesa na direção do veredito
  const pro = factors.filter((f) => f.weight > 0).sort((a, b) => b.weight - a.weight);
  const con = factors.filter((f) => f.weight < 0).sort((a, b) => a.weight - b.weight);
  const main = (verdict === 'pode' ? pro[0] : con[0] ?? pro[0])?.reason ?? 'folga';
  // No "pode", se o que mais chama atenção é um porém, ele vira o assunto ("pode, mas...")
  const caveat = verdict === 'pode' && con[0] && con[0].weight <= -1 && (pro[0]?.reason === 'folga') ? con[0].reason : null;

  factors.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
  return { target, verdict, factors, main: caveat ?? main, facts, score };
}

// ---------- O dia inteiro ----------

const RANK: Record<Verdict, number> = { estourou: 0, zerou: 1, 'melhor-nao': 2, depende: 3, pode: 4 };

export type DayDecision = { decisions: Decision[]; verdict: Verdict; /** A aula que define o veredito do dia. */ pivot: Decision; lessons: number };

/** Faltar todas as aulas que restam no dia: vale o pior caso entre elas. */
export function decideDay(targets: Target[], ctx: Ctx): DayDecision | null {
  if (!targets.length) return null;
  const decisions = targets.map((t) => decide(t, ctx));
  const worst = [...decisions].sort((a, b) => RANK[a.verdict] - RANK[b.verdict] || a.score - b.score)[0];
  // Dia todo liberado: a frase fica com a aula que tem o motivo menos óbvio
  const pivot = worst.verdict === 'pode' ? decisions.find((d) => d.main !== 'folga') ?? worst : worst;
  return { decisions, verdict: worst.verdict, pivot, lessons: targets.reduce((n, t) => n + t.item.lessons, 0) };
}

// ---------- Frases e memes ----------

type Line = (f: Facts) => string;
const pct = (v: number | null) => Math.round((v ?? 0) * 100);
const em = (d: number | null) => (d === 0 ? 'no mesmo dia' : d === 1 ? 'no dia seguinte' : `em ${d} dias`);

const LINES: Record<Reason, Line[]> = {
  folga: [
    (f) => `${f.left} faltas livres. isso é praticamente um plano de férias`,
    () => 'pode. se perguntarem, você tava com dor de barriga. é sempre dor de barriga',
    () => 'falta. mas pelo menos dorme, não vai ficar no celular até a hora que a aula acabaria',
    (f) => `pode. ${f.left} faltas sobrando, tá rico`,
    () => 'falta aí. ninguém vai notar, nem você notava quando ia',
    () => 'a cama venceu por w.o.',
    (f) => `${f.left} faltas no bolso. dinheiro parado não rende`,
    () => 'vai na fé. a fé de que o professor não passa nada importante hoje',
    () => 'pode faltar sim. eu não vi nada',
  ],
  sobra: [
    (f) => `${f.left} faltas e só ${f.remaining} aulas. você zerou o jogo e ainda tá andando pelo mapa`,
    (f) => `restam ${f.remaining} aulas e você tem ${f.left} faltas. dá pra sumir até o fim. não tô recomendando, tô informando`,
    (f) => `${f.left} faltas pra ${f.remaining} aulas. matematicamente você já pode ir embora`,
    () => 'dá pra faltar o resto do semestre e ainda passar por frequência. o sistema tem falhas',
  ],
  'reta-final': [
    () => 'as faltas vencem junto com o semestre, igual iogurte. consome',
    () => 'falta não acumula pro semestre que vem. gasta',
    (f) => `${plural(f.weeksLeft ?? 0, 'semana', 'semanas')} pro fim e ${f.left} faltas sobrando. vai levar pra onde?`,
    () => 'fim de semestre com falta sobrando. ir pra aula é quase desperdício',
  ],
  'nota-boa': [
    (f) => `média ${Math.round(f.avg!)}. a turma agradece se você faltar, sobe a autoestima geral`,
    (f) => `média ${Math.round(f.avg!)} e falta sobrando. vai faltar por esporte`,
    (f) => `com média ${Math.round(f.avg!)} você vai pra aula fazer o quê, humilhar?`,
    (f) => `média ${Math.round(f.avg!)}. pode faltar, o professor até descansa`,
  ],
  cansado: [
    (f) => `${f.dayLessons} aulas hoje. tem gente que cumpre pena menor`,
    (f) => `${f.dayLessons} aulas no dia. uma a menos é autocuidado`,
    (f) => `${f.dayLessons} aulas no mesmo dia. faltar uma é questão de saúde pública`,
    (f) => `${f.dayLessons} aulas. quem montou esse horário te odeia, revida`,
  ],
  comeco: [
    (f) => `pode, mas o semestre tá em ${pct(f.progress)}%. vai queimar falta agora?`,
    () => 'dá. só lembra que no fim do semestre você vai querer essas faltas de volta',
    (f) => `${pct(f.progress)}% do semestre e já querendo faltar. respeito, mas guarda umas`,
    () => 'pode. mas falta no começo é igual gastar o décimo terceiro em janeiro',
  ],
  'sem-nota': [
    () => 'nem tem nota ainda. você não sabe se é gênio ou se tá ferrado. descobre antes de faltar',
    () => 'sem nota lançada. faltar agora é jogar sem ver o placar',
    () => 'pode, mas sem nota nenhuma você tá apostando no escuro',
  ],
  'nota-baixa': [
    (f) => `média ${Math.round(f.avg!)}. sua cama te apoia, mas ela não corrige prova`,
    (f) => `média ${Math.round(f.avg!)}. você não tá em posição de faltar, tá em posição de sentar na frente`,
    (f) => `com ${Math.round(f.avg!)} de média, essa aula é o que te separa da prova final`,
    (f) => `falta até sobra. o que não sobra é nota: média ${Math.round(f.avg!)}`,
    (f) => `média ${Math.round(f.avg!)} e querendo faltar. a audácia`,
  ],
  prova: [
    (f) => `avaliação ${em(f.examIn)}. é hoje que ele fala "prestem atenção nisso aqui"`,
    (f) => `tem avaliação ${em(f.examIn)}. se faltar, a revisão vai ser na base da oração`,
    (f) => `avaliação ${em(f.examIn)}. vai que o professor solta um "isso cai"`,
    (f) => `avaliação ${em(f.examIn)} e você pensando em faltar. corajoso`,
  ],
  limite: [
    (f) => `dá, e sobra ${f.after}. a partir daí qualquer gripe é reprovação`,
    (f) => (f.after === 0 ? 'se faltar essa, zera. última ficha do fliperama' : `falta essa e sobra ${f.after}. vida no fio da navalha`),
    (f) => `falta e fica com ${f.after}. depois não vem chorar`,
    (f) => `sobra ${f.after} se faltar. o você do futuro vai te odiar`,
    (f) => `tecnicamente dá. sobra ${f.after}. eu só trabalho aqui`,
  ],
  'gastando-rapido': [
    (f) => `${pct(f.limit ? f.used / f.limit : 0)}% das faltas em ${pct(f.progress)}% do semestre. nesse ritmo não chega no fim`,
    () => 'tá gastando falta igual salário no dia 5',
    (f) => `${f.used} faltas com ${pct(f.progress)}% do semestre. calma, não é corrida`,
  ],
  'duas-seguidas': [
    () => 'faltou a última. já tem gente sentando na sua cadeira',
    () => 'faltou a última também. duas seguidas já é sumiço',
    () => 'você faltou a última. mais uma e o professor acha que você trancou',
    () => 'segunda falta seguida. a turma já tá fazendo bolão se você volta',
  ],
  cara: [
    (f) => `essa custa ${f.cost} faltas de uma vez. cara, hein`,
    (f) => `${f.cost} aulas seguidas, ${f.cost} faltas numa tacada. pensa`,
  ],
  precisa: [
    (f) => `precisa de ${f.need} na ${f.needSigla}. o colega que te passa cola também faltou`,
    (f) => `precisa de ${f.need} na ${f.needSigla} pra fechar ${PASS}. e quer faltar. ousado`,
    (f) => `tá precisando de ${f.need} na ${f.needSigla}. a aula é meio que o tutorial`,
    (f) => `${f.need} na ${f.needSigla} não vem de graça. vai pra aula`,
  ],
  'precisa-pouco': [
    (f) => (f.need === 0 ? `a etapa já fechou em ${PASS} sem a próxima prova. pode sumir` : `só precisa de ${f.need} na ${f.needSigla}. dá pra tirar isso dormindo, então dorme`),
    (f) => (f.need === 0 ? `nem precisa da ${f.needSigla} pra passar na etapa. vai pra aula fazer o quê` : `faltam ${f.need} pontos na ${f.needSigla} pra fechar a etapa. tá ganho, pode sumir`),
  ],
  tarefa: [
    () => 'tem tarefa do classroom pra esse dia. faltar e não entregar é combo',
    (f) => `"${f.task}" vence nesse dia. só avisando`,
  ],
  'aula-unica': [
    () => 'uma aula só. você gasta mais tempo procurando a meia',
    () => 'única aula do dia. vai sair de casa só pra isso?',
    () => 'uma aula só. a passagem custa mais que o aprendizado',
    () => 'se arrumar todo pra uma aula. pensa na logística',
  ],
  cedo: [
    (f) => `${f.start}. nessa hora nem o professor sabe a matéria`,
    (f) => `aula às ${f.start}. isso nem deveria ser legal`,
    (f) => `${f.start} da manhã. seu corpo vai, sua alma fica na cama`,
  ],
  sextou: [
    () => 'sexta-feira. a chamada vai ser você e o ventilador',
    () => 'última de sexta. o professor também não quer estar lá',
    () => 'sexta nesse horário. a sala vai estar vazia de qualquer jeito',
  ],
  vicio: [
    (f) => `você já faltou ${Math.round(f.weekdayPct * 100)}% das ${f.weekday}. virou tradição`,
    (f) => `pelo histórico, ${f.weekday} é seu dia oficial de faltar. só registrando`,
  ],
  'prof-relaxado': [
    (f) => `o professor só lançou ${f.profDone} de ${f.profExpected} aulas. se nem ele registra, quem sou eu`,
    () => 'esse professor lança chamada quando lembra. arrisca',
  ],
  sequencia: [
    (f) => `${f.streak} dias seguidos sem faltar. vai quebrar isso agora?`,
    (f) => `sequência de ${f.streak} dias. o duolingo ficaria orgulhoso. não estraga`,
  ],
  zerou: [
    () => 'não. nem atestado de óbito resolve, teriam que lançar no suap',
    () => 'suas faltas acabaram antes do semestre. gestão de recursos: insuficiente',
    () => 'não. senta lá. presença agora é igual boleto: obrigatória',
    () => 'acabou o crédito. se faltar reprova e eu vou rir',
    () => 'zero faltas sobrando. gastou tudo, agora aguenta',
    (f) => `nem pensa. ${f.name} já te deu todas as chances que tinha`,
  ],
  estourou: [
    (f) => `${plural(-f.left, 'falta', 'faltas')} acima. o professor já fala de você no passado`,
    (f) => `${plural(-f.left, 'falta', 'faltas')} além do limite. speedrun de reprovação any%`,
    () => 'você já passou do limite. tá indo por esporte agora',
    (f) => `limite? ficou ${-f.left} pra trás. vai lá ver se o professor esquece`,
  ],
};

const REASON_MEMES: Record<Reason, string[]> = {
  folga: ['falte-aula-filho', 'falte-meu-filho', 'eu-faria-esse-acordo', 'quem-nao-arrisca'],
  sobra: ['falte-meu-filho', 'baixo-em-disposicao', 'eu-faria-esse-acordo', 'falte-aula-filho'],
  'reta-final': ['fim-esta-proximo', 'falte-aula-filho', 'eu-faria-esse-acordo'],
  'nota-boa': ['arrogante', 'eu-faria-esse-acordo'],
  cansado: ['to-cansado-pai', 'baixo-em-disposicao', 'como-vou-me-adaptar'],
  'precisa-pouco': ['arrogante', 'falte-meu-filho', 'eu-faria-esse-acordo'],
  'aula-unica': ['baixo-em-disposicao', 'falte-aula-filho', 'eu-faria-esse-acordo'],
  cedo: ['to-cansado-pai', 'como-vou-me-adaptar', 'nao-ha-razoes-pra-sorrir', 'baixo-em-disposicao'],
  sextou: ['falte-meu-filho', 'baixo-em-disposicao', 'quem-nao-arrisca'],
  'prof-relaxado': ['falte-aula-filho', 'falte-meu-filho', 'quem-nao-arrisca'],
  comeco: ['fim-nao-esta-proximo', 'calma-meu-patrao', 'como-vou-me-adaptar', 'reflita'],
  'sem-nota': ['calma-meu-patrao', 'quem-nao-arrisca', 'fim-nao-esta-proximo'],
  'nota-baixa': ['tragico', 'e-os-guri', 'senhor-cinema', 'nao-ha-razoes-pra-sorrir', 'caralho'],
  prova: ['vai-se-atrever', 'bom-argumento', 'evento-canonico', 'homem-de-fe', 'senhor-cinema'],
  limite: ['probabilidade-fe', 'vai-se-atrever', 'homem-de-fe', 'reflita', 'quem-nao-arrisca'],
  'gastando-rapido': ['calma-meu-patrao', 'como-vamos-contar-pra-ele', 'caralho', 'chega-acabou-a-graca'],
  'duas-seguidas': ['calma-meu-patrao', 'vai-se-atrever', 'chega-acabou-a-graca', 'reflita'],
  cara: ['vai-se-atrever', 'reflita', 'senhor-cinema'],
  precisa: ['e-os-guri', 'probabilidade-fe', 'homem-de-fe', 'senhor-cinema', 'reflita'],
  tarefa: ['bom-argumento', 'evento-canonico', 'vai-se-atrever'],
  vicio: ['calma-meu-patrao', 'tragico', 'caralho', 'reflita'],
  sequencia: ['vai-se-atrever', 'arrogante', 'reflita'],
  zerou: ['nao-sobrou-nada', 'bom-argumento', 'e-os-guri', 'evento-canonico', 'chega-acabou-a-graca', 'como-vamos-contar-pra-ele'],
  estourou: ['alem-do-infinito', 'como-vamos-contar-pra-ele', 'tragico', 'e-os-guri', 'nao-ha-razoes-pra-sorrir', 'chega-acabou-a-graca'],
};

// ---------- Depuração: ver qualquer situação ----------

/** Dados de exemplo para renderizar as frases fora de uma decisão real. */
export const SAMPLE: Facts = {
  left: 12, after: 10, cost: 2, used: 8, limit: 20, progress: 0.4, weeksLeft: 9, remaining: 36, avg: 72, hasGrades: true, examIn: 2,
  dayLessons: 6, name: 'Estrutura de Dados', need: 20, needSigla: 'A3', task: 'Lista 4', start: '07:00', weekday: 'segundas', weekdayPct: 0.5,
  profDone: 5, profExpected: 11, streak: 9,
};

export const REASONS = Object.keys(REASON_MEMES) as Reason[];
/** Todas as frases de um motivo, já preenchidas com os dados de exemplo. */
export const linesFor = (r: Reason, f: Facts = SAMPLE) => LINES[r].map((fn) => fn(f));
export const memesFor = (r: Reason) => REASON_MEMES[r];
const PRO: Reason[] = ['folga', 'sobra', 'reta-final', 'nota-boa', 'cansado', 'precisa-pouco', 'aula-unica', 'cedo', 'sextou', 'prof-relaxado'];
/** Veredito que normalmente acompanha um motivo (para colorir a prévia). */
export const verdictOf = (r: Reason): Verdict => (r === 'zerou' || r === 'estourou' ? r : PRO.includes(r) ? 'pode' : 'depende');

/** Memes que combinam com o clima do veredito, para variar quando o motivo tem poucos. */
const MOOD: Record<Verdict, string[]> = {
  pode: ['falte-aula-filho', 'falte-meu-filho', 'baixo-em-disposicao', 'to-cansado-pai', 'arrogante', 'eu-faria-esse-acordo', 'quem-nao-arrisca'],
  depende: ['reflita', 'senhor-cinema', 'caralho', 'calma-meu-patrao', 'vai-se-atrever', 'probabilidade-fe', 'homem-de-fe', 'quem-nao-arrisca'],
  'melhor-nao': ['reflita', 'senhor-cinema', 'caralho', 'nao-sobrou-nada', 'e-os-guri', 'bom-argumento', 'tragico', 'evento-canonico', 'chega-acabou-a-graca'],
  zerou: ['nao-sobrou-nada', 'alem-do-infinito', 'caralho', 'senhor-cinema', 'bom-argumento', 'e-os-guri', 'como-vamos-contar-pra-ele', 'evento-canonico', 'chega-acabou-a-graca'],
  estourou: ['alem-do-infinito', 'nao-sobrou-nada', 'caralho', 'senhor-cinema', 'como-vamos-contar-pra-ele', 'tragico', 'e-os-guri', 'nao-ha-razoes-pra-sorrir', 'chega-acabou-a-graca'],
};

/** Memes possíveis para um motivo: os dele primeiro, depois os do clima do veredito. */
export function memePool(reason: Reason, verdict: Verdict, tomorrow = false): string[] {
  const list = [...REASON_MEMES[reason], ...MOOD[verdict]];
  if (tomorrow && verdict === 'pode') list.unshift('falte-amanha');
  return [...new Set(list)];
}

/** Primeira opção a partir de `start` que não está em `avoid` (a lista de vistas vai da mais recente à mais antiga). */
export function pickFresh<T>(list: T[], start: number, avoid: T[] = []): T {
  for (let i = 0; i < list.length; i++) {
    const c = list[(start + i) % list.length];
    if (!avoid.includes(c)) return c;
  }
  // Todas já saíram: volta à que saiu há mais tempo (a mais recente fica de fora)
  return [...list].sort((a, b) => avoid.indexOf(b) - avoid.indexOf(a))[0];
}

/** O que já apareceu: o que sair agora evita repetir. */
export type Seen = { memes: string[]; lines: string[] };

/** Embaralha bem um número: sem isso, dias e códigos próximos caem sempre nas mesmas posições. */
export const mix = (n: number) => {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
};

/** Frase e meme da decisão. `roll` troca por outra opção (botão "outra"), fugindo das já vistas. */
export function say(d: Decision, now: Date, roll = 0, seen: Seen = { memes: [], lines: [] }, reason: Reason = d.main, facts: Facts = d.facts, verdict: Verdict = d.verdict, gosto?: Gosto): { line: string; meme: string } {
  const day = Math.floor(now.getTime() / 86_400_000);
  const lines = linesFor(reason, facts);
  const tomorrow = d.target.daysAhead === 1 && (reason === 'folga' || reason === 'sobra');
  const pool = aGosto(memePool(reason, verdict, tomorrow), gosto);
  // A primeira escolha fica entre os memes do próprio motivo; ao trocar, o resto do clima entra
  const own = Math.min(pool.length, REASON_MEMES[reason].length + (tomorrow && verdict === 'pode' ? 1 : 0));
  const h = mix(day * 7919 + hash(d.target.subject.code + reason) + roll * 104729);
  return { line: pickFresh(lines, mix(h + 1) % lines.length, seen.lines), meme: pickFresh(pool, h % Math.max(1, own), seen.memes) };
}

// ---------- Resposta ao que a pessoa decidiu ----------

export type Choice = 'faltar' | 'aula';

const REPLIES: Record<Choice, Record<'pode' | 'depende' | 'nao', string[]>> = {
  faltar: {
    pode: ['fechado. põe o celular no silencioso e some', 'boa. descansa, guerreiro', 'decisão tomada, sem culpa', 'anotado. a falta no suap vem depois, a paz vem agora'],
    depende: ['corajoso. depois a gente conversa', 'tá bom. sem julgamento (com julgamento)', 'você que sabe. eu avisei, tá no print'],
    nao: ['coragem não te falta. falta vai faltar', 'ok. vou deixando o meme da reprovação separado', 'respeito a ousadia. não a decisão'],
  },
  aula: {
    pode: ['vai mesmo podendo faltar. tem crush nessa turma, né', 'podia faltar e vai. exemplo de cidadão. chato, mas exemplo', 'aluno modelo. ninguém gosta, mas ok', 'vai lá. senta no fundo pelo menos'],
    depende: ['sábio. chato, mas sábio', 'escolha de adulto. parabéns, eu acho', 'boa. o você do futuro agradece'],
    nao: ['é o mínimo', 'não tinha escolha mesmo, mas valeu a atitude', 'isso. leva caderno dessa vez'],
  },
};

export function reply(choice: Choice, verdict: Verdict, salt: string): string {
  const key = verdict === 'pode' ? 'pode' : verdict === 'depende' ? 'depende' : 'nao';
  const list = REPLIES[choice][key];
  return list[hash(salt) % list.length];
}

// ---------- Plano guardado (o que a pessoa disse que ia fazer) ----------

const PLAN_KEY = 'supaco:plans';
export type Plans = Record<string, Choice>;
export const planKey = (t: Target) => `${t.subject.code}:${t.date}:${t.item.start}`;

export function loadPlans(): Plans {
  try {
    const all: Plans = JSON.parse(localStorage.getItem(PLAN_KEY) || '{}');
    const today = isoDay();
    // Planos de dias que já passaram não servem mais
    return Object.fromEntries(Object.entries(all).filter(([k]) => k.split(':')[1] >= today));
  } catch { return {}; }
}

export function savePlans(p: Plans) {
  try { localStorage.setItem(PLAN_KEY, JSON.stringify(p)); } catch { /* quota */ }
}
