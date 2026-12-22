// As piadas do modo zueira fora do "posso faltar?" (essas ficam em memes.ts). Uma por dia em cada lugar: abrir
// a mesma tela duas vezes não troca a frase, e amanhã ela já é outra.
import { absenceLevel, currentAverage, type GradeOutlook } from './grades';
import { hash, mix } from './memes';
import type { Subject } from './suap';

type Dados = { n?: number; nome?: string; proximo?: string };
type Frase = string | ((d: Dados) => string);

const FRASES = {
  // Saudações: vêm antes do nome ("acorda, Marina")
  madrugada: ['vai dormir', 'larga esse celular', 'são horas', 'o suap também dorme'],
  manha: ['acorda', 'levanta', 'bom dia só se for pra você', 'sobreviveu'],
  tarde: ['fala', 'almoçou', 'tá vivo ainda', 'diga lá'],
  noite: ['e aí', 'ainda de pé', 'boa noite nada', 'olha quem voltou'],

  feriado: ['feriado. hoje quem falta é o professor', 'feriado. a única falta que não conta', 'feriado. obrigado a quem quer que seja o homenageado'],
  livre: ['sem aula hoje. estudar é opcional, igual sempre foi', 'dia livre. aquele trabalho te mandou um abraço', 'nada hoje. aproveita antes que marquem reposição'],
  encerradas: ['acabou por hoje. você foi, isso já é muito', 'fim de expediente. o conhecimento assenta dormindo', 'livre. finge que vai revisar em casa'],

  aguardando: ['a chamada ainda não saiu. não é hora de ir no banheiro', 'sem chamada até agora. o professor tá te testando', 'nada lançado. senta direito e faz cara de quem entendeu'],
  presenca: ['presença garantida. agora pode dormir de olho aberto', 'presença na conta. o resto é bônus', 'tá presente. de corpo, pelo menos'],
  falta: ['levou falta. e olha que o app tá aberto', 'falta lançada. o banheiro demorou, né', 'falta. se você tá na sala, levanta a mão agora'],

  semPrazo: ['nada pra entregar. desconfia', 'zero prazos. algum professor tá tramando', 'nada em 14 dias. guarda essa tela, é rara'],
  semAviso: ['nenhuma novidade. o suap tá quieto demais', 'nada por aqui. sem notícia, boa notícia'],
  semMateria: ['nada nesse filtro. talvez seja bom sinal'],

  // Férias
  passou: [
    'passou em tudo. avisa em casa antes que perguntem',
    'passou em tudo. eu tinha os dados e mesmo assim me surpreendi',
    'nenhuma reprovação. as outras pendências da sua vida não são comigo',
    'passou em tudo. o grupo do trabalho foi você e todo mundo sabe',
  ],
  repetiu: [
    ({ n = 1 }) => (n === 1 ? 'uma matéria gostou tanto de você que pediu bis' : `${n} matérias gostaram tanto de você que pediram bis`),
    ({ proximo }) => `reprovação é problema do você de ${proximo ?? 'depois'}. hoje não`,
    'nem tudo passou. as férias passam também, aproveita',
  ],
  esperandoNota: [
    ({ n = 1 }) => `${n === 1 ? 'falta uma nota' : `faltam ${n} notas`}. o professor também entrou de férias, só esqueceu de avisar`,
    ({ n = 1 }) => `${n === 1 ? 'uma nota ainda não saiu' : `${n} notas ainda não saíram`}. atualizar a página não ajuda, eu já tentei`,
  ],
  ferias: [
    'a mochila tá no mesmo canto desde o último dia. tem uma banana lá dentro',
    'se o despertador das 6h tocou, foi por apego',
    'ninguém vai te perguntar nada sobre normalização hoje',
    'o suap tá aberto e não tem nada pra ver. você veio por saudade',
    'dica de férias: fecha esse app',
    'você podia adiantar os estudos. podia. não vai',
    'dormir até meio-dia ainda conta como rotina',
    'seu único horário hoje é o do almoço, e é flexível',
  ],
  contagem: [
    ({ n = 0 }) => `${n} dias. finge que não viu esse número`,
    ({ n = 0 }) => `${n} dias pra virar outra pessoa. ou a mesma, descansada`,
    ({ n = 0 }) => `faltam ${n} dias. dá tempo de prometer que esse semestre vai ser diferente`,
  ],
  quaseVoltando: [
    ({ n = 0 }) => `${n === 1 ? 'é amanhã' : `${n} dias`}. começa a procurar a mochila. e a vontade`,
    ({ n = 0 }) => `${n === 1 ? 'volta amanhã' : `volta em ${n} dias`}. o sono vai precisar de um fuso horário novo`,
  ],
} satisfies Record<string, Frase[]>;

