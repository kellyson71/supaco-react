// Contas de aprovação: média para passar, prova final e limite de 25% de faltas. Os números vêm da instituição (lib/instituicao.ts).
import { onSessionChange } from './api';
import { inst } from './instituicao';
import type { Parcial, Subject } from './suap';

/** Média que aprova direto (60 no IFRN) e a mínima para ter direito à prova final (20 no IFRN). */
export let PASS = inst.passa;
export let FINAL_MIN = inst.minimoFinal;
onSessionChange(() => { PASS = inst.passa; FINAL_MIN = inst.minimoFinal; });

/** O mínimo para fazer as contas de nota: serve para uma matéria do boletim e para as calculadoras públicas. */
export type Graded = Pick<Subject, 'stages' | 'grades' | 'status' | 'average' | 'finalAverage' | 'finalExam'> & Pick<Partial<Subject>, 'partial'>;

/** Notas do boletim: a etapa estimada pelas parciais volta a contar como aberta. */
export const officialGrades = (s: Pick<Subject, 'grades'> & Pick<Partial<Subject>, 'partial'>) =>
  s.partial ? s.grades.map((g, i) => (s.partial![i] ? null : g)) : s.grades;

export const weightsFor = (stages: number) => inst.pesos(stages);

const weighted = (grades: number[], w: number[]) =>
  grades.reduce((s, g, i) => s + g * w[i], 0) / w.reduce((a, b) => a + b, 0);

export type GradeOutlook =
  | { kind: 'passed'; average: number }
  | { kind: 'failed'; average: number | null }
  | { kind: 'final'; average: number; needed: number | null }
  | { kind: 'needs'; needed: number; stagesLeft: number }
  | { kind: 'secured'; stagesLeft: number }
  | { kind: 'empty' };

/** Já saiu uma unidade abaixo do mínimo que a instituição exige em cada uma: a média sozinha não aprova mais. */
export const unidadeBaixa = (grades: (number | null)[]) => grades.some((g) => g !== null && g < inst.minimoUnidade);
/** Passa direto com estas notas? */
export const passaDireto = (media: number, grades: (number | null)[]) => media >= PASS && !unidadeBaixa(grades);

/** Nota mínima (igual em todas as etapas restantes) para passar direto, sem final. */
export function neededGrade(s: Pick<Subject, 'stages' | 'grades'>): { needed: number; stagesLeft: number } | null {
  const w = weightsFor(s.stages);
  const left = s.grades.map((g, i) => (g === null ? i : -1)).filter((i) => i >= 0);
  if (!left.length) return null;
  const total = w.reduce((a, b) => a + b, 0);
  const done = s.grades.reduce<number>((acc, g, i) => acc + (g ?? 0) * w[i], 0);
  const wLeft = left.reduce((acc, i) => acc + w[i], 0);
  // Com unidade baixa não há nota que aprove direto: passa de 100, como quando a média já não alcança
  if (unidadeBaixa(s.grades)) return { needed: 101, stagesLeft: left.length };
  return { needed: Math.max(inst.minimoUnidade, Math.ceil((PASS * total - done) / wLeft)), stagesLeft: left.length };
}

/** Menor nota na avaliação final que aprova. No IFRN, a MFD é a maior entre (MD+NAF)/2 e a média trocando uma etapa pela NAF. */
export function neededFinal(s: Pick<Subject, 'stages' | 'grades'>): number | null {
  const grades = s.grades.map((g) => g ?? 0);
  const w = weightsFor(s.stages);
  const md = weighted(grades, w);
  for (let naf = 0; naf <= 100; naf++) {
    if (inst.final(md, naf, () => Math.max(...grades.map((_, i) => weighted(grades.map((g, j) => (j === i ? naf : g)), w))))) return naf;
  }
  return null;
}

export function outlook(s: Graded): GradeOutlook {
  const status = s.status.toLowerCase();
  const avg = s.finalAverage ?? s.average;
  if (status.includes('aprovad')) return { kind: 'passed', average: avg ?? 0 };
  if (status.includes('reprovad')) return { kind: 'failed', average: avg };

  // A etapa ainda aberta não decide nada: o que falta é calculado sobre o boletim
  const grades = officialGrades(s);
  if (grades.every((g) => g === null) && !s.partial?.some(Boolean)) return { kind: 'empty' };

  const need = neededGrade({ stages: s.stages, grades });
  if (need) {
    return need.needed === 0 ? { kind: 'secured', stagesLeft: need.stagesLeft } : { kind: 'needs', ...need };
  }

  const md = s.average ?? weighted(grades as number[], weightsFor(s.stages));
  if (passaDireto(md, grades)) return { kind: 'passed', average: md };
  if (md < FINAL_MIN) return { kind: 'failed', average: md };
  return { kind: 'final', average: md, needed: s.finalExam !== null ? null : neededFinal({ stages: s.stages, grades }) };
}

