// Os troféus do ano: os momentos que chamaram atenção, da pessoa e das aulas dela. Diferente das medalhas (lib/conquistas.ts),
// eles valem só para um ano e ninguém tenta ganhar: acontecem. Os das aulas contam o que o diário registrou.
import { overallAverage, currentAverage, outlook, officialGrades, PASS } from './grades';
import { inst } from './instituicao';
import { isoDay, parseDay } from './dates';
import { presenceByDay } from './semester';
import { assuntosDoAno, fimDeSemana, maiorSequencia, professoresDoAno, reprises, saltosDoAno, soma, type MateriaDoAno } from './retro-fatos';
import type { DadosRetro } from './retro';
import type { Metal } from './metais';

export type Trofeu = {
  id: string; nome: string;
  /** O que aconteceu, no tom sério e no de zueira. */
  serio: string; zueira: string;
  /** O número que rendeu o troféu, gravado na placa. */
  valor: string; medida: string;
  /** O motivo em poucas palavras, para a lista. */
  curto?: string;
  /** Troféu (os três do palco e os lendários) ou medalha. */
  taca: boolean;
  /** A matéria e o semestre, quando houver. */
  onde?: string;
  /** Quem dava a aula. Aparece só no app: a imagem compartilhada sai sem. */
  professor?: { nome: string; foto: string };
};

