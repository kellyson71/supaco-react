// As contas que a retrospectiva e os troféus do ano dividem.
import { outlook, PASS } from './grades';
import { isoDay, parseDay } from './dates';
import type { DayPresence } from './semester';
import { aulaMatchesSubject, type Aula, type Subject } from './suap';
import type { DadosRetro, DiaRetro, Materia } from './retro';

export type MateriaDoAno = { s: Subject; semestre: string };

/** A maior sequência de dias de aula sem falta, com o começo e o fim. */
export function maiorSequencia(dias: DayPresence[]) {
  let ini = 0, melhor = { dias: 0, de: '', ate: '' };
  dias.forEach((d, i) => {
    if (d.absences > 0) { ini = i + 1; return; }
    if (i - ini + 1 > melhor.dias) melhor = { dias: i - ini + 1, de: dias[ini].date, ate: d.date };
  });
  return melhor;
}

export const soma = (iso: string, n: number) => { const d = parseDay(iso)!; d.setDate(d.getDate() + n); return isoDay(d); };
export const fimDeSemana = (iso: string) => { const n = parseDay(iso)!.getDay(); return n === 0 || n === 6; };

/** As semanas em volta da sequência, de segunda a sexta (e sábado, se teve aula), para desenhar o calendário. */
export function semanas(dias: DayPresence[], de: string, ate: string): DiaRetro[] {
  const mapa = new Map(dias.map((d) => [d.date, d.absences > 0 ? 'faltou' as const : 'foi' as const]));
  const inicio = soma(de, -((parseDay(de)!.getDay() + 6) % 7)), fim = soma(ate, 7 - ((parseDay(ate)!.getDay() + 6) % 7));
  const sabado = dias.some((d) => d.date >= inicio && d.date < fim && parseDay(d.date)!.getDay() === 6);
  const out: DiaRetro[] = [];
  for (let d = inicio; d < fim; d = soma(d, 1)) {
    const n = parseDay(d)!.getDay();
    if (n === 0 || (n === 6 && !sabado)) continue;
    out.push({ data: d, estado: mapa.get(d) ?? 'sem' });
  }
  return out;
}

/**
 * O feriado que a pessoa esticou: os dias seguidos sem aparecer em volta dele (faltas, fim de semana e outros feriados).
 * Feriado que cai no fim de semana não conta: ninguém emenda um domingo.
 */
export function emendas(dias: DayPresence[], feriados: DadosRetro['feriados']) {
  const faltou = new Map(dias.filter((d) => d.absences >= d.lessons).map((d) => [d.date, d.absences]));
  const teveAula = new Set(dias.map((d) => d.date)), folga = new Set(feriados.map((f) => f.date));
  return feriados.filter((f) => !fimDeSemana(f.date)).map((f) => {
    const tira: { data: string; tipo: 'feriado' | 'falta' | 'fds' }[] = [{ data: f.date, tipo: 'feriado' }];
    let faltas = 0;
    for (const passo of [-1, 1]) for (let n = 1, d = soma(f.date, passo); n <= 10; n++, d = soma(d, passo)) {
      const tipo = faltou.has(d) ? 'falta' : folga.has(d) ? 'feriado' : fimDeSemana(d) && !teveAula.has(d) ? 'fds' : null;
      if (!tipo) break;
      faltas += faltou.get(d) ?? 0;
      tira[passo < 0 ? 'unshift' : 'push']({ data: d, tipo });
    }
    return { feriado: f.name, tira, faltas };
  }).filter((e) => e.faltas > 0).sort((a, b) => b.tira.length - a.tira.length)[0];
}

/** A aula que mais se repetiu no diário: o mesmo conteúdo, em dias diferentes. */
export function reprises(aulas: Aula[], materias: MateriaDoAno[]) {
  const vistas = new Map<string, { conteudo: string; dias: Set<string>; aula: Aula }>();
  aulas.forEach((a) => {
    const conteudo = (a.conteudo ?? '').replace(/\s+/g, ' ').trim().replace(/[.;,\s]+$/, '');
    if (conteudo.length < 4 || conteudo.length > 70 || !/\p{L}{3}/u.test(conteudo)) return;
    const k = `${a.disciplina}|${conteudo.toLowerCase()}`;
    const x = vistas.get(k) ?? { conteudo, dias: new Set<string>(), aula: a };
    x.dias.add(a.data);
    vistas.set(k, x);
  });
  const x = [...vistas.values()].sort((a, b) => b.dias.size - a.dias.size)[0];
  const m = x && materias.find((y) => aulaMatchesSubject(x.aula, y.s));
  return m && x.dias.size >= 3 ? { conteudo: x.conteudo, vezes: x.dias.size, materia: { nome: m.s.name, semestre: m.semestre } } : null;
}