export type Tema = keyof typeof FRASES;

/** A frase do dia para um lugar do app. `sal` separa itens parecidos na mesma tela (ex.: duas matérias). */
export function piada(tema: Tema, dados: Dados = {}, sal = ''): string {
  const lista: Frase[] = FRASES[tema];
  const dia = Math.floor(Date.now() / 86_400_000);
  const f = lista[mix(dia * 31 + hash(tema + sal)) % lista.length];
  return typeof f === 'string' ? f : f(dados);
}

/** Meme e comentário para a situação de uma matéria: o pior problema fala primeiro. */
export function reacao(s: Subject, o: GradeOutlook): { memes: string[]; frase: string } {
  const media = Math.round(currentAverage(s) ?? 0);
  const sobra = s.limit - s.absences;
  if (o.kind === 'passed') {
    return media >= 90
      ? { memes: ['arrogante'], frase: `${media} de média. insuportável` }
      : media < 65
        ? { memes: ['quem-nao-arrisca', 'homem-de-fe'], frase: `passou com ${media}. aqui não se desperdiça ponto` }
        : { memes: ['eu-faria-esse-acordo'], frase: `passou com ${media}. assina e sai andando` };
  }
  if (o.kind === 'failed') return { memes: ['tragico', 'como-vamos-contar-pra-ele', 'nao-ha-razoes-pra-sorrir'], frase: 'reprovou. a parte boa é que na próxima você já sabe onde fica a sala' };
  if (absenceLevel(s) === 'over') return { memes: ['alem-do-infinito', 'chega-acabou-a-graca'], frase: `${-sobra} além do limite de faltas. o professor vai te conhecer na formatura` };
  if (s.limit > 0 && sobra === 0) return { memes: ['nao-sobrou-nada', 'bom-argumento'], frase: 'acabaram as faltas. gripe agora só no recesso' };
  switch (o.kind) {
    case 'final': return { memes: ['homem-de-fe', 'probabilidade-fe'], frase: o.needed !== null ? `prova final, precisa de ${o.needed}. estuda ou reza, mas com método` : 'fez a final. agora é com o professor e com deus' };
    case 'secured': return { memes: ['baixo-em-disposicao', 'arrogante'], frase: 'já passou por nota. só falta aparecer' };
    case 'empty': return { memes: ['fim-nao-esta-proximo', 'calma-meu-patrao'], frase: 'sem nota ainda. tecnicamente você nunca errou nada' };
    case 'needs':
      if (o.needed > 100) return { memes: ['nao-sobrou-nada', 'evento-canonico'], frase: `precisa de ${o.needed} numa prova que vale 100. a final te espera` };
      if (o.needed > 75) return { memes: ['probabilidade-fe', 'e-os-guri'], frase: `precisa de ${o.needed}. não é impossível, é só improvável` };
      if (o.needed <= 40) return { memes: ['falte-meu-filho', 'baixo-em-disposicao'], frase: `precisa de ${o.needed}. escrever o nome já vale uns pontos` };
      return { memes: ['calma-meu-patrao', 'reflita'], frase: `precisa de ${o.needed}. dá, se você abrir o caderno antes da véspera` };
  }
}