type Modelo = { nome: string; icon: string; metal: Metal; lado: 'voce' | 'aulas'; /** Como se ganha, para a prateleira vazia. */ como: string };
/** Todos os que existem, dos mais raros aos mais comuns. A foto de cada um está em public/trofeus. */
export const TROFEUS: Record<string, Modelo> = {
  reviravolta: { nome: 'Reviravolta acadêmica', icon: 'trending_up', metal: 'prisma', lado: 'voce', como: 'Começar abaixo da média e passar' },
  cem: { nome: 'Cérebro galáctico', icon: 'science', metal: 'prisma', lado: 'voce', como: 'Tirar 100 numa etapa' },
  presenca: { nome: 'Funcionário do mês', icon: 'badge', metal: 'prisma', lado: 'voce', como: 'Ter 95% de presença ou mais' },
  aprovado: { nome: 'Um brinde a mim', icon: 'celebration', metal: 'prisma', lado: 'voce', como: 'Passar em tudo no ano' },
  final: { nome: 'De pé no último round', icon: 'local_fire_department', metal: 'ouro', lado: 'voce', como: 'Passar na prova final' },
  evolucao: { nome: 'Arco de treinamento', icon: 'stairs', metal: 'ouro', lado: 'voce', como: 'Subir 20 pontos numa matéria' },
  media: { nome: 'Postura de campeão', icon: 'star', metal: 'ouro', lado: 'voce', como: 'Ter média geral de 85 ou mais' },
  stonks: { nome: 'Stonks', icon: 'monitoring', metal: 'ouro', lado: 'voce', como: 'Subir a média de um semestre para o outro' },
  maratona: { nome: 'Corre, Forrest', icon: 'bolt', metal: 'ouro', lado: 'voce', como: 'Ir a 15 dias de aula seguidos' },
  fiel: { nome: 'Nível Hachiko', icon: 'favorite', metal: 'ouro', lado: 'voce', como: 'Não faltar nenhuma vez numa matéria' },
  limite: { nome: 'Cálculo de precisão', icon: 'target', metal: 'prata', lado: 'voce', como: 'Chegar perto do limite de faltas sem estourar' },
  cravou: { nome: 'Perfeitamente equilibrado', icon: 'contrast', metal: 'prata', lado: 'voce', como: 'Passar com a média exata' },
  raspou: { nome: 'Desviou da bala', icon: 'running_with_errors', metal: 'prata', lado: 'voce', como: 'Passar por poucos pontos' },
  fogo: { nome: 'Tudo sob controle', icon: 'warning', metal: 'prata', lado: 'voce', como: 'Ter duas notas abaixo da média' },
  amigo: { nome: 'Amigo, estou aqui', icon: 'diversity_3', metal: 'prata', lado: 'voce', como: 'Ter duas matérias com o mesmo professor' },
  'sao-joao': { nome: 'Arraiá antecipado', icon: 'local_fire_department', metal: 'bronze', lado: 'voce', como: 'Faltar perto do São João' },
  natal: { nome: 'Então é Natal', icon: 'star', metal: 'bronze', lado: 'voce', como: 'Faltar perto do Natal' },
  carnaval: { nome: 'Bloco do eu sozinho', icon: 'celebration', metal: 'bronze', lado: 'voce', como: 'Faltar perto do Carnaval' },
  pascoa: { nome: 'Coelhinho sumiu', icon: 'favorite', metal: 'bronze', lado: 'voce', como: 'Faltar perto da Páscoa' },
  independencia: { nome: 'Independência ou sorte', icon: 'flag', metal: 'bronze', lado: 'voce', como: 'Faltar perto do 7 de setembro' },
  feriado: { nome: 'Mala pronta', icon: 'flight_takeoff', metal: 'bronze', lado: 'voce', como: 'Esticar um feriado' },
  sumico: { nome: 'Sumiço estratégico', icon: 'visibility_off', metal: 'bronze', lado: 'voce', como: 'Faltar sempre no mesmo dia da semana' },
  sumido: { nome: 'Cadê todo mundo?', icon: 'search', metal: 'bronze', lado: 'voce', como: 'Juntar as faltas num mês só' },
  django: { nome: 'Django Livre', icon: 'code', metal: 'ouro', lado: 'aulas', como: 'Ter Django em três aulas ou mais' },
  extra: { nome: 'Dois empregos', icon: 'schedule', metal: 'prata', lado: 'aulas', como: 'Ter uma matéria com mais aulas do que o previsto' },
  assunto: { nome: 'Tudo está conectado', icon: 'cable', metal: 'prata', lado: 'aulas', como: 'Ver o mesmo assunto em várias aulas' },
  fantasma: { nome: 'Professor Gasparzinho', icon: 'visibility_off', metal: 'bronze', lado: 'aulas', como: 'Ter uma matéria com bem menos aulas do que o previsto' },
  espera: { nome: 'Esperando a nota', icon: 'hourglass_empty', metal: 'bronze', lado: 'aulas', como: 'Ficar dez dias sem a nota de uma avaliação' },
  reprise: { nome: 'Lá vamos nós de novo', icon: 'replay', metal: 'bronze', lado: 'aulas', como: 'Ter a mesma aula registrada três vezes' },
  sabado: { nome: 'Escala 6x1', icon: 'weekend', metal: 'bronze', lado: 'aulas', como: 'Ter três sábados letivos' },
};
export const trofeuSrc = (id: string) => `/trofeus/${id}.webp`;

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
/** Os feriados que têm troféu próprio. Os outros dividem o da mala. */
const FERIADOS: [string, RegExp, string][] = [
  ['sao-joao', /s[ãa]o jo[ãa]o/i, 'o São João'], ['natal', /natal/i, 'o Natal'], ['carnaval', /carnaval/i, 'o Carnaval'],
  ['pascoa', /p[áa]scoa|paix[ãa]o|sexta-feira santa/i, 'a Páscoa'], ['independencia', /independ[êe]ncia/i, 'o 7 de setembro'],
];
const PESO: Record<Metal, number> = { prisma: 3, ouro: 2, prata: 1, bronze: 0 };

/** O motivo na lista, quando a medida inteira não cabe em duas linhas. */
const CURTO: Record<string, string> = {
  reviravolta: 'na mesma matéria', evolucao: 'pontos na matéria', cravou: 'de média exata', fogo: 'notas baixas', aprovado: 'aprovações', stonks: 'pontos de média', presenca: 'de presença',
  maratona: 'dias seguidos', fiel: 'aulas, zero falta', feriado: 'faltas no feriadão', independencia: 'faltas no feriadão', extra: 'aulas a mais', espera: 'dias sem a nota', reprise: 'a mesma aula', amigo: 'aulas juntos',
};

