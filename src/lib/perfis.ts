// Os tipos de estudante da retrospectiva. Quem é qual sai dos dados (lib/retro.ts); o desenho de cada um está em
// components/Personagem.tsx e a imagem da prévia do link em public/tipos/. Usado também pelo servidor (api/r.ts).

import type { PageMeta } from './seo';

export type Perfil = 'relogio' | 'foguete' | 'milagre' | 'virada' | 'minimalista' | 'estrategista' | 'emendador' | 'fantasma' | 'maratonista' | 'turista' | 'apaixonado' | 'constante';
type Dupla = [serio: string, zueira: string];
export type InfoPerfil = {
  nome: string;
  /** O que faz alguém cair neste tipo, na mesma ordem e com os mesmos números de lib/retro.ts. */
  como: string;
  serio: string;
  zueira: string[];
  /** Três linhas curtas, para a pessoa se reconhecer e mandar para alguém. */
  poder: Dupla;
  fraco: Dupla;
  frase: Dupla;
  /** Com quem faz dupla boa. */
  par: Perfil;
  porque: Dupla;
};

export const PERFIS: Record<Perfil, InfoPerfil> = {
  relogio: {
    nome: 'Relógio de ponto', como: 'Esteve em 95% das aulas ou mais', serio: 'Você quase não faltou. Dá para acertar a hora pela sua chegada.',
    zueira: ['se você faltar um dia, mandam a polícia na sua casa', 'a cadeira já tem o seu formato'],
    poder: ['Chegar antes de todo mundo', 'abrir a sala antes do vigia'], fraco: ['Dia de aula cancelada', 'aula cancelada sem avisar'], frase: ['“A chamada já foi?”', '“já fez a chamada?”'],
    par: 'fantasma', porque: ['Alguém tem que contar o que teve na aula', 'você vai, e ele pergunta o que perdeu'],
  },
  foguete: {
    nome: 'Foguete', como: 'Fechou o ano com média 85 ou mais', serio: 'Sua média ficou lá em cima o ano inteiro.',
    zueira: ['seu boletim constrange os outros boletins', 'a turma toda quer seu número, e não é por amizade'],
    poder: ['Entender na primeira explicação', 'transformar prova em formalidade'], fraco: ['Trabalho em grupo', 'trabalho em grupo (faz tudo sozinho)'], frase: ['“Fui mais ou menos”', '“fui mal” (tirou 97)'],
    par: 'minimalista', porque: ['Sobra ponto de um lado e falta do outro', 'a média dos dois dá uma pessoa normal'],
  },
  milagre: {
    nome: 'Milagre ambulante', como: 'Passou em alguma matéria na última chance, a prova final', serio: 'Quando apertou, você deu um jeito e passou.',
    zueira: ['você não estuda, você negocia', 'o professor ainda refaz a conta pra entender como você passou'],
    poder: ['Render sob pressão', 'ressuscitar na prova final'], fraco: ['O meio do semestre', 'qualquer data que não seja a última'], frase: ['“No fim dá certo”', '“confia”'],
    par: 'estrategista', porque: ['Um planeja, o outro acredita', 'um faz a conta, o outro faz a promessa'],
  },
  virada: {
    nome: 'Especialista em virada', como: 'Subiu 25 pontos ou mais em uma matéria', serio: 'Começou mal e terminou muito melhor do que começou.',
    zueira: ['a primeira prova foi só pra dar emoção', 'começou como piada, terminou como ameaça'],
    poder: ['Aprender com o susto', 'só liga na segunda etapa'], fraco: ['A primeira prova', 'toda primeira prova da história'], frase: ['“Agora vai”', '“agora é sério” (era mesmo)'],
    par: 'constante', porque: ['Montanha-russa precisa de chão', 'alguém tem que segurar esse coração'],
  },
  minimalista: {
    nome: 'Minimalista', como: 'Passou raspando em duas matérias ou mais', serio: 'Você entregou o necessário para passar, sem desperdício.',
    zueira: ['quem tira mais que a média está desperdiçando', 'você respeitou a média, e ela te respeitou de volta'],
    poder: ['Saber a conta exata', 'calcular a nota antes de estudar'], fraco: ['Arredondamento para baixo', 'o décimo que faltou'], frase: ['“Quanto eu preciso?”', '“quanto falta pra passar?”'],
    par: 'foguete', porque: ['Sobra ponto de um lado e falta do outro', 'ele tem ponto sobrando. pede com jeitinho'],
  },
  estrategista: {
    nome: 'Estrategista', como: 'Gastou quase todas as faltas em duas matérias, sem estourar', serio: 'Usou as faltas quase até o limite, sem passar dele.',
    zueira: ['tratou as faltas como vale-refeição: não sobrou nenhuma', 'nunca foi preguiça, foi gestão de recursos'],
    poder: ['Planilha de faltas', 'saber de cor quantas faltas restam'], fraco: ['Falta lançada em dobro', 'professor que lança falta em dobro'], frase: ['“Ainda posso faltar duas”', '“tenho saldo”'],
    par: 'milagre', porque: ['Um planeja, o outro acredita', 'você faz a conta, ele faz a promessa'],
  },
  emendador: {
    nome: 'Emendador profissional', como: 'Esticou um feriado para 5 dias ou mais', serio: 'Nenhum feriado seu terminou no dia certo.',
    zueira: ['pra você, feriado é só uma sugestão de início', 'vê uma terça de feriado e já enforca a segunda'],
    poder: ['Ler o calendário do ano em janeiro', 'achar feriado que nem existe'], fraco: ['Feriado no domingo', 'feriado que cai no domingo'], frase: ['“Vai ter aula na segunda?”', '“ninguém vai na sexta, né?”'],
    par: 'turista', porque: ['As malas já estão prontas', 'um escolhe a data, o outro o destino'],
  },
  fantasma: {
    nome: 'Fantasma', como: 'Quase metade das faltas cai no mesmo dia da semana', serio: 'Suas faltas têm dia certo na semana.',
    zueira: ['nesse dia a chamada é só pra confirmar sua ausência', 'dizem que já te viram por lá nesse dia. ninguém tem prova'],
    poder: ['Sumir sem ninguém notar', 'atravessar a semana sem ser visto'], fraco: ['Chamada oral', 'chamada nominal em voz alta'], frase: ['“O que teve ontem?”', '“perdi alguma coisa?”'],
    par: 'relogio', porque: ['Ele anota, você agradece', 'ele vai, você pergunta o que teve'],
  },
  maratonista: {
    nome: 'Maratonista', como: 'Ficou 25 dias de aula seguidos sem faltar', serio: 'Você emendou semanas inteiras sem perder uma aula.',
    zueira: ['foram semanas sem faltar. pisca se precisar de ajuda', 'esqueceram de te avisar que podia faltar'],
    poder: ['Resistência', 'viver de café e teimosia'], fraco: ['O dia seguinte à sequência', 'o dia em que a sequência quebra'], frase: ['“Não posso perder o ritmo”', '“se eu parar, não volto”'],
    par: 'apaixonado', porque: ['Os dois vão até o fim', 'dois exagerados, um banco de praça'],
  },
  turista: {
    nome: 'Turista', como: 'Falta bastante, em qualquer dia da semana', serio: 'Você passou por lá sempre que deu.',
    zueira: ['você não frequenta, você visita', 'na próxima, traz uma lembrancinha pra turma'],
    poder: ['Se virar com pouca informação', 'chegar no meio e fingir que entendeu'], fraco: ['O limite de 25%', 'os 25%'], frase: ['“Essa sala é nova?”', '“mudou o professor?”'],
    par: 'emendador', porque: ['As malas já estão prontas', 'ele escolhe a data, você o destino'],
  },
  apaixonado: {
    nome: 'Amor de uma matéria só', como: 'Foi muito melhor em uma matéria do que nas outras', serio: 'Uma matéria ganhou o seu melhor, muito acima das outras.',
    zueira: ['uma matéria ganhou flores. as outras, um bom dia', 'você não tem favorita, você tem romance'],
    poder: ['Mergulhar no que gosta', 'decorar o livro de uma matéria só'], fraco: ['Todas as outras matérias', 'as outras cinco matérias'], frase: ['“Essa eu faço com gosto”', '“essa aqui eu nem estudo, eu sinto”'],
    par: 'maratonista', porque: ['Os dois vão até o fim', 'dois exagerados, um banco de praça'],
  },
  constante: {
    nome: 'Paz interior', como: 'Não caiu em nenhum dos outros: um ano sem sustos', serio: 'Sem sustos: presença e notas no mesmo ritmo o ano todo.',
    zueira: ['nem drama, nem glória. a paz tem esse nome', 'o personagem estável do grupo. alguém tinha que ser'],
    poder: ['Não entrar em pânico', 'dormir na véspera da prova'], fraco: ['Contar uma história emocionante', 'não ter história pra contar'], frase: ['“Vai dar tudo certo”', '“relaxa”'],
    par: 'virada', porque: ['Montanha-russa precisa de chão', 'você é o chão da montanha-russa dele'],
  },
};
export const TIPOS = Object.keys(PERFIS) as Perfil[];

const DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const nomeDoPerfil = (p: Perfil, dia: number | null) => (p === 'fantasma' && dia !== null && DIA[dia] ? `Fantasma de ${DIA[dia]}` : PERFIS[p].nome);

// ---------- O link compartilhado ----------
// /r/2026-fantasma5-Marina: ano, tipo (com o dia, se for o fantasma) e primeiro nome. Mais nada: nem nota, nem falta.

export type Convite = { ano: number; perfil: Perfil; dia: number | null; nome: string };
/** Só letras, para o nome no link não virar recado nem marcação. */
const limpo = (nome: string) => nome.normalize('NFC').replace(/[^\p{L}]/gu, '').slice(0, 16);

export const caminhoDoConvite = ({ ano, perfil, dia, nome }: Convite) => `/r/${ano}-${perfil}${dia ?? ''}-${encodeURIComponent(limpo(nome.split(' ')[0]))}`;
export function lerConvite(caminho: string): Convite | null {
  let s = caminho.replace(/^\/r\//, '');
  try { s = decodeURIComponent(s); } catch { return null; }
  const m = s.match(/^(20\d\d)-([a-z]+)([0-6])?-([^/]*)$/u);
  if (!m || !Object.hasOwn(PERFIS, m[2])) return null;
  return { ano: Number(m[1]), perfil: m[2] as Perfil, dia: m[3] ? Number(m[3]) : null, nome: limpo(m[4]) };
}
/** Título, texto e imagem da prévia do link. */
export const paginaDoConvite = (c: Convite): PageMeta => ({
  path: caminhoDoConvite(c), name: 'Retrospectiva', title: tituloDoConvite(c), faq: [], particular: true,
  description: `E você, que tipo de estudante foi em ${c.ano}? Entre no Supaco e veja a sua retrospectiva.`,
  imagem: { url: `/tipos/${c.perfil}.jpg`, alt: `${PERFIS[c.perfil].nome}, um dos 12 tipos de estudante` },
});
export const tituloDoConvite = (c: Convite) => `${c.nome ? `A retrospectiva ${c.ano} de ${c.nome}` : `Retrospectiva ${c.ano}`}: ${nomeDoPerfil(c.perfil, c.dia)}`;
