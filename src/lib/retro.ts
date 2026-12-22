// O roteiro da retrospectiva do ano: junta os fatos que os dados daquela pessoa contam, dá um peso a cada um pelo quanto
// foge do comum, e monta a história com os mais fortes. Duas pessoas quase nunca veem as mesmas cenas.
import { currentAverage, outlook, overallAverage } from './grades';
import { hash, mix } from './memes';
import { presenceByDay, retrospective, streaks, type DayPresence } from './semester';
import { isoDay, parseDay } from './dates';
import type { Aula, Frequencia, Subject } from './suap';

export type SemestreRetro = { label: string; subjects: Subject[]; aulas: Aula[]; freq?: Frequencia };
export type Perfil = 'relogio' | 'foguete' | 'milagre' | 'estrategista' | 'virada' | 'fantasma' | 'constante';

type Base =
  | { tipo: 'horas'; aulas: number; dias: number; horas: number }
  | { tipo: 'semana'; dia: number; faltas: number; total: number; porDia: number[] }
  | { tipo: 'sequencia'; dias: number; de: string; ate: string }
  | { tipo: 'emenda'; faltas: number; feriado: string }
  | { tipo: 'duelo'; alta: { nome: string; media: number }; baixa: { nome: string; media: number } }
  | { tipo: 'virada'; nome: string; de: number; para: number }
  | { tipo: 'raspando'; nome: string; media: number }
  | { tipo: 'inteira'; nome: string; aulas: number }
  | { tipo: 'mes'; mes: number; faltas: number; total: number }
  | { tipo: 'professor'; nome: string; aulas: number; materias: number }
  | { tipo: 'assunto'; palavras: { word: string; count: number }[] }
  | { tipo: 'semestres'; a: { label: string; media: number }; b: { label: string; media: number } };
export type Resumo = { ano: number; presenca: number; aulas: number; faltas: number; media: number | null; aprovadas: number; materias: number; sequencia: number };
export type Cena = Base | { tipo: 'abertura'; ano: number; ferias: boolean } | { tipo: 'perfil'; perfil: Perfil; dia: number | null } | { tipo: 'fim'; resumo: Resumo };

export type DadosRetro = {
  ano: number;
  /** Do mais antigo para o mais novo. */
  semestres: SemestreRetro[];
  feriados: { date: string; name: string }[];
  /** Professor de cada matéria, pelo código do diário. */
  professores: Record<string, string[]>;
  ferias: boolean;
};

const MAX = 7;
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

/** Dias de falta colados num feriado, pulando o fim de semana: a emenda clássica. */
function emendas(dias: DayPresence[], feriados: DadosRetro['feriados']) {
  const faltou = new Map(dias.filter((d) => d.absences >= d.lessons).map((d) => [d.date, d.absences]));
  return feriados.map((f) => {
    let faltas = 0;
    for (const passo of [-1, 1]) {
      const d = parseDay(f.date)!;
      do d.setDate(d.getDate() + passo); while (d.getDay() === 0 || d.getDay() === 6);
      faltas += faltou.get(isoDay(d)) ?? 0;
    }
    return { faltas, feriado: f.name };
  }).sort((a, b) => b.faltas - a.faltas)[0];
}