/** Por que não dá mais para passar direto. */
export const porQueVaiParaAProva = (grades: (number | null)[], onde: string) => (unidadeBaixa(grades) ? `Uma unidade ficou abaixo de ${inst.minimoUnidade}` : `Nem com 100 ${onde} a média chega a ${PASS}`);

/** A situação da matéria em uma frase, para quem está cursando. */
export function outlookText(o: GradeOutlook, s: Pick<Subject, 'grades'> & Pick<Partial<Subject>, 'partial'>): string {
  switch (o.kind) {
    case 'passed': return `Aprovado com média ${Math.round(o.average)}.`;
    case 'failed': return o.average !== null && o.average < FINAL_MIN ? `Média abaixo de ${FINAL_MIN}: sem direito à ${inst.prova}.` : 'Reprovado nesta matéria.';
    case 'secured': return `Média ${PASS} garantida, mesmo tirando zero no que falta.`;
    case 'empty': return `Nenhuma nota lançada ainda. Para passar direto, a média precisa chegar a ${PASS}.`;
    case 'needs': {
      const which = o.stagesLeft === 1 ? `na N${officialGrades(s).findIndex((g) => g === null) + 1}` : `em cada uma das ${o.stagesLeft} etapas que faltam`;
      return o.needed > 100 ? `${porQueVaiParaAProva(s.grades, which)}: vai para a ${inst.prova}.` : `Você precisa de ${o.needed} ${which} para passar direto.`;
    }
    case 'final': return o.needed !== null ? `Média ${Math.round(o.average)}: ${inst.prova}, e precisa de ${o.needed} nela.` : `Média ${Math.round(o.average)}: ${inst.prova}.`;
  }
}

export type AbsenceLevel = 'safe' | 'caution' | 'critical' | 'over';

export function absenceLevel(s: Pick<Subject, 'limit' | 'absences'>): AbsenceLevel {
  if (!s.limit) return 'safe';
  const left = s.limit - s.absences;
  if (left < 0) return 'over';
  if (left <= 2) return 'critical';
  if (left <= Math.max(4, s.limit * 0.3)) return 'caution';
  return 'safe';
}

/** Média da matéria até agora: a oficial se existir, senão a ponderada só das etapas já lançadas. */
export function currentAverage(s: Graded): number | null {
  const official = s.finalAverage ?? s.average;
  if (official !== null) return official;
  const w = weightsFor(s.stages);
  let sum = 0, wsum = 0;
  s.grades.forEach((g, i) => { if (g !== null) { sum += g * w[i]; wsum += w[i]; } });
  return wsum ? sum / wsum : null;
}

/** Média geral (ponderada por carga horária) usando a média atual de cada matéria. */
export function overallAverage(subjects: Subject[]) {
  const items = subjects.map((s) => ({ avg: currentAverage(s), w: s.workload || 1 })).filter((x) => x.avg !== null);
  if (!items.length) return null;
  return items.reduce((a, x) => a + x.avg! * x.w, 0) / items.reduce((a, x) => a + x.w, 0);
}

/** Etapa em andamento deduzida pelo boletim (primeira etapa ainda sem nota na maioria das matérias). */
export function stageFromGrades(subjects: Subject[]): number | null {
  const counts = new Map<number, number>();
  subjects.forEach((s) => {
    const idx = s.grades.findIndex((g) => g === null);
    if (idx >= 0) counts.set(idx + 1, (counts.get(idx + 1) ?? 0) + 1);
  });
  if (!counts.size) return null;
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
}

export const gradeTone = (g: number | null) =>
  g === null ? 'text-on-surface-variant' : g >= PASS ? 'text-on-surface' : g >= FINAL_MIN ? 'text-warning' : 'text-error';

// ---------- Notas parciais (avaliações dentro da etapa) ----------

/** Etapa 5 no SUAP é a avaliação final: não entra nas contas das etapas. */
const isStage = (n: number) => n >= 1 && n <= 4;

/** Nota da etapa pelas avaliações já lançadas: soma dos pontos ou média, conforme o professor configurou. */
export function stageSoFar(items: Pick<Parcial, 'nota' | 'soma'>[]): number | null {
  const notas = items.map((x) => x.nota).filter((x): x is number => x !== null);
  if (!notas.length) return null;
  const sum = notas.reduce((a, b) => a + b, 0);
  return items.some((x) => x.soma) ? Math.min(100, sum) : sum / notas.length;
}

