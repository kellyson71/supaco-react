// Conquistas: tudo sai do boletim, das aulas e do curso, nada é guardado. Se o SUAP corrigir um dado, a conquista acompanha.
import { PASS } from './grades';
import { aprovada, reprovada, type Degrau } from './curso';
import type { Cursada } from './suap';

export type Conquista = {
  id: string; icon: string; nome: string;
  /** O que fazer para ganhar, no tom sério e no de zueira. */
  como: string; zueira: string;
  feita: boolean;
  /** Onde aconteceu ("Banco de Dados, 2026.1"). */
  onde?: string;
  /** Quanto já andou, para as que se ganham aos poucos. */
  passo?: { n: number; de: number };
};
export type DadosConquistas = {
  cursadas: Cursada[];
  /** Semestres do mais antigo para o mais novo (os de lib/curso.ts, sem os futuros). */
  degraus: Degrau[];
  sequencia: number;
  /** De 0 a 1. */
  curso: number;
  /** Só para quem liga os memes. */
  album?: { n: number; de: number };
};

const nota = (c: Cursada) => Math.round(c.media ?? -1);
const onde = (c: Cursada | undefined) => (c ? `${c.name}, ${c.periodo}` : undefined);

export function conquistas({ cursadas, degraus, sequencia, curso, album }: DadosConquistas): Conquista[] {
  // Do semestre mais antigo para o mais novo: a primeira vez é a que conta
  const ok = cursadas.filter(aprovada).sort((a, b) => a.periodo.localeCompare(b.periodo));
  const comNota = ok.filter((c) => c.media !== null);
  const acha = (f: (c: Cursada) => boolean) => comNota.find(f);
  const fechados = degraus.filter((d) => d.materias.length > 0 && d.aprovadas + d.reprovadas === d.materias.length);
  const limpos = fechados.filter((d) => !d.reprovadas);
  const revanche = ok.find((c) => cursadas.some((r) => reprovada(r) && r.periodo < c.periodo && (r.sigla ? r.sigla === c.sigla : r.name === c.name)));
  const subida = degraus.find((d, i) => i > 0 && d.media !== null && degraus[i - 1].media !== null && d.media - degraus[i - 1].media! >= 5);
  const limite = (c: Cursada) => Math.floor(c.ch * 0.25);
  const raspou = ok.find((c) => c.ch > 0 && c.faltas > 0 && limite(c) - c.faltas >= 0 && limite(c) - c.faltas <= 2);
  const inteira = ok.find((c) => c.dadas >= 20 && c.faltas === 0);
  const final = ok.find((c) => c.final !== null);
  const noventas = comNota.filter((c) => nota(c) >= 90), dupla = noventas.find((c, i) => noventas.slice(0, i).some((x) => x.periodo === c.periodo));

  const um = (id: string, icon: string, nome: string, como: string, zueira: string, c: Cursada | undefined): Conquista => ({ id, icon, nome, como, zueira, feita: !!c, onde: onde(c) });
  const passo = (id: string, icon: string, nome: string, como: string, zueira: string, n: number, de: number, lugar?: string): Conquista =>
    ({ id, icon, nome, como, zueira, feita: n >= de, onde: n >= de ? lugar : undefined, passo: { n: Math.min(n, de), de } });

  return [
    um('primeira', 'flag', 'Primeira de muitas', 'Seja aprovado em uma matéria', 'passe em uma. só uma. eu espero', ok[0]),
    um('cravou', 'target', `${PASS} cravado`, `Passe com média exatamente ${PASS}`, 'nenhum ponto desperdiçado', acha((c) => nota(c) === PASS)),
    um('noventa', 'grade', 'Acima dos 90', 'Termine uma matéria com 90 ou mais', 'tire 90 e fique insuportável', acha((c) => nota(c) >= 90)),
    um('por-um', 'target', 'Por um ponto', 'Termine uma matéria com 89 ou 99', 'fique a um ponto do redondo e nunca supere', acha((c) => nota(c) === 89 || nota(c) === 99)),
    { id: 'dobradinha', icon: 'grade', nome: 'Dobradinha', como: 'Tire 90 ou mais em duas matérias do mesmo semestre', zueira: 'dois 90 no mesmo semestre. deixa um pouco pros outros', feita: !!dupla, onde: dupla?.periodo },
    passo('cinco-noventas', 'workspace_premium', 'Realeza', 'Termine cinco matérias com 90 ou mais', 'cinco vezes acima de 90. a coroa é por sua conta', noventas.length, 5, noventas[4]?.periodo),
    um('cem', 'workspace_premium', 'Nota 100', 'Termine uma matéria com média 100', 'tire 100. ninguém vai acreditar', acha((c) => nota(c) >= 100)),
    um('final', 'local_fire_department', 'Sobreviveu à final', 'Seja aprovado depois da prova final', 'passe na última chance possível', final),
    um('revanche', 'event_repeat', 'Revanche', 'Seja aprovado numa matéria que já reprovou você', 'volte e resolva essa pendência pessoal', revanche),
    um('inteira', 'verified', 'Nenhuma falta', 'Termine uma matéria sem faltar', 'vá em todas. todas mesmo', inteira),
    um('raspou', 'running_with_errors', 'No limite', 'Passe com duas faltas ou menos de sobra', 'use as faltas como quem usa cartão de crédito', raspou),
    { id: 'limpo', icon: 'task_alt', nome: 'Semestre limpo', como: 'Passe em tudo num semestre', zueira: 'termine um semestre sem dever nada a ninguém', feita: limpos.length > 0, onde: limpos[0]?.label },
    passo('tres-limpos', 'star', 'Três limpos', 'Passe em tudo em três semestres', 'uma vez é sorte. três é problema seu', limpos.length, 3, limpos[2]?.label),
    passo('cinco-limpos', 'task_alt', 'Faxina geral', 'Passe em tudo em cinco semestres', 'cinco semestres sem deixar sujeira pra trás', limpos.length, 5, limpos[4]?.label),
    { id: 'subida', icon: 'trending_up', nome: 'Subida', como: 'Suba a média geral 5 pontos de um semestre para o outro', zueira: 'melhore tanto que desconfiem', feita: !!subida, onde: subida?.label },
    passo('cinco-dias', 'bolt', 'Semana inteira', 'Vá a cinco dias de aula seguidos sem faltar', 'cinco dias seguidos. de propósito', sequencia, 5, `${sequencia} dias seguidos`),
    passo('dez-dias', 'bolt', 'Dez seguidos', 'Vá a dez dias de aula seguidos sem faltar', 'dez dias sem desculpa nenhuma', sequencia, 10, `${sequencia} dias seguidos`),
    passo('trinta-dias', 'how_to_reg', 'Trinta seguidos', 'Vá a trinta dias de aula seguidos sem faltar', 'trinta dias. o porteiro já sabe seu nome', sequencia, 30, `${sequencia} dias seguidos`),
    passo('cinquenta-dias', 'how_to_reg', 'Cinquenta seguidos', 'Vá a cinquenta dias de aula seguidos sem faltar', 'cinquenta dias. já pode votar no condomínio', sequencia, 50, `${sequencia} dias seguidos`),
    passo('dez-materias', 'menu_book', 'Dez matérias', 'Seja aprovado em dez matérias', 'dez. já dá pra se perder contando', ok.length, 10, ok[9]?.periodo),
    passo('vinte-cinco', 'inventory_2', 'Vinte e cinco matérias', 'Seja aprovado em vinte e cinco matérias', 'vinte e cinco. e lembra de quantas?', ok.length, 25, ok[24]?.periodo),
    passo('metade', 'contrast', 'Metade do caminho', 'Cumpra metade da carga horária do curso', 'agora desistir dá mais trabalho que terminar', Math.floor(curso * 100), 50),
    passo('reta', 'school', 'Reta final', 'Cumpra 90% da carga horária do curso', 'falta tão pouco que dá medo', Math.floor(curso * 100), 90),
    ...(album ? [passo('album', 'style', 'Álbum completo', 'Junte todas as figurinhas', 'veja todos os memes. sua vida acadêmica paga o preço', album.n, album.de)] : []),
  ];
}