export function roteiro({ ano, semestres, feriados, professores, ferias }: DadosRetro): Cena[] | null {
  const aulas = semestres.flatMap((s) => s.aulas), subjects = semestres.flatMap((s) => s.subjects);
  if (!aulas.length) return null;
  const dias = presenceByDay(aulas);
  // Soma os totais oficiais de cada semestre; onde o SUAP não tem, valem as aulas lançadas
  const partes = semestres.filter((s) => s.aulas.length).map((s) => retrospective(s.aulas, s.subjects, s.freq));
  const total = partes.reduce((a, r) => a + r.lessons, 0), faltas = partes.reduce((a, r) => a + r.absences, 0);
  const presenca = total ? (total - faltas) / total : 1;
  const geral = retrospective(aulas, subjects);
  const media = overallAverage(subjects);

  const fatos: { peso: number; cena: Base }[] = [];
  const add = (peso: number, cena: Base) => { if (peso > 0) fatos.push({ peso, cena }); };
  const assistidas = total - faltas;
  add(3, { tipo: 'horas', aulas: assistidas, dias: dias.length, horas: Math.round((assistidas * 45) / 60) });

  // Faltas por dia da semana
  const porDia = [0, 0, 0, 0, 0, 0, 0];
  dias.forEach((d) => { porDia[parseDay(d.date)!.getDay()] += d.absences; });
  const lancadas = porDia.reduce((a, b) => a + b, 0);
  const dia = porDia.indexOf(Math.max(...porDia));
  const concentrado = lancadas ? porDia[dia] / lancadas : 0;
  if (porDia[dia] >= 3) add(0.6 + cap((concentrado - 0.2) * 3, 1.4), { tipo: 'semana', dia, faltas: porDia[dia], total: lancadas, porDia });

  const seq = maiorSequencia(dias);
  if (seq.dias >= 5) add(0.5 + cap(seq.dias / 25, 1.3), { tipo: 'sequencia', ...seq });
  const em = emendas(dias, feriados);
  if (em && em.faltas >= 2) add(1.5, { tipo: 'emenda', ...em });

  const notas = subjects.map((s) => ({ s, nome: s.name, media: currentAverage(s) })).filter((x): x is { s: Subject; nome: string; media: number } => x.media !== null).sort((a, b) => b.media - a.media);
  const alta = notas[0], baixa = notas[notas.length - 1];
  if (notas.length >= 3 && alta.media - baixa.media >= 10) {
    add(0.8 + cap((alta.media - baixa.media) / 50, 1), { tipo: 'duelo', alta: { nome: alta.nome, media: Math.round(alta.media) }, baixa: { nome: baixa.nome, media: Math.round(baixa.media) } });
  }
  const saltos = subjects.flatMap((s) => {
    const g = s.grades.filter((x, i): x is number => x !== null && !s.partial?.[i]);
    return g.length >= 2 ? [{ nome: s.name, de: Math.round(g[0]), para: Math.round(g[g.length - 1]) }] : [];
  }).filter((x) => x.para >= 60).sort((a, b) => b.para - b.de - (a.para - a.de)); // subir sem chegar à média não é virada
  if (saltos[0] && saltos[0].para - saltos[0].de >= 12) add(1 + cap((saltos[0].para - saltos[0].de) / 40, 1), { tipo: 'virada', ...saltos[0] });
  const raspou = notas.filter((x) => outlook(x.s).kind === 'passed' && x.media < 65).pop();
  if (raspou) add(1.3, { tipo: 'raspando', nome: raspou.nome, media: Math.round(raspou.media) });
  const inteira = subjects.filter((s) => s.absences === 0 && s.workloadDone >= 20).sort((a, b) => b.workloadDone - a.workloadDone)[0];
  if (inteira) add(1.2, { tipo: 'inteira', nome: inteira.name, aulas: inteira.workloadDone });

  const meses = new Map<number, number>();
  dias.forEach((d) => { if (d.absences) { const n = parseDay(d.date)!.getMonth(); meses.set(n, (meses.get(n) ?? 0) + d.absences); } });
  const mes = [...meses].sort((a, b) => b[1] - a[1])[0];
  if (mes && meses.size > 1 && mes[1] >= 6 && mes[1] / lancadas > 0.35) add(0.9, { tipo: 'mes', mes: mes[0], faltas: mes[1], total: lancadas });

  // Com quem passou mais tempo: só conta se a matéria tem um professor só
  const profs = new Map<string, { aulas: number; materias: number }>();
  subjects.forEach((s) => { const p = professores[s.code]; if (p?.length === 1) { const x = profs.get(p[0]) ?? { aulas: 0, materias: 0 }; profs.set(p[0], { aulas: x.aulas + Math.max(0, s.workloadDone - s.absences), materias: x.materias + 1 }); } });
  const prof = [...profs].sort((a, b) => b[1].aulas - a[1].aulas)[0];
  if (prof && prof[1].aulas >= 20) add(0.7 + (prof[1].materias > 1 ? 0.7 : 0), { tipo: 'professor', nome: prof[0], ...prof[1] });
  if (geral.words.length >= 4) add(1, { tipo: 'assunto', palavras: geral.words });

  const comMedia = semestres.map((s) => ({ label: s.label, media: overallAverage(s.subjects) })).filter((x): x is { label: string; media: number } => x.media !== null);
  if (comMedia.length === 2) {
    const [a, b] = comMedia.map((x) => ({ ...x, media: Math.round(x.media) }));
    add(0.8 + cap(Math.abs(b.media - a.media) / 15, 1), { tipo: 'semestres', a, b });
  }

  // As horas abrem, os assuntos ficam para o fim e o resto vai do mais leve ao mais forte, para a história crescer
  const fixa = (t: Base['tipo']) => (t === 'horas' ? -1 : t === 'assunto' ? 1 : 0);
  const cenas = fatos.sort((a, b) => b.peso - a.peso).slice(0, MAX).sort((a, b) => fixa(a.cena.tipo) - fixa(b.cena.tipo) || a.peso - b.peso).map((f) => f.cena);

  const aprovadas = subjects.filter((s) => outlook(s).kind === 'passed').length;
  const noLimite = subjects.filter((s) => s.limit > 0 && s.absences / s.limit >= 0.7 && s.absences <= s.limit).length;
  const perfil: Perfil =
    presenca >= 0.95 ? 'relogio' :
    (media ?? 0) >= 85 ? 'foguete' :
    subjects.some((s) => s.finalExam !== null && outlook(s).kind === 'passed') || notas.filter((x) => outlook(x.s).kind === 'passed' && x.media < 65).length >= 2 ? 'milagre' :
    noLimite >= 2 ? 'estrategista' :
    saltos[0] && saltos[0].para - saltos[0].de >= 25 ? 'virada' :
    concentrado >= 0.45 && porDia[dia] >= 5 ? 'fantasma' : 'constante';

  return [
    { tipo: 'abertura', ano, ferias },
    ...cenas,
    { tipo: 'perfil', perfil, dia: perfil === 'fantasma' ? dia : null },
    { tipo: 'fim', resumo: { ano, presenca, aulas: assistidas, faltas, media: media !== null ? Math.round(media) : null, aprovadas, materias: subjects.length, sequencia: Math.max(seq.dias, streaks(dias).best) } },
  ];
}