export type StageProgress = {
  etapa: number;
  /** A etapa é a soma das avaliações (cada uma vale parte dos 100) em vez da média delas. */
  soma: boolean;
  /** Soma: pontos já garantidos. Média: média das avaliações lançadas. */
  avg: number | null;
  done: number;
  total: number;
  /** Nota que a etapa precisa fechar. */
  target: number;
  /** Soma: pontos que ainda faltam, somando as pendentes. Média: nota em cada pendente. */
  needed: number | null;
  /** Avaliações ainda sem nota. */
  pending: Parcial[];
  /** Quanto as pendentes valem juntas, quando o SUAP informou o valor de todas. */
  pendingMax: number | null;
  /** Próxima avaliação sem nota. */
  next: string | null;
};

/**
 * Situação de uma etapa pelas avaliações (A1, A2...). Sem `etapa`, usa a primeira que ainda tem avaliação sem nota.
 * `target` é a nota que a etapa precisa fechar (60, ou o que falta para a média da matéria chegar a 60).
 */
export function stageProgress(list: Parcial[] | undefined, opts: { etapa?: number; target?: number } = {}): StageProgress | null {
  const all = (list ?? []).filter((x) => isStage(x.etapa));
  if (!all.length) return null;
  const stages = [...new Set(all.map((x) => x.etapa))].sort((a, b) => a - b);
  const etapa = opts.etapa ?? stages.find((n) => all.some((x) => x.etapa === n && x.nota === null)) ?? stages[stages.length - 1];
  const items = all.filter((x) => x.etapa === etapa).sort((a, b) => a.sigla.localeCompare(b.sigla, 'pt-BR', { numeric: true }));
  if (!items.length) return null;
  const target = opts.target ?? PASS;
  const soma = items.some((x) => x.soma);
  const notas = items.map((x) => x.nota).filter((x): x is number => x !== null);
  const pending = items.filter((x) => x.nota === null);
  const sum = notas.reduce((a, b) => a + b, 0);
  const needed = !pending.length ? null
    : soma ? Math.max(0, Math.ceil(target - sum))
    : notas.length || opts.target !== undefined ? Math.max(0, Math.ceil((target * items.length - sum) / pending.length)) : null;
  return {
    etapa, soma, target, needed, pending,
    avg: stageSoFar(items),
    done: notas.length,
    total: items.length,
    pendingMax: pending.length && pending.every((x) => x.max) ? pending.reduce((a, x) => a + x.max!, 0) : null,
    next: pending[0]?.sigla ?? null,
  };
}

/** A matéria tem alguma etapa contada pela média parcial. */
export const hasPartial = (s: Pick<Subject, 'partial'>) => !!s.partial?.some(Boolean);

/**
 * Etapa ainda aberta entra como "nota até agora": a soma ou a média das avaliações já lançadas nela.
 * As médias passam a usar essa nota; `partial` marca quais são estimadas (o que falta para passar continua pelo boletim).
 */
export function withPartials(subjects: Subject[], parciais: Record<string, Parcial[]>): Subject[] {
  return subjects.map((s) => {
    const list = parciais[s.code];
    if (!list?.length || s.finalAverage !== null || /aprovad|reprovad/i.test(s.status)) return s;
    const partial = s.grades.map(() => false);
    const grades = s.grades.map((g, i) => {
      if (g !== null) return g;
      const now = stageSoFar(list.filter((x) => x.etapa === i + 1));
      if (now === null) return null;
      partial[i] = true;
      return Math.round(now);
    });
    return partial.some(Boolean) ? { ...s, grades, partial } : s;
  });
}

/** O que falta para passar: a situação da matéria e, se há etapa aberta, como ela está por dentro. */
export type PassPlan = { o: GradeOutlook; etapa: number | null; stage: StageProgress | null };

export function passPlan(s: Subject, parciais: Parcial[] | undefined): PassPlan {
  const o = outlook(s);
  const open = officialGrades(s).findIndex((g) => g === null);
  if (open < 0 || o.kind === 'passed' || o.kind === 'failed' || o.kind === 'final') return { o, etapa: null, stage: null };
  const target = o.kind === 'needs' ? o.needed : o.kind === 'secured' ? 0 : PASS;
  return { o, etapa: open + 1, stage: target <= 100 ? stageProgress(parciais, { etapa: open + 1, target }) : null };
}
