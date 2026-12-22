// Os prêmios de quem deu as aulas: o que o diário conta sobre cada professor, do momento em que a aula foi lançada ao tamanho
// do texto. Nada aqui fala da nota ou da falta do aluno. Cada um leva um prêmio principal; o resto entra como "também".
import { parseDay } from './dates';
import { inst } from './instituicao';
import { entre, lancamentos, type Lancamento } from './registro';
import type { DadosRetro } from './retro';
import { aulaMatchesSubject } from './suap';
import type { Trofeu } from './trofeus';

/** Uma aula no desenho: quando foi e quando entrou no diário, de 0 a 1 no semestre. `forte`: é uma das que renderam o prêmio. */
export type Ponto = { aula: number; diario: number; forte: boolean };
export type PremioDeProfessor = {
  /** O prêmio. */
  id: string; titulo: string;
  /** O troféu do ano que empresta a medalha e o meme, e o ícone para quem não usa meme. */
  medalha: string; icone?: string;
  nome: string; foto: string; valor: string; medida: string; serio: string; zueira: string;
  /** A matéria e o semestre. */
  onde: string;
  linha?: Ponto[];
  /** Os outros fatos do mesmo professor. */
  tambem: { titulo: string; valor: string; medida: string }[];
};
const LIMITE = 6;
/** Os troféus das aulas que já têm professor viram prêmio dele, com um título que serve para qualquer pessoa. */
const DOS_TROFEUS: Record<string, { titulo: string; medida: string; peso: number }> = {
  fantasma: { titulo: 'Gasparzinho', medida: 'aulas registradas', peso: 8.6 },
  espera: { titulo: 'A nota vem aí', medida: 'dias sem a nota sair', peso: 8.5 },
  reprise: { titulo: 'Lá vamos nós de novo', medida: 'a mesma aula no diário', peso: 8 },
  extra: { titulo: 'Dois empregos', medida: 'aulas além do previsto', peso: 7 },
};
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dm = (iso: string) => { const d = parseDay(iso)!; return `${d.getDate()} de ${MESES[d.getMonth()]}`; };
const maior = <T,>(l: T[], n: (x: T) => number): T | undefined => [...l].sort((a, b) => n(b) - n(a))[0];