// ---------- Textos ----------

const DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const PERFIS: Record<Perfil, { nome: string; serio: string; zueira: string[]; memes: string[] }> = {
  relogio: { nome: 'Relógio de ponto', serio: 'Você quase não faltou. Dá para acertar a hora pela sua chegada.', zueira: ['se você faltar um dia, mandam a polícia na sua casa', 'a cadeira já tem o seu formato'], memes: ['arrogante'] },
  foguete: { nome: 'Foguete', serio: 'Sua média ficou lá em cima o ano inteiro.', zueira: ['seu boletim constrange os outros boletins', 'a turma toda quer seu número, e não é por amizade'], memes: ['arrogante', 'eu-faria-esse-acordo'] },
  milagre: { nome: 'Milagre ambulante', serio: 'Quando apertou, você deu um jeito e passou.', zueira: ['você não estuda, você negocia', 'o professor ainda refaz a conta pra entender como você passou'], memes: ['homem-de-fe', 'probabilidade-fe'] },
  estrategista: { nome: 'Estrategista', serio: 'Usou as faltas quase até o limite, sem passar dele.', zueira: ['tratou as faltas como vale-refeição: não sobrou nenhuma', 'nunca foi preguiça, foi gestão de recursos'], memes: ['quem-nao-arrisca', 'nao-sobrou-nada'] },
  virada: { nome: 'Especialista em virada', serio: 'Começou mal e terminou muito melhor do que começou.', zueira: ['a primeira prova foi só pra dar emoção', 'começou como piada, terminou como ameaça'], memes: ['homem-de-fe', 'arrogante'] },
  fantasma: { nome: 'Fantasma', serio: 'Suas faltas têm dia certo na semana.', zueira: ['nesse dia a chamada é só pra confirmar sua ausência', 'dizem que já te viram por lá nesse dia. ninguém tem prova'], memes: ['vai-se-atrever', 'baixo-em-disposicao'] },
  constante: { nome: 'Constante', serio: 'Sem sustos: presença e notas no mesmo ritmo o ano todo.', zueira: ['nem drama, nem glória. a paz tem esse nome', 'o personagem estável do grupo. alguém tinha que ser'], memes: ['calma-meu-patrao', 'reflita'] },
};