export function trofeus({ ano, semestres, feriados, professores, hoje = isoDay() }: DadosRetro): Trofeu[] {
  const aulas = semestres.flatMap((s) => s.aulas), dias = presenceByDay(aulas);
  const materias: MateriaDoAno[] = semestres.flatMap((x) => x.subjects.map((s) => ({ s, semestre: x.label })));
  const onde = ({ s, semestre }: MateriaDoAno) => `${s.name}, ${semestre}`;
  /** Só com um professor na matéria dá para dizer de quem era a aula. */
  const quem = (m: MateriaDoAno | undefined) => { const p = m && professores[m.s.code]; return p?.length === 1 ? p[0] : undefined; };
  const ganhos: { peso: number; t: Trofeu }[] = [];
  const dar = (id: string, valor: string | number, medida: string, serio: string, zueira: string, extra: { onde?: string; professor?: { nome: string; foto: string }; peso?: number } = {}) => {
    const { peso = 0, ...resto } = extra;
    ganhos.push({ peso: PESO[TROFEUS[id].metal] + peso, t: { id, taca: false, curto: CURTO[id], nome: TROFEUS[id].nome, valor: String(valor), medida, serio, zueira, ...resto } });
  };

  // ---------- Notas ----------
  const saltos = saltosDoAno(materias), salvo = saltos.find((x) => x.salvou);
  if (salvo) dar('reviravolta', `${salvo.de} → ${salvo.para}`, 'da primeira nota à última', 'Você começou abaixo da média e terminou aprovado.', 'apanhou o semestre inteiro e saiu de pé', { onde: `${salvo.nome}, ${salvo.semestre}`, peso: 2 });
  const salto = saltos.filter((x) => x !== salvo && x.para - x.de >= 20)[0];
  if (salto) dar('evolucao', `+${salto.para - salto.de}`, 'pontos na mesma matéria', `Você foi de ${salto.de} a ${salto.para}.`, 'uma montagem de treino resolveu tudo', { onde: `${salto.nome}, ${salto.semestre}` });
  const comMedia = materias.map((m) => ({ m, media: currentAverage(m.s), kind: outlook(m.s).kind })).filter((x): x is { m: MateriaDoAno; media: number; kind: typeof x.kind } => x.media !== null);
  const passou = comMedia.filter((x) => x.kind === 'passed');
  const naFinal = passou.find((x) => x.m.s.finalExam !== null);
  if (naFinal) dar('final', Math.round(naFinal.m.s.finalExam!), `na ${inst.prova}`, `Você foi até a ${inst.prova} e passou.`, 'sentou no canto do ringue, respirou e voltou', { onde: onde(naFinal.m) });
  const diretos = passou.filter((x) => x.m.s.finalExam === null);
  const cravou = diretos.find((x) => Math.round(x.media) === PASS), raspou = diretos.filter((x) => Math.round(x.media) > PASS && x.media < PASS + 5).sort((a, b) => a.media - b.media)[0];
  if (cravou) dar('cravou', PASS, 'de média, sem sobra', 'Você passou com a média exata.', 'nenhum ponto a mais, nenhum a menos. como tudo deve ser', { onde: onde(cravou.m) });
  if (raspou) dar('raspou', `+${Math.max(1, Math.round(raspou.media) - PASS)}`, 'acima da média', `Você passou com ${Math.round(raspou.media)}.`, `a reprovação passou voando e você só inclinou`, { onde: onde(raspou.m) });
  const oficiais = materias.flatMap((m) => officialGrades(m.s).flatMap((g) => (g === null ? [] : [{ m, g }])));
  const cem = oficiais.find((x) => x.g >= 100);
  if (cem) dar('cem', 100, 'numa etapa', 'Nota máxima.', 'enxergou o universo e ainda deu tempo de revisar', { onde: onde(cem.m), peso: 0.5 });
  const baixas = oficiais.filter((x) => x.g < PASS);
  if (baixas.length >= 2) dar('fogo', baixas.length, 'notas abaixo da média', 'Foi um ano de aperto, e você seguiu.', 'sala pegando fogo, cafezinho na mão', { peso: Math.min(0.8, baixas.length / 10) });
  const media = overallAverage(materias.map((m) => m.s));
  if (media !== null && media >= 85 && comMedia.length >= 3) dar('media', Math.round(media), 'de média geral', 'Uma das melhores médias possíveis.', 'nem pisca na hora da prova', { peso: 0.4 });
  if (materias.length >= 3 && passou.length === materias.length) dar('aprovado', passou.length, 'matérias, todas aprovadas', 'Você passou em tudo no ano.', 'ergue a taça, você merece', { peso: 0.6 });
  const porSemestre = semestres.map((s) => overallAverage(s.subjects));
  if (porSemestre.length === 2 && porSemestre[0] !== null && porSemestre[1] !== null && porSemestre[1] - porSemestre[0] >= 3) dar('stonks', `+${Math.round(porSemestre[1] - porSemestre[0])}`, `pontos de média entre ${semestres[0].label} e ${semestres[1].label}`, 'Sua média subiu de um semestre para o outro.', 'quem comprou suas ações em março está rico');

  // ---------- Presença ----------
  const total = dias.reduce((a, d) => a + d.lessons, 0), faltas = dias.reduce((a, d) => a + d.absences, 0);
  if (total >= 40 && 1 - faltas / total >= 0.95) dar('presenca', `${Math.round((1 - faltas / total) * 100)}%`, 'de presença no ano', 'Você quase não faltou.', 'com foto na parede e tudo', { peso: 0.3 });
  const seq = maiorSequencia(dias);
  if (seq.dias >= 15) dar('maratona', seq.dias, 'dias de aula seguidos', 'Sua maior sequência sem faltar.', 'começou a ir e simplesmente não parou', { peso: Math.min(0.8, seq.dias / 50) });
  const fiel = materias.filter((m) => m.s.workloadDone >= 20 && m.s.absences === 0).sort((a, b) => b.s.workloadDone - a.s.workloadDone)[0];
  if (fiel) dar('fiel', fiel.s.workloadDone, 'aulas, nenhuma falta', 'Você foi a todas.', 'chovesse ou fizesse sol, lá estava você', { onde: onde(fiel) });
  const beira = materias.filter((m) => m.s.limit > 0 && m.s.absences <= m.s.limit && m.s.absences / m.s.limit >= 0.7).sort((a, b) => b.s.absences / b.s.limit - a.s.absences / a.s.limit)[0];
  if (beira) {
    const sobra = beira.s.limit - beira.s.absences;
    dar('limite', `${beira.s.absences}/${beira.s.limit}`, 'faltas usadas', sobra ? `Você terminou a ${plural(sobra, 'falta', 'faltas')} do limite.` : 'Você usou exatamente o limite.', sobra ? `${sobra === 1 ? 'sobrou' : 'sobraram'} ${plural(sobra, 'falta', 'faltas')}. isso não é sorte, é engenharia` : 'usou tudo. nem a NASA pousa tão justo', { onde: onde(beira), peso: 0.9 * (beira.s.absences / beira.s.limit) });
  }
  const porDia = [0, 0, 0, 0, 0, 0, 0], porMes = Array<number>(12).fill(0);
  dias.forEach((d) => { const x = parseDay(d.date)!; porDia[x.getDay()] += d.absences; porMes[x.getMonth()] += d.absences; });
  const dia = porDia.indexOf(Math.max(...porDia)), mes = porMes.indexOf(Math.max(...porMes));
  if (porDia[dia] >= 5 && porDia[dia] / faltas >= 0.35) dar('sumico', porDia[dia], `faltas ${dia % 6 ? 'na' : 'no'} ${DIAS[dia]}`, `De ${faltas} faltas no ano, ${porDia[dia]} foram nesse dia.`, `${DIAS[dia]} chegando e você entrando na moita`, { peso: 0.7 });
  if (porMes[mes] >= 6 && porMes[mes] / faltas >= 0.35 && porMes.filter(Boolean).length > 1) dar('sumido', porMes[mes], `faltas em ${MESES[mes]}`, `Foi o mês em que você menos apareceu.`, `a turma em ${MESES[mes]}, procurando você`, { peso: 0.4 });

  // Cada dia de falta conta para um feriado só, o mais perto. São João e Natal quase nunca vêm na lista de feriados nacionais
  const datas = [...feriados.filter((f) => !/s[ãa]o jo[ãa]o|natal/i.test(f.name)), { date: `${ano}-06-24`, name: 'São João' }, { date: `${ano}-12-25`, name: 'Natal' }];
  const perto = new Map<string, { id: string; o: string; faltas: number }>();
  dias.filter((d) => d.absences > 0).forEach((d) => {
    const f = datas.map((x) => ({ x, n: (parseDay(x.date)!.getTime() - parseDay(d.date)!.getTime()) / 86_400_000 })).filter(({ n }) => n >= -2.1 && n <= 5.1).sort((a, b) => Math.abs(a.n) - Math.abs(b.n))[0]?.x;
    if (!f || (fimDeSemana(f.date) && !/s[ãa]o jo[ãa]o|natal|p[áa]scoa/i.test(f.name))) return;
    const dele = FERIADOS.find(([, r]) => r.test(f.name)), k = dele?.[0] ?? f.name;
    const y = perto.get(k) ?? { id: dele?.[0] ?? 'feriado', o: dele?.[2] ?? f.name, faltas: 0 };
    perto.set(k, { ...y, faltas: y.faltas + d.absences });
  });
  const PIADA: Record<string, string> = {
    'sao-joao': 'a fogueira chamou mais alto que a chamada', natal: 'o peru não ia assar sozinho', carnaval: 'o bloco saiu cedo e você já estava lá',
    pascoa: 'foi procurar ovo e não voltou', independencia: 'às margens do rio, longe da sala', feriado: 'o feriado era de um dia. a mala era de sete',
  };
  const usados = new Set<string>();
  [...perto.values()].filter((x) => x.faltas >= 2).sort((a, b) => b.faltas - a.faltas).forEach((x) => {
    if (usados.has(x.id) || usados.size >= 3) return;
    usados.add(x.id);
    dar(x.id, x.faltas, `faltas perto ${x.id === 'feriado' ? `do feriado: ${x.o}` : `d${x.o}`}`, 'Contando de cinco dias antes a dois dias depois.', PIADA[x.id], { peso: Math.min(0.9, x.faltas / 10) });
  });

  // ---------- As aulas e quem as deu ----------
  const previstas = materias.filter((m) => m.s.workload >= 20 && m.s.workloadDone > 0);
  const fechou = new Set(semestres.filter((s) => s.encerrado).map((s) => s.label));
  const menos = previstas.filter((m) => fechou.has(m.semestre) && m.s.workload - m.s.workloadDone >= 6 && m.s.workloadDone / m.s.workload <= 0.92).sort((a, b) => a.s.workloadDone / a.s.workload - b.s.workloadDone / b.s.workload)[0];
  if (menos) dar('fantasma', `${menos.s.workloadDone}/${menos.s.workload}`, 'aulas registradas', `Ficaram ${menos.s.workload - menos.s.workloadDone} aulas sem registro no diário.`, 'dizem que a aula existiu. ninguém tem prova', { onde: onde(menos), professor: quem(menos), peso: 1.4 });
  const mais = previstas.filter((m) => m.s.workloadDone - m.s.workload >= 4).sort((a, b) => b.s.workloadDone - b.s.workload - (a.s.workloadDone - a.s.workload))[0];
  if (mais) dar('extra', `+${mais.s.workloadDone - mais.s.workload}`, 'aulas além do previsto', `Eram ${mais.s.workload}, e foram ${mais.s.workloadDone}.`, 'a carga horária acabou e a aula não', { onde: onde(mais), professor: quem(mais), peso: 0.6 });
  // A nota que não saiu: a data da avaliação passou, e nem ela nem a etapa têm nota
  const devendo = semestres.flatMap((x) => x.subjects.flatMap((s) => (x.parciais?.[s.code] ?? []).flatMap((p) => {
    const d = parseDay(p.data);
    if (!d || p.nota !== null || officialGrades(s)[p.etapa - 1] != null) return [];
    return [{ m: { s, semestre: x.label }, dias: Math.round((parseDay(hoje)!.getTime() - d.getTime()) / 86_400_000) }];
  }))).filter((x) => x.dias >= 10 && x.dias <= 200).sort((a, b) => b.dias - a.dias)[0];
  if (devendo) dar('espera', devendo.dias, 'dias sem a nota sair', `A avaliação já passou, e a nota ainda não está no ${inst.sistema}.`, 'você já até esqueceu o que respondeu', { onde: onde(devendo.m), professor: quem(devendo.m), peso: 1.2 });
  const rep = reprises(aulas, materias);
  if (rep) dar('reprise', `${rep.vezes}×`, `“${rep.conteudo}”`, 'Foi o conteúdo mais repetido no diário.', 'copiou, colou e chamou de aula', { onde: `${rep.materia.nome}, ${rep.materia.semestre}`, professor: quem(materias.find((m) => m.s.name === rep.materia.nome && m.semestre === rep.materia.semestre)), peso: 1 });
  const sabados = dias.filter((d) => parseDay(d.date)!.getDay() === 6).length;
  if (sabados >= 3) dar('sabado', sabados, 'sábados com aula', 'O calendário pediu, e teve aula.', 'o fim de semana pediu demissão', { peso: 0.6 });
  const django = new Set(aulas.filter((a) => /\bdjango\b/i.test(a.conteudo ?? '')).map((a) => `${a.disciplina}${a.data}`)).size;
  if (django >= 3) dar('django', django, 'aulas com Django', 'O framework apareceu o ano todo.', 'o D é mudo. o professor, não', { peso: 0.8 });
  const [assunto] = assuntosDoAno(aulas, []).filter((x) => !/django|s[áa]bado/i.test(x.word) && x.word.toLowerCase() !== rep?.conteudo.toLowerCase());
  if (assunto && assunto.count >= 3) dar('assunto', `${assunto.count}×`, assunto.word, 'Foi o assunto que mais voltou.', 'você ainda vai sonhar com isso');
  const amigo = professoresDoAno(materias, professores).find((p) => p.materias.length > 1 && p.aulas >= 30);
  if (amigo) dar('amigo', amigo.aulas, 'aulas com a mesma pessoa', `Foram ${amigo.materias.length} matérias juntos.`, 'nem com a família você passa tanto tempo', { professor: { nome: amigo.nome, foto: amigo.foto }, onde: amigo.materias.map((x) => x.nome).join(' e ') });

  return comTacas(ganhos.sort((a, b) => b.peso - a.peso).map((g) => g.t));
}

