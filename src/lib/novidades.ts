// Novidades do SUAP: compara o retrato anterior do boletim (e das mensagens) com o atual e diz o que mudou.
// Roda no app, quando ele abre, e no servidor (api/cron.ts), que confere o SUAP sozinho de tempos em tempos.
// Os dois chegam às mesmas chaves, e o banco guarda cada chave uma vez só: o aviso não sai repetido.
import type { Subject } from './suap';

export type MateriaRetrato = { name: string; grades: (number | null)[]; finalExam: number | null; absences: number; limit: number; status: string };
export type Retrato = { at: number; subjects: Record<string, MateriaRetrato>; msgs: number[] };

/** O mínimo de uma mensagem do SUAP que as regras usam. */
export type MensagemRetrato = { id: number; remetente?: { nome?: string } | null; assunto?: string; registro_leitura?: boolean };

export type TipoAviso = 'nota' | 'final' | 'falta' | 'limite' | 'situacao' | 'mensagem';

export type Aviso = {
  tipo: TipoAviso;
  titulo: string;
  corpo: string;
  /** Caminho dentro do app, para abrir ao tocar. */
  link: string;
  /** Identifica a novidade: a mesma mudança vista no app e no servidor tem a mesma chave. */
  chave: string;
  /** Vale uma notificação no celular (só o que importa: nota nova, situação final e falta no limite). */
  push: boolean;
};

export const TIPOS: readonly TipoAviso[] = ['nota', 'final', 'falta', 'limite', 'situacao', 'mensagem'];

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));
const PARTICULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
/** "JOSE CARLOS MOURA" → "Jose Carlos"; "COORDENACAO DO CURSO" → "Coordenacao do Curso". */
function firstName(nome = '') {
  const words = nome.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let end = Math.min(2, words.length);
  while (end < words.length && PARTICULAS.has(words[end - 1])) end++;
  return words.slice(0, end).map((w, i) => (i > 0 && PARTICULAS.has(w) ? w : w[0].toUpperCase() + w.slice(1))).join(' ');
}

/** Retrato do momento. Etapas ainda abertas (nota parcial) não contam como nota lançada. */
export function retratoDe(subjects: Subject[], msgs: MensagemRetrato[] | undefined, prev?: Retrato | null, at = Date.now()): Retrato {
  return {
    at,
    // Mantém matérias de outros períodos que já estavam no retrato
    subjects: {
      ...prev?.subjects,
      ...Object.fromEntries(subjects.map((s) => [s.code, {
        name: s.name, grades: s.grades.map((g, i) => (s.partial?.[i] ? null : g)), finalExam: s.finalExam,
        absences: s.absences, limit: s.limit, status: s.status,
      }])),
    },
    msgs: msgs ? msgs.map((m) => m.id) : prev?.msgs ?? [],
  };
}

export function detectar(prev: Retrato, subjects: Subject[], msgs: MensagemRetrato[] | undefined): Aviso[] {
  const out: Aviso[] = [];
  for (const s of subjects) {
    const p = prev.subjects[s.code];
    if (!p) continue;
    const link = `/disciplinas/${encodeURIComponent(s.code)}`;

    s.grades.forEach((g, i) => {
      if (g === null || s.partial?.[i] || p.grades[i] != null) return;
      out.push({ tipo: 'nota', titulo: `Saiu a N${i + 1} de ${s.name}`, corpo: `Nota ${fmt(g)}`, link, chave: `nota:${s.code}:${i + 1}`, push: true });
    });

    if (s.finalExam !== null && p.finalExam === null) {
      out.push({ tipo: 'final', titulo: `Saiu a prova final de ${s.name}`, corpo: `Nota ${fmt(s.finalExam)}`, link, chave: `final:${s.code}`, push: true });
    }

    if (s.absences > p.absences) {
      const delta = s.absences - p.absences;
      out.push({
        tipo: 'falta', titulo: `+${delta} ${delta === 1 ? 'falta' : 'faltas'} em ${s.name}`,
        corpo: s.limit ? `${s.absences} de ${s.limit} permitidas` : `${s.absences} no total`,
        link, chave: `falta:${s.code}:${s.absences}`, push: false,
      });
    }

    // "Não pode mais faltar": avisa uma vez quando chega no limite e outra se passar dele
    const left = s.limit - s.absences;
    const leftBefore = (p.limit || s.limit) - p.absences;
    if (s.limit > 0 && left <= 0 && (leftBefore > 0 || (left < 0 && leftBefore === 0))) {
      const over = left < 0;
      out.push({
        tipo: 'limite',
        titulo: over ? `Você passou do limite de faltas em ${s.name}` : `Você não pode mais faltar em ${s.name}`,
        corpo: over ? `${s.absences} faltas para um limite de ${s.limit}. Fale com a coordenação.` : `${s.absences} de ${s.limit} faltas: a próxima reprova por falta.`,
        link, chave: `limite:${s.code}:${over ? 'passou' : 'zerou'}`, push: true,
      });
    }

    if (s.status && p.status && s.status !== p.status && !/cursando/i.test(s.status)) {
      out.push({ tipo: 'situacao', titulo: `${s.name}: ${s.status}`, corpo: 'A situação da matéria mudou no SUAP.', link, chave: `situacao:${s.code}:${s.status.toLowerCase()}`, push: true });
    }
  }

  if (msgs && prev.msgs.length) {
    const seen = new Set(prev.msgs);
    for (const m of msgs) {
      if (seen.has(m.id) || m.registro_leitura) continue;
      const from = firstName(m.remetente?.nome);
      out.push({ tipo: 'mensagem', titulo: from ? `Mensagem de ${from}` : 'Mensagem nova no SUAP', corpo: (m.assunto ?? '').trim().slice(0, 140), link: '/mensagens', chave: `mensagem:${m.id}`, push: false });
    }
  }
  return out;
}
