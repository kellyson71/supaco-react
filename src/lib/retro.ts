// O roteiro da retrospectiva do ano: junta os fatos que os dados daquela pessoa contam, dá um peso a cada um pelo quanto
// foge do comum, e monta a história com os mais fortes. Duas pessoas quase nunca veem as mesmas cenas.
import { currentAverage, outlook, overallAverage, PASS } from './grades';
import { inst } from './instituicao';
import { hash, mix } from './memes';
import { presenceByDay, retrospective, streaks, type DayPresence } from './semester';
import { isoDay, parseDay } from './dates';
import { aulaMatchesSubject, type Aula, type Frequencia, type Subject } from './suap';
import { comparar, type Comparacao } from './comparacoes';
import { nomeDoPerfil, PERFIS, type Perfil } from './perfis';

export type SemestreRetro = { label: string; subjects: Subject[]; aulas: Aula[]; freq?: Frequencia };
/** Uma matéria e o semestre em que ela foi feita. O ano junta dois semestres, então a cena sempre diz de qual é. */
export type Materia = { nome: string; semestre: string };
/** Um dia no calendário da sequência: foi a tudo, faltou, ou não teve aula. */
export type DiaRetro = { data: string; estado: 'foi' | 'faltou' | 'sem' };
export type Round = { nome: string; a: number; b: number; sufixo: string };

type Base =
  | { tipo: 'horas'; aulas: number; dias: number; horas: number; comparacoes: Comparacao[] }
  | { tipo: 'top'; itens: (Materia & { aulas: number })[] }
  | { tipo: 'reprise'; conteudo: string; vezes: number; materia: Materia }
  | { tipo: 'semana'; dia: number; faltas: number; total: number; porDia: number[] }
  | { tipo: 'sequencia'; dias: number; de: string; ate: string; calendario: DiaRetro[] }
  | { tipo: 'emenda'; feriado: string; tira: { data: string; tipo: 'feriado' | 'falta' | 'fds' }[]; faltas: number }
  | { tipo: 'faltas'; mais: Materia & { aulas: number; faltas: number }; menos: Materia & { aulas: number; faltas: number } }
  | { tipo: 'duelo'; alta: Materia & { media: number }; baixa: Materia & { media: number } }
  /** A nota subiu muito. `salvou`: estava abaixo da média e mesmo assim passou; `final` é a nota da prova final, se precisou dela. */
  | ({ tipo: 'virada'; de: number; para: number; salvou: boolean; final: number | null } & Materia)
  | ({ tipo: 'raspando'; media: number } & Materia)
  | { tipo: 'mes'; mes: number; faltas: number; total: number }
  | { tipo: 'professor'; nome: string; foto: string; aulas: number; materias: Materia[] }
  | { tipo: 'assunto'; palavras: { word: string; count: number }[] }
  | { tipo: 'placar'; a: string; b: string; rounds: Round[] };
/** O que vai para a imagem compartilhada: só o que dá orgulho ou risada. Reprovação, falta e média baixa ficam de fora. */
export type Resumo = {
  ano: number; aulas: number; perfil: Perfil; dia: number | null; comparacao: Comparacao | null;
  materias: string[]; assuntos: string[]; destaques: { valor: string; nome: string }[];
};
export type Cena = Base | { tipo: 'abertura'; ano: number; ferias: boolean } | { tipo: 'perfil'; ano: number; perfil: Perfil; dia: number | null } | { tipo: 'fim'; resumo: Resumo };

export type DadosRetro = {
  /** Varia as comparações de uma pessoa para outra. */
  semente?: string;
  ano: number;
  /** Do mais antigo para o mais novo. */
  semestres: SemestreRetro[];
  feriados: { date: string; name: string }[];
  /** Professor de cada matéria, pelo código do diário. */
  professores: Record<string, { nome: string; foto: string }[]>;
  ferias: boolean;
};

const MAX = 8;
const cap = (v: number, max = 1) => Math.max(0, Math.min(max, v));

/** A maior sequência de dias de aula sem falta, com o começo e o fim. */
function maiorSequencia(dias: DayPresence[]) {
  let ini = 0, melhor = { dias: 0, de: '', ate: '' };
  dias.forEach((d, i) => {
    if (d.absences > 0) { ini = i + 1; return; }
    if (i - ini + 1 > melhor.dias) melhor = { dias: i - ini + 1, de: dias[ini].date, ate: d.date };
  });
  return melhor;
}