export const PALCO = 3;
/** Os três primeiros são troféus, e os lendários também. O resto é medalha. */
export const comTacas = (l: Trofeu[]) => l.map((t, i) => ({ ...t, taca: i < PALCO || TROFEUS[t.id].metal === 'prisma' }));

export type EstadoDoDia = 'aula' | 'falta' | 'feriado' | 'livre' | 'depois';
export type DiaDoAno = { data: string; estado: EstadoDoDia };
/** O ano inteiro, um dia por vez. O que ainda não chegou fica marcado como `depois`. */
export function anoInteiro({ ano, semestres, feriados, hoje = isoDay() }: Pick<DadosRetro, 'ano' | 'semestres' | 'feriados' | 'hoje'>): DiaDoAno[] {
  const dias = new Map(presenceByDay(semestres.flatMap((s) => s.aulas)).map((d) => [d.date, d.absences > 0])), folga = new Set(feriados.map((f) => f.date));
  const out: DiaDoAno[] = [];
  for (let d = `${ano}-01-01`; d.startsWith(String(ano)); d = soma(d, 1)) {
    const faltou = dias.get(d);
    out.push({ data: d, estado: faltou !== undefined ? (faltou ? 'falta' : 'aula') : folga.has(d) ? 'feriado' : d > hoje ? 'depois' : 'livre' });
  }
  return out;
}
