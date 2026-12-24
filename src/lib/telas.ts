// Nomes das telas e dos recursos contados no painel de uso. Usado pelo app (lib/uso.ts), pelo servidor (api/uso.ts)
// e pelo painel (pages/Admin.tsx): só o que está nestas listas é aceito, e nenhum nome leva código de matéria ou matrícula.

const ROTAS: [RegExp, string, string][] = [
  [/^\/$/, 'hoje', 'Hoje'],
  [/^\/disciplinas$/, 'materias', 'Matérias'],
  [/^\/disciplinas\/.+/, 'materia', 'Uma matéria'],
  [/^\/horario$/, 'horario', 'Horário'],
  [/^\/agenda$/, 'agenda', 'Agenda'],
  [/^\/voce$/, 'voce', 'Você'],
  [/^\/curso$/, 'curso', 'Linha do tempo do curso'],
  [/^\/conquistas$/, 'conquistas', 'Conquistas'],
  [/^\/retrospectiva$/, 'retrospectiva', 'Retrospectiva'],
  [/^\/semestre$/, 'semestre', 'Semestre novo'],
  [/^\/mensagens$/, 'mensagens', 'Mensagens'],
  [/^\/notificacoes$/, 'notificacoes', 'Notificações'],
  [/^\/servidores$/, 'servidores', 'Servidores'],
  [/^\/servidores\/.+/, 'servidor', 'Um servidor'],
  [/^\/campus$/, 'campus', 'Campus'],
  [/^\/figurinhas$/, 'figurinhas', 'Álbum de figurinhas'],
  [/^\/conector$/, 'conector', 'Conector'],
  [/^\/termos$/, 'termos', 'Termos e privacidade'],
  [/^\/sugestao$/, 'sugestao', 'Sugestões e problemas'],
];

/** O que a pessoa fez, além de abrir telas. */
const ACOES = {
  'retro-assistida': 'Assistiu à retrospectiva',
  'retro-enviada': 'Compartilhou a retrospectiva',
  'retro-link': 'Mandou o link da retrospectiva',
  'meme-trocado': 'Trocou o meme',
  'meme-enviado': 'Compartilhou um meme',
  'agenda-exportada': 'Exportou o horário',
} as const;
export type Acao = keyof typeof ACOES;

export const TELAS: Record<string, string> = Object.fromEntries(ROTAS.map(([, id, nome]) => [id, nome]));
export const RECURSOS: Record<string, string> = ACOES;
export const conhecido = (nome: string) => Object.hasOwn(TELAS, nome) || Object.hasOwn(RECURSOS, nome);

/** Tela de um endereço, ou null se ela não entra na conta (painel, diagnóstico, rota antiga). */
export const telaDe = (path: string) => ROTAS.find(([re]) => re.test(path))?.[1] ?? null;