const VAZIAS = /^(?:aulas?|atividades?|continua[cç][aã]o|introdu[cç][aã]o|apresenta[cç][aã]o|revis[aã]o|exerc[ií]cios?|conte[uú]dos?|resolu[cç][aã]o|corre[cç][aã]o|pr[aá]tica|teoria|parte|unidade|cap[ií]tulo|semana|tema|sobre|primeir[ao]|segund[ao]|terceir[ao]|[uú]ltim[ao]|\d+[ªº]?|[ivx]+|d[aeo]s?|[aàeo]s?|ao|em|n[ao]s?|com|para|por|um|uma)$/i;

/** Os assuntos do ano como a pessoa os chamaria ("listas encadeadas"): os trechos que mais se repetem no diário. */
export function assuntosDoAno(aulas: Aula[], palavras: { word: string; count: number }[]) {
  const vistos = new Map<string, { word: string; count: number }>();
  aulas.forEach((a) => {
    const daAula = new Set<string>();
    (a.conteudo ?? '').split(/[.,;:()/\n–—]|\s-\s/).forEach((trecho) => {
      const w = trecho.trim().split(/\s+/).filter(Boolean);
      while (w.length && VAZIAS.test(w[0])) w.shift();
      while (w.length && VAZIAS.test(w[w.length - 1])) w.pop();
      const s = w.join(' '), k = s.toLowerCase();
      if (w.length > 4 || s.length < 3 || s.length > 28 || !/\p{L}{3}/u.test(s) || daAula.has(k)) return;
      daAula.add(k);
      const x = vistos.get(k) ?? { word: s[0].toUpperCase() + s.slice(1), count: 0 };
      x.count += 1;
      vistos.set(k, x);
    });
  });
  const trechos = [...vistos.values()].filter((x) => x.count >= 2).sort((a, b) => b.count - a.count).slice(0, 8);
  // Diário escrito em frases longas quase não repete trecho: completa com as palavras que ainda não apareceram
  const resto = palavras.filter((p) => !trechos.some((x) => x.word.toLowerCase().includes(p.word.toLowerCase()))).map((p) => ({ ...p, word: p.word[0].toUpperCase() + p.word.slice(1) }));
  return [...trechos, ...resto].slice(0, 8);
}

/** As matérias em que a nota subiu, com as que salvaram a pessoa na frente. `salvou`: estava abaixo da média e mesmo assim passou. */
export function saltosDoAno(materias: MateriaDoAno[]) {
  return materias.flatMap(({ s, semestre }) => {
    const g = s.grades.filter((x, i): x is number => x !== null && !s.partial?.[i]);
    if (!g.length || (g.length < 2 && s.finalExam === null)) return [];
    const de = Math.round(g[0]), final = s.finalExam === null ? null : Math.round(s.finalExam), para = final ?? Math.round(g[g.length - 1]);
    const passou = outlook(s).kind === 'passed';
    return [{ nome: s.name, semestre, de, para, final, salvou: passou && (final !== null || (de < PASS && para - de >= 12)) }];
  }).filter((x) => x.salvou || x.para >= PASS) // subir sem chegar à média não é virada
    .sort((a, b) => Number(b.salvou) - Number(a.salvou) || b.para - b.de - (a.para - a.de));
}

/** Com quem a pessoa passou mais tempo. Só conta a matéria que tem um professor só. */
export function professoresDoAno(materias: MateriaDoAno[], professores: DadosRetro['professores']) {
  const profs = new Map<string, { foto: string; aulas: number; materias: Materia[] }>();
  materias.forEach(({ s, semestre }) => {
    const p = professores[s.code];
    if (p?.length !== 1) return;
    const x = profs.get(p[0].nome) ?? { foto: '', aulas: 0, materias: [] };
    profs.set(p[0].nome, { foto: x.foto || p[0].foto, aulas: x.aulas + Math.max(0, s.workloadDone - s.absences), materias: [...x.materias, { nome: s.name, semestre }] });
  });
  return [...profs].map(([nome, x]) => ({ nome, ...x })).sort((a, b) => b.aulas - a.aulas);
}
