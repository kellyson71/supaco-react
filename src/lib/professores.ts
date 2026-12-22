// Os prêmios de quem deu as aulas. Cada um sai de um número do diário ou do boletim, e cada professor leva no máximo um:
// só aparece quem se destacou.
import { currentAverage, PASS } from './grades';
import { parseDay } from './dates';
import { professoresDoAno, type MateriaDoAno } from './retro-fatos';
import type { DadosRetro } from './retro';
import { aulaMatchesSubject } from './suap';
import type { Trofeu } from './trofeus';

export type PremioDeProfessor = {
  /** O prêmio. */
  id: string; titulo: string;
  /** O troféu do ano que empresta a medalha e o meme. */
  medalha: string;
  nome: string; foto: string; valor: string; medida: string; serio: string; zueira: string;
  /** A matéria e o semestre. */
  onde: string;
};
const LIMITE = 6;
/** Os troféus das aulas que já têm professor viram prêmio dele, com um título que serve para qualquer pessoa. */
const DOS_TROFEUS: Record<string, { titulo: string; medida: string; peso: number }> = {
  fantasma: { titulo: 'Gasparzinho', medida: 'aulas registradas', peso: 9 },
  espera: { titulo: 'A nota vem aí', medida: 'dias sem a nota sair', peso: 8.5 },
  reprise: { titulo: 'Lá vamos nós de novo', medida: 'a mesma aula no diário', peso: 8 },
  extra: { titulo: 'Dois empregos', medida: 'aulas além do previsto', peso: 7 },
  amigo: { titulo: 'Quem mais viu você', medida: 'aulas juntos', peso: 4 },
};

export function professoresPremiados(dados: DadosRetro, trofeus: Trofeu[]): PremioDeProfessor[] {
  const { semestres, professores } = dados;
  const materias: MateriaDoAno[] = semestres.flatMap((x) => x.subjects.map((s) => ({ s, semestre: x.label })));
  // Com mais de um professor na matéria não dá para dizer de quem era a aula
  const turmas = materias.flatMap((m) => {
    const p = professores[m.s.code];
    if (p?.length !== 1) return [];
    const aulas = semestres.find((x) => x.label === m.semestre)!.aulas.filter((a) => aulaMatchesSubject(a, m.s));
    const textos = aulas.map((a) => (a.conteudo ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    return [{ m, p: p[0], aulas, registros: textos.length, letras: textos.length ? Math.round(textos.reduce((a, x) => a + x.length, 0) / textos.length) : 0, media: currentAverage(m.s) }];
  });
  type Turma = (typeof turmas)[number];
  const lista: (PremioDeProfessor & { peso: number })[] = [];
  const dar = (peso: number, id: string, titulo: string, medalha: string, x: Turma | undefined, valor: string | number, medida: string, serio: string, zueira: string) => {
    if (x) lista.push({ peso, id, titulo, medalha, nome: x.p.nome, foto: x.p.foto, valor: String(valor), medida, serio, zueira, onde: `${x.m.s.name}, ${x.m.semestre}` });
  };

  trofeus.forEach((t) => {
    const d = DOS_TROFEUS[t.id];
    if (d && t.professor) lista.push({ ...d, id: t.id, medalha: t.id, nome: t.professor.nome, foto: t.professor.foto, valor: t.valor, serio: t.id === 'reprise' ? `${t.medida} foi o conteúdo mais repetido.` : t.serio, zueira: t.id === 'reprise' ? `${t.medida}. copiou, colou e chamou de aula` : t.zueira, onde: t.onde ?? '' });
  });
  const django = turmas.map((x) => ({ x, n: new Set(x.aulas.filter((a) => /\bdjango\b/i.test(a.conteudo ?? '')).map((a) => a.data)).size })).sort((a, b) => b.n - a.n)[0];
  if (django?.n >= 3) dar(7.5, 'django', 'Embaixada do Django', 'django', django.x, django.n, 'aulas com Django', 'O framework apareceu o ano todo.', 'o D é mudo. as aulas, não');
  const sabado = turmas.map((x) => ({ x, n: new Set(x.aulas.filter((a) => parseDay(a.data)?.getDay() === 6).map((a) => a.data)).size })).sort((a, b) => b.n - a.n)[0];
  if (sabado?.n >= 3) dar(6, 'sabado', 'Escala 6x1', 'sabado', sabado.x, sabado.n, 'sábados com aula', 'Foi quem mais deu aula no sábado.', 'o fim de semana pediu demissão');
  // Quem escreve muito e quem escreve pouco no diário, em relação às outras matérias da pessoa
  const escritas = turmas.filter((x) => x.registros >= 8).sort((a, b) => b.letras - a.letras);
  if (escritas.length >= 3) {
    const meio = escritas[Math.floor(escritas.length / 2)].letras, ultima = escritas[escritas.length - 1];
    if (escritas[0].letras >= 40 && escritas[0].letras >= meio * 1.4) dar(5.5, 'escritor', 'Romance no diário', 'assunto', escritas[0], escritas[0].letras, 'letras por aula, em média', 'Foi o diário mais detalhado.', 'o diário de classe já dá um livro');
    if (ultima.letras <= 25 && ultima.letras <= meio * 0.75) dar(6.5, 'poucas', 'Poucas palavras', 'sumico', ultima, ultima.letras, 'letras por aula, em média', 'Foi o diário mais resumido.', 'escreveu o mínimo e entrou na moita');
  }
  const notas = turmas.filter((x): x is Turma & { media: number } => x.media !== null).sort((a, b) => b.media - a.media);
  if (notas.length >= 2) {
    const [melhor] = notas, pior = notas[notas.length - 1];
    if (pior.media < PASS + 10) dar(5, 'chefao', 'Chefão da fase', 'fogo', pior, Math.round(pior.media), 'foi a sua média', 'Foi a matéria mais difícil do seu ano.', 'tinha barra de vida e segunda forma');
    if (melhor.media >= 80) dar(4.5, 'mae', 'Coração de mãe', 'media', melhor, Math.round(melhor.media), 'foi a sua média', 'Foi a sua melhor média do ano.', 'ou você estudou, ou foi amor');
  }
  const saudade = turmas.filter((x) => x.m.s.absences >= 6).sort((a, b) => b.m.s.absences - a.m.s.absences)[0];
  dar(3.5, 'saudade', 'Saudade de você', 'sumido', saudade, saudade?.m.s.absences ?? 0, 'faltas suas', 'Foi a aula a que você mais faltou.', 'chamou seu nome na chamada e ouviu o eco');
  const [junto] = professoresDoAno(materias, professores);
  if (junto?.aulas >= 20) lista.push({ peso: 3, id: 'amigo', titulo: 'Quem mais viu você', medalha: 'amigo', nome: junto.nome, foto: junto.foto, valor: String(junto.aulas), medida: 'aulas juntos', serio: 'Foi com quem você mais teve aula.', zueira: 'nem com a família você passa tanto tempo', onde: junto.materias.map((x) => `${x.nome}, ${x.semestre}`).join(' e ') });

  const nomes = new Set<string>(), ids = new Set<string>();
  return lista.sort((a, b) => b.peso - a.peso).filter((x) => {
    if (nomes.has(x.nome) || ids.has(x.id)) return false;
    nomes.add(x.nome); ids.add(x.id);
    return true;
  }).slice(0, LIMITE).map(({ peso: _, ...x }) => x);
}