export type Texto = { antes: string; titulo: string; depois: string };
const dm = (iso: string) => { const d = parseDay(iso)!; return `${d.getDate()} de ${MES[d.getMonth()]}`; };
const dura = (h: number) => { const d = Math.floor(h / 24), r = h % 24; return [d && `${d} ${d === 1 ? 'dia' : 'dias'}`, r && `${r} ${r === 1 ? 'hora' : 'horas'}`].filter(Boolean).join(' e '); };
const primeiro = (s: string) => s.split(' ').slice(0, 2).join(' ');

/** O que cada cena diz. A piada escolhida depende da pessoa e do ano: é sempre a mesma para ela, e varia entre colegas. */
export function texto(c: Cena, { nome, zueira, semente }: { nome: string; zueira: boolean; semente: string }): Texto {
  const uma = (l: string[]) => l[mix(hash(semente + c.tipo)) % l.length];
  const t = (antes: string, titulo: string, depois: string): Texto => ({ antes, titulo, depois });
  switch (c.tipo) {
    case 'abertura': return zueira
      ? t(c.ferias ? 'parabéns, você está de férias' : 'senta que lá vem história', `${nome}, seu ${c.ano}`, uma(['eu anotei tudo. as faltas também', 'nada aqui é invenção. infelizmente', 'prepara o coração e o histórico']))
      : t(c.ferias ? 'Parabéns, você está de férias' : 'Até aqui', `${nome}, seu ${c.ano}`, 'O ano que você viveu no IFRN, contado pelos seus dados.');
    case 'horas': return zueira
      ? t('você assistiu a', `${c.aulas} aulas`, `${dura(c.horas)} de cadeira, sem parar, contando a madrugada. ${uma(['a coluna mandou lembranças', 'dava pra ter aprendido a tocar sanfona', 'e teve gente que chamou isso de descanso'])}`)
      : t('Você assistiu a', `${c.aulas} aulas`, `Em ${c.dias} dias de aula. Sem intervalo, seriam ${dura(c.horas)} seguidos.`);
    case 'semana': return zueira
      ? t(`${c.faltas} das suas ${c.total} faltas foram`, `${c.dia === 0 || c.dia === 6 ? 'no' : 'na'} ${DIA[c.dia]}`, uma([`nenhuma por acaso`, `${DIA[c.dia]} é feriado municipal na sua cabeça`, `o que tem na ${DIA[c.dia]}? pode contar`]))
      : t(`${c.faltas} das suas ${c.total} faltas foram`, `${c.dia === 0 || c.dia === 6 ? 'no' : 'na'} ${DIA[c.dia]}`, 'Foi o dia em que mais ficou difícil aparecer.');
    case 'sequencia': return zueira
      ? t('sua maior sequência sem faltar', `${c.dias} dias`, `de ${dm(c.de)} a ${dm(c.ate)}. ${uma(['o que aconteceu com essa pessoa?', 'ninguém pediu, mas foi bonito', 'depois disso você lembrou que tinha cama'])}`)
      : t('Sua maior sequência sem faltar', `${c.dias} dias`, `De ${dm(c.de)} a ${dm(c.ate)}, você foi a todas as aulas.`);
    case 'emenda': return zueira
      ? t(`${c.faltas} faltas coladas em`, c.feriado, uma(['coincidência. claro', 'feriado de um dia é pra amador', 'o calendário propôs, você aceitou']))
      : t(`${c.faltas} faltas coladas em`, c.feriado, 'O feriado ficou maior para você.');
    case 'duelo': return zueira
      ? t('uma te amou, a outra nem tanto', `${c.alta.media} × ${c.baixa.media}`, uma(['mesma pessoa, mesmo cérebro, mesmo ano', 'relacionamento é isso: uns dão certo', 'uma foi vocação, a outra foi trauma']))
      : t('Do melhor ao mais difícil', `${c.alta.media} × ${c.baixa.media}`, 'Sua maior e sua menor média do ano.');
    case 'virada': return zueira
      ? t(c.nome, `${c.de} → ${c.para}`, uma(['o susto da primeira prova fez efeito', 'alguém descobriu onde ficava o caderno', 'medo também é método de estudo']))
      : t(c.nome, `${c.de} → ${c.para}`, `Você subiu ${c.para - c.de} pontos entre a primeira e a última etapa.`);
    case 'raspando': return zueira
      ? t(c.nome, `passou com ${c.media}`, uma(['quem tira mais que isso está desperdiçando', 'eficiência é entregar o necessário', 'a média era 60 e você respeitou a média']))
      : t(c.nome, `Passou com ${c.media}`, 'Foi apertado, mas valeu.');
    case 'inteira': return zueira
      ? t(c.nome, 'zero faltas', `${c.aulas} aulas, todas. ${uma(['tinha comida?', 'ou era paixão, ou era medo', 'nem o professor foi em todas'])}`)
      : t(c.nome, 'Zero faltas', `Foram ${c.aulas} aulas, e você estava em todas.`);
    case 'mes': return zueira
      ? t('o mês em que você sumiu', MES[c.mes], `${c.faltas} das ${c.total} faltas. ${uma(['chegaram a guardar seu lugar', 'espero que tenha sido uma viagem', 'a gente não vai perguntar'])}`)
      : t('Seu mês mais difícil', MES[c.mes], `${c.faltas} das suas ${c.total} faltas foram nele.`);
    case 'professor': return zueira
      ? t('quem mais aguentou você', primeiro(c.nome), `${c.aulas} aulas juntos${c.materias > 1 ? `, em ${c.materias} matérias` : ''}. ${uma(['já dá pra chamar pro aniversário', 'tem casamento que dura menos', 'manda um feliz natal'])}`)
      : t('Com quem você mais aprendeu', primeiro(c.nome), `${c.aulas} aulas juntos${c.materias > 1 ? `, em ${c.materias} matérias` : ''}.`);
    case 'assunto': return zueira
      ? t('o ano foi sobre', c.palavras[0].word, uma(['cita três coisas que você lembra. valendo', 'repetiram tanto que virou parente']))
      : t('O ano foi sobre', c.palavras[0].word, 'As palavras que mais apareceram no que os professores registraram.');
    case 'semestres': {
      const d = c.b.media - c.a.media;
      return zueira
        ? t(`${c.a.label} contra ${c.b.label}`, `${c.a.media} → ${c.b.media}`, d > 1 ? uma(['evolução. darwin choraria', 'o segundo semestre veio com atualização']) : d < -1 ? uma(['o cansaço também tira nota', 'vamos culpar o calor']) : 'mudou o semestre, você não')
        : t(`${c.a.label} e ${c.b.label}`, `${c.a.media} → ${c.b.media}`, d > 1 ? `Sua média geral subiu ${d} pontos no segundo semestre.` : d < -1 ? `Sua média geral caiu ${-d} pontos no segundo semestre.` : 'Sua média geral ficou estável o ano todo.');
    }
    case 'perfil': {
      const p = PERFIS[c.perfil];
      const titulo = c.perfil === 'fantasma' && c.dia !== null ? `Fantasma de ${DIA[c.dia]}` : p.nome;
      return zueira ? t('seu tipo de estudante', titulo.toLowerCase(), uma(p.zueira)) : t('Seu tipo de estudante', titulo, p.serio);
    }
    case 'fim': return zueira
      ? t(`${c.resumo.ano} acabou`, 'manda no grupo', 'antes que alguém mande o dele')
      : t(`Isso foi ${c.resumo.ano}`, 'Mostre para a turma', 'Uma imagem com o resumo do seu ano.');
  }
}
