// Horas de aula medidas em outras coisas. As durações são aproximadas: séries pela soma dos episódios, livros a 250
// palavras por minuto e a caminhada a 5 km/h (Pau dos Ferros fica a uns 389 km de Natal).
import { hash, mix } from './memes';

export type Arte = 'muralha' | 'vulcao' | 'escritorio' | 'deserto' | 'castelo' | 'pilha' | 'ressaca' | 'estrada' | 'copos' | 'palco';
type Item = { id: string; grupo: 'tela' | 'livro' | 'vida'; h: number; antes: string; nome: string; arte: Arte; serio: string; zueira: string };
export type Comparacao = Pick<Item, 'antes' | 'nome' | 'arte' | 'serio' | 'zueira'> & { vezes: number };

const ITENS: Item[] = [
  { id: 'got', grupo: 'tela', h: 70, antes: 'dava para ver', nome: 'as 8 temporadas de Game of Thrones', arte: 'muralha', serio: 'São 73 episódios.', zueira: 'e o final ia continuar ruim' },
  { id: 'office', grupo: 'tela', h: 99, antes: 'dava para ver', nome: 'as 9 temporadas de The Office', arte: 'escritorio', serio: 'São 201 episódios.', zueira: 'com grampeador na gelatina e tudo' },
  { id: 'bad', grupo: 'tela', h: 62, antes: 'dava para ver', nome: 'as 5 temporadas de Breaking Bad', arte: 'deserto', serio: 'São 62 episódios.', zueira: 'química você ia aprender' },
  { id: 'potter', grupo: 'tela', h: 19.7, antes: 'dava para ver', nome: 'os 8 filmes de Harry Potter', arte: 'castelo', serio: 'Quase 20 horas de filme.', zueira: 'e a carta não ia chegar' },
  { id: 'livros-potter', grupo: 'livro', h: 72, antes: 'dava para ler', nome: 'os 7 livros de Harry Potter', arte: 'pilha', serio: 'São umas 72 horas de leitura.', zueira: 'e dizer que o livro é melhor' },
  { id: 'aneis', grupo: 'livro', h: 32, antes: 'dava para ler', nome: 'a trilogia inteira de O Senhor dos Anéis', arte: 'vulcao', serio: 'Os três livros, umas 32 horas.', zueira: 'e nenhuma águia ia te dar carona' },
  { id: 'casmurro', grupo: 'livro', h: 4.5, antes: 'dava para ler', nome: 'Dom Casmurro, de Machado de Assis', arte: 'ressaca', serio: 'Umas 4 horas e meia de leitura.', zueira: 'e continuar sem saber se ela traiu' },
  { id: 'natal', grupo: 'vida', h: 78, antes: 'dava para ir a pé', nome: 'de Pau dos Ferros a Natal', arte: 'estrada', serio: 'São uns 389 km.', zueira: 'e chegar lá sem tênis' },
  { id: 'miojo', grupo: 'vida', h: 0.05, antes: 'dava para fazer', nome: 'miojo, um de cada vez', arte: 'copos', serio: 'A 3 minutos cada um.', zueira: 'nutricionistas odeiam esse número' },
  { id: 'evidencias', grupo: 'vida', h: 4.65 / 60, antes: 'dava para cantar', nome: 'Evidências do começo ao fim', arte: 'palco', serio: 'São uns 4 minutos e meio cada.', zueira: 'e negar as aparências em todas' },
];

/** Três comparações, uma de cada tipo, que caibam ao menos uma vez nas horas da pessoa. A mesma pessoa vê sempre as mesmas. */
export function comparar(horas: number, semente = ''): Comparacao[] {
  return (['tela', 'livro', 'vida'] as const).flatMap((grupo) => {
    const cabem = ITENS.filter((i) => i.grupo === grupo && horas >= i.h);
    // Muitas repetições de um filme curto perdem a graça: prefere o que cabe poucas vezes
    const boas = cabem.filter((i) => grupo === 'vida' || horas / i.h <= 12);
    const lista = boas.length ? boas : cabem.slice(0, 1);
    if (!lista.length) return [];
    const i = lista[mix(hash(semente + grupo)) % lista.length], n = horas / i.h;
    return [{ antes: i.antes, nome: i.nome, arte: i.arte, serio: i.serio, zueira: i.zueira, vezes: n >= 100 ? Math.round(n / 10) * 10 : Math.floor(n) }];
  });
}
export const vezes = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'vez' : 'vezes'}`;