export function professoresPremiados(dados: DadosRetro, trofeus: Trofeu[]): PremioDeProfessor[] {
  const { semestres, professores } = dados;
  const registro = lancamentos(semestres.flatMap((s) => s.aulas), dados.hoje ?? '9999-12-31') ?? [];
  // Com mais de um professor na matéria não dá para dizer de quem era a aula
  const turmas = semestres.flatMap((sem) => sem.subjects.flatMap((s) => {
    const p = professores[s.code];
    if (p?.length !== 1) return [];
    const aulas = sem.aulas.filter((a) => aulaMatchesSubject(a, s)), minhas = new Set(aulas);
    const textos = aulas.map((a) => (a.conteudo ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    const porDia = new Map<string, number>();
    aulas.forEach((a) => porDia.set(a.data, (porDia.get(a.data) ?? 0) + a.qtd_aulas));
    return [{
      s, semestre: sem.label, p: p[0], aulas, porDia, lancadas: registro.filter((x) => minhas.has(x.aula)), registros: textos.length,
      letras: textos.length ? Math.round(textos.reduce((a, x) => a + x.length, 0) / textos.length) : 0,
      provas: (sem.parciais?.[s.code] ?? []).length, materiais: dados.materiais?.[s.code] ?? 0,
    }];
  }));
  type Turma = (typeof turmas)[number];
  const lista: (Omit<PremioDeProfessor, 'tambem'> & { peso: number })[] = [];
  type Extra = Partial<Pick<PremioDeProfessor, 'icone' | 'linha'>>;
  const dar = (peso: number, id: string, titulo: string, medalha: string, x: Turma, valor: string | number, medida: string, serio: string, zueira: string, extra: Extra = {}) => {
    lista.push({ peso, id, titulo, medalha, nome: x.p.nome, foto: x.p.foto, valor: String(valor), medida, serio, zueira, onde: `${x.s.name}, ${x.semestre}`, ...extra });
  };
  const linha = (x: Turma, forte: (l: Lancamento) => boolean): Ponto[] => {
    const datas = x.lancadas.flatMap((l) => [l.aula.data, l.dia]).sort(), ini = datas[0], total = Math.max(1, entre(ini, datas[datas.length - 1]));
    return x.lancadas.map((l) => ({ aula: entre(ini, l.aula.data) / total, diario: entre(ini, l.dia) / total, forte: forte(l) }));
  };

  // ---------- Quando a aula entrou no diário ----------
  turmas.forEach((x) => {
    const lotes = new Map<number, Lancamento[]>();
    x.lancadas.forEach((l) => lotes.set(l.lote, [...(lotes.get(l.lote) ?? []), l]));
    const dias = (l: Lancamento[]) => new Set(l.map((y) => y.aula.data)).size;
    const lote = maior([...lotes.values()], dias);
    if (lote && dias(lote) >= 4) {
      const n = dias(lote), pior = maior(lote, (l) => l.atraso)!, ultimo = x.lancadas.filter((l) => l.aula.id < lote[0].aula.id).pop();
      const silencio = ultimo ? entre(ultimo.ate, lote[0].de) : 0;
      const atrasada = pior.atraso >= 3 ? `A mais antiga era de ${dm(pior.aula.data)}, pelo menos ${pior.atraso} dias antes.` : 'Foram registrados um atrás do outro.';
      dar(9.4 + Math.min(1, n / 20), 'mutirao', 'Mutirão do diário', 'fogo', x, n, 'dias de aula lançados de uma vez', silencio >= 21 ? `Foram uns ${silencio} dias sem lançar nada. ${atrasada}` : atrasada,
        silencio >= 21 ? `sumiu do diário por uns ${silencio} dias e voltou com tudo pronto` : 'sentou, estralou os dedos e resolveu a vida', { icone: 'bolt', linha: linha(x, (l) => l.lote === lote[0].lote) });
    }
    const cedo = x.lancadas.filter((l) => l.atraso <= -3), longe = maior(cedo, (l) => -l.atraso);
    if (longe) dar(9.6 + Math.min(0.9, cedo.length / 10), 'futuro', 'Direto do futuro', 'limite', x, new Set(cedo.map((l) => l.aula.data)).size, cedo.length === 1 ? 'aula lançada antes de acontecer' : 'aulas lançadas antes de acontecer',
      `A de ${dm(longe.aula.data)} já estava no diário pelo menos ${-longe.atraso} dias antes.`, `a aula de ${dm(longe.aula.data)} já estava no diário uns ${-longe.atraso} dias antes. passa os números da mega`, { icone: 'schedule', linha: linha(x, (l) => l.atraso <= -3) });
    const tarde = maior(x.lancadas, (l) => l.atraso);
    if (tarde && tarde.atraso >= 10) dar(8.8 + Math.min(0.5, tarde.atraso / 200), 'atraso', 'Diário retroativo', 'espera', x, `${tarde.atraso}+`, 'dias para lançar uma aula', `A aula de ${dm(tarde.aula.data)} só entrou no diário em ${dm(tarde.dia)} ou depois.`, 'lembrou da aula igual a gente lembra de senha antiga', { icone: 'hourglass_empty', linha: linha(x, (l) => l === tarde) });
  });
  const pontuais = turmas.filter((x) => x.lancadas.length >= 10).map((x) => ({ x, n: x.lancadas.filter((l) => Math.abs(l.atraso) <= 1).length })).filter(({ x, n }) => n / x.lancadas.length >= 0.9);
  const relogio = maior(pontuais, ({ x, n }) => n / x.lancadas.length + n / 1000);
  if (relogio) dar(8.2, 'pontual', 'Relógio suíço', 'presenca', relogio.x, `${relogio.n}/${relogio.x.lancadas.length}`, 'registros feitos em dia', 'Foi quem manteve o diário mais em dia.', 'a aula acaba e o diário já está pronto. assusta', { icone: 'target', linha: linha(relogio.x, (l) => Math.abs(l.atraso) <= 1) });

  // ---------- O que está escrito nele ----------
  trofeus.forEach((t) => {
    const d = DOS_TROFEUS[t.id];
    if (d && t.professor) lista.push({ ...d, id: t.id, medalha: t.id, nome: t.professor.nome, foto: t.professor.foto, valor: t.valor, serio: t.id === 'reprise' ? `${t.medida} foi o conteúdo mais repetido.` : t.serio, zueira: t.id === 'reprise' ? `${t.medida}. copiou, colou e chamou de aula` : t.zueira, onde: t.onde ?? '' });
  });
  const noDia = (x: Turma, dia: number) => [...x.porDia.keys()].filter((d) => parseDay(d)?.getDay() === dia).sort();
  const domingo = maior(turmas, (x) => noDia(x, 0).length), domingos = domingo ? noDia(domingo, 0) : [];
  if (domingo && domingos.length) dar(8.7, 'domingo', 'Domingou', 'sabado', domingo, domingos.length, domingos.length === 1 ? 'aula com data de domingo' : 'aulas com data de domingo', `${domingos.length === 1 ? 'Foi' : 'A primeira foi'} em ${dm(domingos[0])}.`, `${dm(domingos[0])}, domingo. alguém foi?`);
  const cheio = (x: Turma) => Math.max(0, ...x.porDia.values()), infinita = maior(turmas, cheio);
  if (infinita && cheio(infinita) >= 6) {
    const dia = [...infinita.porDia].find(([, n]) => n === cheio(infinita))![0];
    dar(7.8, 'infinita', 'Aula infinita', 'maratona', infinita, cheio(infinita), 'aulas num dia só', `Todas com a data de ${dm(dia)}.`, `${dm(dia)}: começou a aula e simplesmente não parou`);
  }
  const django = maior(turmas.map((x) => ({ x, n: new Set(x.aulas.filter((a) => /\bdjango\b/i.test(a.conteudo ?? '')).map((a) => a.data)).size })), (y) => y.n);
  if (django && django.n >= 3) dar(7.5, 'django', 'Embaixada do Django', 'django', django.x, django.n, 'aulas com Django', 'O framework apareceu o ano todo.', 'o D é mudo. as aulas, não');
  const sabado = maior(turmas, (x) => noDia(x, 6).length);
  if (sabado && noDia(sabado, 6).length >= 3) dar(6, 'sabado', 'Escala 6x1', 'sabado', sabado, noDia(sabado, 6).length, 'sábados com aula', 'Foi quem mais deu aula no sábado.', 'o fim de semana pediu demissão');
  // Quem escreve muito e quem escreve pouco, em relação às outras matérias da pessoa
  const escritas = turmas.filter((x) => x.registros >= 8).sort((a, b) => b.letras - a.letras);
  if (escritas.length >= 3) {
    const meio = escritas[Math.floor(escritas.length / 2)].letras, ultima = escritas[escritas.length - 1];
    if (escritas[0].letras >= 40 && escritas[0].letras >= meio * 1.4) dar(5.5, 'escritor', 'Romance no diário', 'assunto', escritas[0], escritas[0].letras, 'letras por aula, em média', 'Foi o diário mais detalhado.', 'o diário de classe já dá um livro');
    if (ultima.letras <= 25 && ultima.letras <= meio * 0.75) dar(6.5, 'poucas', 'Poucas palavras', 'sumico', ultima, ultima.letras, 'letras por aula, em média', 'Foi o diário mais resumido.', 'escreveu o mínimo e entrou na moita');
  }
  const provas = maior(turmas, (x) => x.provas), arquivos = maior(turmas, (x) => x.materiais);
  if (provas && provas.provas >= 5) dar(5.8, 'provas', 'Valendo nota', 'limite', provas, provas.provas, 'avaliações na mesma matéria', 'Foi quem mais marcou avaliação.', 'respirou, já é avaliação');
  if (arquivos && arquivos.materiais >= 8) dar(5.2, 'materiais', 'Pasta infinita', 'assunto', arquivos, arquivos.materiais, `materiais no ${inst.sistema}`, 'Foi quem mais publicou material.', 'o pendrive não aguentou, foi tudo pro sistema');
  const horas = maior(turmas, (x) => x.s.workloadDone);
  if (horas && horas.s.workloadDone >= 40) dar(3, 'horas', 'Banco de horas', 'extra', horas, `${Math.round((horas.s.workloadDone * inst.minutosAula) / 60)}h`, 'de aula no diário', 'Foi quem mais registrou horas.', 'o diário já pode pedir hora extra');

  // O prêmio mais forte de cada um; e cada prêmio sai uma vez, a não ser como "também"
  const nomes = new Set<string>(), ids = new Set<string>();
  lista.sort((a, b) => b.peso - a.peso);
  return lista.filter((x) => {
    if (nomes.has(x.nome) || ids.has(x.id)) return false;
    nomes.add(x.nome); ids.add(x.id);
    return true;
  }).slice(0, LIMITE).map(({ peso: _, ...x }) => ({ ...x, tambem: lista.filter((y) => y.nome === x.nome && y.id !== x.id).filter((y, i, l) => l.findIndex((z) => z.id === y.id) === i).slice(0, 3).map(({ titulo, valor, medida }) => ({ titulo, valor, medida })) }));
}
