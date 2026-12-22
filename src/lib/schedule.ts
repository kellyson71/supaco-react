// Parser do código de horário do SUAP ("3V1234 / 5M12") e utilidades de agenda.

export type Slot = { day: number; start: string; end: string; lessons: number; room: string };

export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// Grade padrão de aulas de 45 min do IFRN, por turno
type Grade = Record<string, [string, string][]>;
const BLOCKS: Grade = {
  M: [['07:00', '07:45'], ['07:45', '08:30'], ['08:50', '09:35'], ['09:35', '10:20'], ['10:30', '11:15'], ['11:15', '12:00']],
  V: [['13:00', '13:45'], ['13:45', '14:30'], ['14:50', '15:35'], ['15:35', '16:20'], ['16:30', '17:15'], ['17:15', '18:00']],
  N: [['19:00', '19:45'], ['19:45', '20:30'], ['20:45', '21:30'], ['21:30', '22:15']],
};

/** Nas universidades a tarde é T. UFERSA: 55 min (Resolução CONSEPE nº 3/2023). UFRN: 50 min (Anexo I da Resolução nº 016/2023). */
export const HORAS_SIGAA: Record<'ufersa' | 'ufrn', Grade> = {
  ufersa: {
    M: [['07:00', '07:55'], ['07:55', '08:50'], ['08:50', '09:45'], ['09:55', '10:50'], ['10:50', '11:45'], ['11:45', '12:40']],
    T: [['13:00', '13:55'], ['13:55', '14:50'], ['14:50', '15:45'], ['15:55', '16:50'], ['16:50', '17:45'], ['17:45', '18:40']],
    N: [['18:50', '19:45'], ['19:45', '20:40'], ['20:40', '21:35'], ['21:35', '22:30']],
  },
  ufrn: {
    M: [['07:00', '07:50'], ['07:50', '08:40'], ['08:50', '09:40'], ['09:40', '10:30'], ['10:40', '11:30'], ['11:30', '12:20']],
    T: [['13:00', '13:50'], ['13:50', '14:40'], ['14:50', '15:40'], ['15:40', '16:30'], ['16:40', '17:30'], ['17:30', '18:20']],
    N: [['18:40', '19:30'], ['19:30', '20:20'], ['20:30', '21:20'], ['21:20', '22:10']],
  },
};

/** Dia no código: 2 = segunda … 7 = sábado ("3V12"; no SIGAA, "35T12" vale terça e quinta). Retorna dia no padrão JS (0 = domingo). */
export function parseHorarios(code: string | undefined | null, room: string, grade: Grade = BLOCKS): Slot[] {
  if (!code) return [];
  const out: Slot[] = [];
  for (const [, dias, turno, aulas] of code.matchAll(/([2-7]+)([MVTN])(\d+)/g)) for (const dia of dias) {
    const m = [, dia, turno, aulas] as string[], blocks = grade[turno];
    if (!blocks) continue;
    const nums = [...new Set([...m[3]].map(Number))].filter((n) => n >= 1 && n <= blocks.length).sort();
    if (!nums.length) continue;
    // Blocos não contíguos (ex.: 1 e 5) viram intervalos separados
    let run = [nums[0]];
    const flush = () => out.push({
      day: Number(m[1]) - 1,
      start: blocks[run[0] - 1][0],
      end: blocks[run[run.length - 1] - 1][1],
      lessons: run.length,
      room,
    });
    for (const n of nums.slice(1)) {
      if (n === run[run.length - 1] + 1) run.push(n);
      else { flush(); run = [n]; }
    }
    flush();
  }
  return out;
}

/** "Chave 117 - Sala de Aula 16 (Piso 02) - Bloco 10 - Salas de Aula (PF)" → "Sala 16 · Bloco 10" */
export function shortRoom(local: string): string {
  if (!local) return '';
  const sala = local.match(/Sala(?: de Aula)?\s*(\d+\w*)/i)?.[1];
  const bloco = local.match(/Bloco\s*(\d+\w*)/i)?.[1];
  const lab = local.match(/(Laborat[óo]rio[^-(]*)/i)?.[1]?.trim();
  if (sala && bloco) return `Sala ${sala} · Bloco ${bloco}`;
  if (sala) return `Sala ${sala}`;
  if (lab) return lab.length > 32 ? `${lab.slice(0, 31)}…` : lab;
  const first = local.split(' - ')[0].trim();
  return first.length > 32 ? `${first.slice(0, 31)}…` : first;
}

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const nowMin = (d = new Date()) => d.getHours() * 60 + d.getMinutes();

export type ClassItem = Slot & { subject: string; code: string };

/** Junta aulas consecutivas da mesma disciplina (intervalo de até 20 min) num bloco só. */
export function mergeDay(items: ClassItem[]): ClassItem[] {
  const sorted = [...items].sort((a, b) => toMin(a.start) - toMin(b.start));
  const out: ClassItem[] = [];
  for (const c of sorted) {
    const prev = out[out.length - 1];
    if (prev && prev.code === c.code && toMin(c.start) - toMin(prev.end) <= 20) {
      out[out.length - 1] = { ...prev, end: c.end, lessons: prev.lessons + c.lessons };
    } else out.push({ ...c });
  }
  return out;
}

export function formatDuration(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

export function classesOn(subjects: { code: string; name: string; slots: Slot[] }[], day: number): ClassItem[] {
  return mergeDay(subjects.flatMap((s) => s.slots.filter((sl) => sl.day === day).map((sl) => ({ ...sl, subject: s.name, code: s.code }))));
}