const soma = (iso: string, n: number) => { const d = parseDay(iso)!; d.setDate(d.getDate() + n); return isoDay(d); };
const fimDeSemana = (iso: string) => { const n = parseDay(iso)!.getDay(); return n === 0 || n === 6; };

/** As semanas em volta da sequência, de segunda a sexta (e sábado, se teve aula), para desenhar o calendário. */
function semanas(dias: DayPresence[], de: string, ate: string): DiaRetro[] {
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
function emendas(dias: DayPresence[], feriados: DadosRetro['feriados']) {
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
function reprises(aulas: Aula[], materias: { s: Subject; semestre: string }[]) {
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

export function roteiro({ ano, semestres, feriados, professores, ferias, semente = '' }: DadosRetro): Cena[] | null {
  const aulas = semestres.flatMap((s) => s.aulas), subjects = semestres.flatMap((s) => s.subjects);
  if (!aulas.length) return null;
  const dias = presenceByDay(aulas);
  const materias = semestres.flatMap((x) => x.subjects.map((s) => ({ s, semestre: x.label })));
  // Soma os totais oficiais de cada semestre; onde o SUAP não tem, valem as aulas lançadas
  const partes = semestres.filter((s) => s.aulas.length).map((s) => ({ label: s.label, subjects: s.subjects, dias: presenceByDay(s.aulas), r: retrospective(s.aulas, s.subjects, s.freq) }));
  const total = partes.reduce((a, p) => a + p.r.lessons, 0), faltas = partes.reduce((a, p) => a + p.r.absences, 0);
  const presenca = total ? (total - faltas) / total : 1;
  const geral = retrospective(aulas, subjects);
  const media = overallAverage(subjects);

  const fatos: { peso: number; cena: Base }[] = [];
  const add = (peso: number, cena: Base) => { if (peso > 0) fatos.push({ peso, cena }); };
  const assistidas = total - faltas, horas = Math.round((assistidas * inst.minutosAula) / 60);
  const comparacoes = comparar(horas, semente);
  add(9, { tipo: 'horas', aulas: assistidas, dias: dias.length, horas, comparacoes });

  // As mais assistidas, como num top 5 de músicas
  const carga = materias.map(({ s, semestre }) => ({ nome: s.name, semestre, total: s.workloadDone, faltas: s.absences, aulas: Math.max(0, s.workloadDone - s.absences) })).filter((x) => x.aulas > 0).sort((a, b) => b.aulas - a.aulas);
  if (carga.length >= 3) add(8, { tipo: 'top', itens: carga.slice(0, 5).map(({ nome, semestre, aulas }) => ({ nome, semestre, aulas })) });
  const reprise = reprises(aulas, materias);
  if (reprise) add(0.7 + cap(reprise.vezes / 12, 0.8), { tipo: 'reprise', ...reprise });

  // Faltas por dia da semana
  const porDia = [0, 0, 0, 0, 0, 0, 0];
  dias.forEach((d) => { porDia[parseDay(d.date)!.getDay()] += d.absences; });
  const lancadas = porDia.reduce((a, b) => a + b, 0);
  const dia = porDia.indexOf(Math.max(...porDia));
  const concentrado = lancadas ? porDia[dia] / lancadas : 0;
  if (porDia[dia] >= 3) add(0.6 + cap((concentrado - 0.2) * 3, 1.4), { tipo: 'semana', dia, faltas: porDia[dia], total: lancadas, porDia });

  const seq = maiorSequencia(dias);
  if (seq.dias >= 5) add(1 + cap(seq.dias / 25, 1), { tipo: 'sequencia', ...seq, calendario: semanas(dias, seq.de, seq.ate) });
  const em = emendas(dias, feriados);
  if (em && em.tira.length >= 3) add(0.7 + cap((em.tira.length - 2) / 5, 0.9), { tipo: 'emenda', ...em });

  // A matéria com mais faltas contra a com menos, pela parte das aulas que cada uma perdeu
  const medidas = carga.filter((x) => x.total >= 16).sort((a, b) => b.faltas / b.total - a.faltas / a.total || a.total - b.total);
  const [mais] = medidas, menos = medidas[medidas.length - 1];
  const lado = ({ nome, semestre, total: aulas, faltas }: typeof mais) => ({ nome, semestre, aulas, faltas });
  if (medidas.length >= 2 && mais.faltas - menos.faltas >= 3) add(1 + cap((mais.faltas / mais.total) * 3, 0.8), { tipo: 'faltas', mais: lado(mais), menos: lado(menos) });

  const notas = materias.map(({ s, semestre }) => ({ s, nome: s.name, semestre, media: currentAverage(s) })).filter((x): x is { s: Subject; nome: string; semestre: string; media: number } => x.media !== null).sort((a, b) => b.media - a.media);
  const alta = notas[0], baixa = notas[notas.length - 1];
  const nota = (x: typeof alta) => ({ nome: x.nome, semestre: x.semestre, media: Math.round(x.media) });
  if (notas.length >= 3 && alta.media - baixa.media >= 10) add(0.7 + cap((alta.media - baixa.media) / 50, 0.9), { tipo: 'duelo', alta: nota(alta), baixa: nota(baixa) });
  const saltos = materias.flatMap(({ s, semestre }) => {
    const g = s.grades.filter((x, i): x is number => x !== null && !s.partial?.[i]);
    if (!g.length || (g.length < 2 && s.finalExam === null)) return [];
    const de = Math.round(g[0]), final = s.finalExam === null ? null : Math.round(s.finalExam), para = final ?? Math.round(g[g.length - 1]);
    const passou = outlook(s).kind === 'passed';
    return [{ nome: s.name, semestre, de, para, final, salvou: passou && (final !== null || (de < PASS && para - de >= 12)) }];
  }).filter((x) => x.salvou || x.para >= PASS) // subir sem chegar à média não é virada
    .sort((a, b) => Number(b.salvou) - Number(a.salvou) || b.para - b.de - (a.para - a.de));
  // Quem estava perdido e passou tem a história do ano: ela sempre entra
  if (saltos[0] && (saltos[0].salvou || saltos[0].para - saltos[0].de >= 12)) add(saltos[0].salvou ? 8 : 1 + cap((saltos[0].para - saltos[0].de) / 40, 1), { tipo: 'virada', ...saltos[0] });
  const raspadas = notas.filter((x) => outlook(x.s).kind === 'passed' && x.media < PASS + 5);
  if (raspadas.length) add(1.3, { tipo: 'raspando', ...nota(raspadas[raspadas.length - 1]) });

  const meses = new Map<number, number>();
  dias.forEach((d) => { if (d.absences) { const n = parseDay(d.date)!.getMonth(); meses.set(n, (meses.get(n) ?? 0) + d.absences); } });
  const mes = [...meses].sort((a, b) => b[1] - a[1])[0];
  if (mes && meses.size > 1 && mes[1] >= 6 && mes[1] / lancadas > 0.35) add(0.9, { tipo: 'mes', mes: mes[0], faltas: mes[1], total: lancadas });

  // Com quem passou mais tempo: só conta se a matéria tem um professor só
  const profs = new Map<string, { foto: string; aulas: number; materias: Materia[] }>();
  materias.forEach(({ s, semestre }) => {
    const p = professores[s.code];
    if (p?.length !== 1) return;
    const x = profs.get(p[0].nome) ?? { foto: '', aulas: 0, materias: [] };
    profs.set(p[0].nome, { foto: x.foto || p[0].foto, aulas: x.aulas + Math.max(0, s.workloadDone - s.absences), materias: [...x.materias, { nome: s.name, semestre }] });
  });
  const prof = [...profs].sort((a, b) => b[1].aulas - a[1].aulas)[0];
  if (prof && prof[1].aulas >= 20) add(1.3 + (prof[1].materias.length > 1 ? 0.6 : 0), { tipo: 'professor', nome: prof[0], ...prof[1] });
  const assuntos = assuntosDoAno(aulas, geral.words);
  if (assuntos.length >= 4) add(1, { tipo: 'assunto', palavras: assuntos });

  // Um semestre contra o outro, em rounds
  if (partes.length === 2) {
    const [a, b] = partes.map((p) => {
      const g = p.subjects.flatMap((s) => s.grades.filter((x, i): x is number => x !== null && !s.partial?.[i])), m = overallAverage(p.subjects);
      return { presenca: Math.round(p.r.presence * 100), media: m === null ? null : Math.round(m), nota: g.length ? Math.round(Math.max(...g)) : null, seq: maiorSequencia(p.dias).dias };
    });
    const rounds = ([['Presença', a.presenca, b.presenca, '%'], ['Média geral', a.media, b.media, ''], ['Maior nota', a.nota, b.nota, ''], ['Dias seguidos sem faltar', a.seq, b.seq, '']] as const)
      .flatMap(([nome, x, y, sufixo]) => (x !== null && y !== null && (x || y) ? [{ nome, a: x, b: y, sufixo }] : []));
    // Empate não tem graça de ver: só entra quando faltam rounds decididos
    const decididos = rounds.filter((r) => r.a !== r.b);
    if (rounds.length >= 2) add(7, { tipo: 'placar', a: partes[0].label, b: partes[1].label, rounds: decididos.length >= 2 ? decididos : rounds });
  }

  // As aulas abrem, a disputa entre os semestres e a reviravolta fecham, e o resto vai do mais leve ao mais forte, para a história crescer
  const fixa = (t: Base['tipo']) => ({ horas: -2, top: -1, assunto: 1, placar: 2 } as Partial<Record<Base['tipo'], number>>)[t] ?? 0;
  const lugar = (c: Base) => (c.tipo === 'virada' && c.salvou ? 3 : fixa(c.tipo));
  const cenas = fatos.sort((a, b) => b.peso - a.peso).slice(0, MAX).sort((a, b) => lugar(a.cena) - lugar(b.cena) || a.peso - b.peso).map((f) => f.cena);

  const noLimite = subjects.filter((s) => s.limit > 0 && s.absences / s.limit >= 0.7 && s.absences <= s.limit).length;
  const resto = notas.slice(1).reduce((a, x) => a + x.media, 0) / Math.max(1, notas.length - 1);
  const perfil: Perfil =
    presenca >= 0.95 ? 'relogio' :
    (media ?? 0) >= 85 ? 'foguete' :
    subjects.some((s) => s.finalExam !== null && outlook(s).kind === 'passed') ? 'milagre' :
    saltos[0] && saltos[0].para - saltos[0].de >= 25 ? 'virada' :
    raspadas.length >= 2 ? 'minimalista' :
    noLimite >= 2 ? 'estrategista' :
    em && em.tira.length >= 5 ? 'emendador' :
    concentrado >= 0.45 && porDia[dia] >= 5 ? 'fantasma' :
    seq.dias >= 25 ? 'maratonista' :
    presenca < 0.82 ? 'turista' :
    notas.length >= 3 && alta.media >= 85 && alta.media - resto >= 12 ? 'apaixonado' : 'constante';
  const diaDoPerfil = perfil === 'fantasma' ? dia : null;

  const recorde = Math.max(seq.dias, streaks(dias).best);
  const destaques = [
    presenca >= 0.85 && { valor: `${Math.round(presenca * 100)}%`, nome: 'de presença' },
    recorde >= 5 && { valor: String(recorde), nome: 'dias seguidos sem faltar' },
    media !== null && media >= 75 && { valor: String(Math.round(media)), nome: 'de média geral' },
    alta?.media >= 80 && { valor: String(Math.round(alta.media)), nome: 'na melhor matéria' },
    { valor: String(dias.length), nome: 'dias de aula' },
  ].filter((x) => !!x).slice(0, 2);

  return [
    { tipo: 'abertura', ano, ferias },
    ...cenas,
    { tipo: 'perfil', ano, perfil, dia: diaDoPerfil },
    { tipo: 'fim', resumo: { ano, aulas: assistidas, perfil, dia: diaDoPerfil, comparacao: comparacoes[0] ?? null, materias: carga.slice(0, 5).map((x) => x.nome), assuntos: assuntos.slice(0, 5).map((w) => w.word), destaques } },
  ];
}

// ---------- Textos ----------

const DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** Quantos rounds cada semestre ganhou. */
export const placar = (rounds: Round[]) => ({ a: rounds.filter((r) => r.a > r.b).length, b: rounds.filter((r) => r.b > r.a).length });

export type Texto = { antes: string; titulo: string; depois: string };
const dm = (iso: string) => { const d = parseDay(iso)!; return `${d.getDate()} de ${MES[d.getMonth()]}`; };
const primeiro = (s: string) => s.split(' ').slice(0, 2).join(' ');

/** O que cada cena diz. A piada escolhida depende da pessoa e do ano: é sempre a mesma para ela, e varia entre colegas. */
export function texto(c: Cena, { nome, zueira, semente }: { nome: string; zueira: boolean; semente: string }): Texto {
  const uma = (l: string[]) => l[mix(hash(semente + c.tipo)) % l.length];
  const t = (antes: string, titulo: string, depois: string): Texto => ({ antes, titulo, depois });
  switch (c.tipo) {
    case 'abertura': return zueira
      ? t(c.ferias ? 'parabéns, você está de férias' : 'senta que lá vem história', `${nome}, seu ${c.ano}`, uma(['eu anotei tudo. as faltas também', 'nada aqui é invenção. infelizmente', 'prepara o coração e o histórico']))
      : t(c.ferias ? 'Parabéns, você está de férias' : 'Até aqui', `${nome}, seu ${c.ano}`, `O ano que você viveu ${inst.em}, contado pelos seus dados.`);
    case 'horas': return zueira
      ? t('você assistiu a', `${c.aulas} aulas`, uma(['a coluna mandou lembranças', 'e ainda pergunta pra onde foi o ano', 'e teve gente que chamou isso de descanso']))
      : t('Você assistiu a', `${c.aulas} aulas`, `Foram ${c.dias} dias de aula no ano.`);
    case 'top': return zueira
      ? t('suas mais assistidas', c.itens[0].nome, uma(['no repeat o ano inteiro, sem você pedir', 'nem sua série favorita teve tanto episódio', 'se fosse artista, você tava no 1% dos fãs']))
      : t('Suas mais assistidas', c.itens[0].nome, `${c.itens[0].aulas} aulas só dela.`);
    case 'reprise': return zueira
      ? t('a reprise do ano', c.conteudo, uma(['vale a pena ver de novo?', 'se cair na prova, não tem desculpa', 'na terceira vez já dava pra dublar']))
      : t('A aula que mais se repetiu', c.conteudo, 'Foi o conteúdo mais registrado no diário.');
    case 'semana': return zueira
      ? t(`${c.faltas} das suas ${c.total} faltas foram`, `${c.dia === 0 || c.dia === 6 ? 'no' : 'na'} ${DIA[c.dia]}`, uma([`nenhuma por acaso`, `${DIA[c.dia]} é feriado municipal na sua cabeça`, `o que tem na ${DIA[c.dia]}? pode contar`]))
      : t(`${c.faltas} das suas ${c.total} faltas foram`, `${c.dia === 0 || c.dia === 6 ? 'no' : 'na'} ${DIA[c.dia]}`, 'Foi o dia em que mais ficou difícil aparecer.');
    case 'sequencia': return zueira
      ? t('sua maior sequência sem faltar', `${c.dias} dias`, `de ${dm(c.de)} a ${dm(c.ate)}. ${uma(['o que aconteceu com essa pessoa?', 'ninguém pediu, mas foi bonito', 'depois disso você lembrou que tinha cama'])}`)
      : t('Sua maior sequência sem faltar', `${c.dias} dias`, `De ${dm(c.de)} a ${dm(c.ate)}, você foi a todas as aulas.`);
    case 'emenda': {
      const n = c.tira.length, f = `${c.faltas} ${c.faltas === 1 ? 'aula perdida' : 'aulas perdidas'}`;
      return zueira
        ? t(`o feriado de ${c.feriado} tinha 1 dia. o seu teve`, `${n} dias`, `${f}. ${uma(['o calendário propôs, você aceitou', 'feriado de um dia é pra amador', 'coincidência. claro'])}`)
        : t(`O feriado de ${c.feriado} tinha 1 dia. O seu teve`, `${n} dias`, `Entre faltas, fim de semana e o feriado. ${f[0].toUpperCase() + f.slice(1)}.`);
    }
    case 'faltas': return zueira
      ? t('de quem você fugiu, pra quem você correu', 'a mais e a menos faltada', uma(['uma sente sua falta. a outra nem teve tempo', 'favoritismo que chama', 'se perguntarem, foi o despertador']))
      : t('A matéria em que você mais faltou e a em que menos faltou', 'Mais e menos faltas', 'Cada ponto é uma aula do ano.');
    case 'duelo': return zueira
      ? t('uma te amou, a outra nem tanto', `${c.alta.media} × ${c.baixa.media}`, uma(['mesma pessoa, mesmo cérebro, mesmo ano', 'relacionamento é isso: uns dão certo', 'uma foi vocação, a outra foi trauma']))
      : t('Sua maior e sua menor média do ano', `${c.alta.media} × ${c.baixa.media}`, 'Duas matérias, dois resultados.');
    // Nestas duas, a matéria e as notas ficam fora do texto, porque a pessoa pode escondê-las ao compartilhar
    case 'virada': return c.salvou
      ? zueira
        ? t('teve uma matéria que já estava perdida', 'reviravolta acadêmica', uma(['nem o roteirista acreditou. você acreditou?', 'dado como morto na primeira etapa, visto vivo na última', 'o susto fez efeito. e que efeito']))
        : t('Teve uma matéria que parecia perdida', 'Reviravolta acadêmica', c.final !== null ? `Foi até a ${inst.prova}, e você passou.` : 'Você começou abaixo da média e terminou aprovado.')
      : zueira
        ? t('teve uma matéria em que você acordou', 'evolução repentina', uma(['alguém descobriu onde ficava o caderno', 'medo também é método de estudo']))
        : t('Teve uma matéria em que você cresceu', 'Subida e tanto', 'A última nota foi bem maior do que a primeira.');
    case 'raspando': return zueira
      ? t('teve uma matéria que foi por um triz', 'passou raspando', uma(['quem tira mais que isso está desperdiçando', 'eficiência é entregar o necessário', `a média era ${inst.media} e você respeitou a média`]))
      : t('Teve uma matéria que foi por pouco', 'Passou raspando', 'Foi apertado, mas valeu.');
    case 'mes': return zueira
      ? t('o mês em que você sumiu', MES[c.mes], `${c.faltas} das ${c.total} faltas. ${uma(['chegaram a guardar seu lugar', 'espero que tenha sido uma viagem', 'a gente não vai perguntar'])}`)
      : t('Seu mês mais difícil', MES[c.mes], `${c.faltas} das suas ${c.total} faltas foram nele.`);
    case 'professor': return zueira
      ? t('quem mais aguentou você', primeiro(c.nome), `${c.aulas} aulas juntos. ${uma(['já dá pra chamar pro aniversário', 'tem casamento que dura menos', 'manda um feliz natal'])}`)
      : t('Com quem você mais teve aula', primeiro(c.nome), `Foram ${c.aulas} aulas juntos.`);
    case 'assunto': return zueira
      ? t('o ano foi sobre', c.palavras[0].word, uma(['cita três coisas que você lembra. valendo', 'repetiram tanto que virou parente']))
      : t('O ano foi sobre', c.palavras[0].word, 'Foi o que mais apareceu no que os professores registraram.');
    case 'placar': {
      const { a, b } = placar(c.rounds), venceu = a > b ? c.a : c.b, por = `${Math.max(a, b)} a ${Math.min(a, b)}`;
      return a === b
        ? zueira ? t(`${c.a} contra ${c.b}`, 'deu empate', 'mudou o semestre, você não') : t(`${c.a} contra ${c.b}`, 'Deu empate', `${por}: você manteve o ritmo o ano todo.`)
        : zueira ? t(`${c.a} contra ${c.b}`, `${venceu} venceu`, `${por}. ${b > a ? uma(['evolução. darwin choraria', 'o segundo semestre veio com atualização']) : uma(['o cansaço também joga', 'vamos culpar o calor'])}`)
          : t(`${c.a} contra ${c.b}`, `${venceu} venceu`, `Por ${por}. ${b > a ? 'Você terminou o ano melhor do que começou.' : 'O começo do ano foi o seu melhor momento.'}`);
    }
    case 'perfil': {
      const p = PERFIS[c.perfil], titulo = nomeDoPerfil(c.perfil, c.dia);
      return zueira ? t('que tipo de estudante você é?', titulo.toLowerCase(), uma(p.zueira)) : t('Que tipo de estudante você é?', titulo, p.serio);
    }
    case 'fim': return zueira
      ? t(`${c.resumo.ano} acabou`, 'manda no grupo', 'antes que alguém mande o dele')
      : t(`Isso foi ${c.resumo.ano}`, 'Mostre para a turma', 'Mande a imagem, ou o link para cada um ver o seu tipo.');
  }
}
