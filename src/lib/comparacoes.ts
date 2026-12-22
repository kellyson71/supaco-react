// Horas de aula medidas em outras coisas. As durações são aproximadas: séries pela soma dos episódios, livros a 250
// palavras por minuto e a caminhada a 5 km/h (Pau dos Ferros fica a uns 389 km de Natal).
import { hash, mix } from './memes';

export type Arte = 'espada' | 'caneca' | 'frasco' | 'oculos' | 'livro' | 'anel' | 'tenis' | 'miojo' | 'microfone';
type Item = { id: string; grupo: 'tela' | 'livro' | 'vida'; h: number; antes: string; nome: string; arte: Arte };
export type Comparacao = { antes: string; nome: string; vezes: number; arte: Arte };

const ITENS: Item[] = [
  { id: 'got', grupo: 'tela', h: 70, antes: 'dava para ver', nome: 'Game of Thrones inteiro', arte: 'espada' },
  { id: 'office', grupo: 'tela', h: 99, antes: 'dava para ver', nome: 'The Office inteiro', arte: 'caneca' },
  { id: 'bad', grupo: 'tela', h: 62, antes: 'dava para ver', nome: 'Breaking Bad inteiro', arte: 'frasco' },
  { id: 'potter', grupo: 'tela', h: 19.7, antes: 'dava para ver', nome: 'os 8 filmes de Harry Potter', arte: 'oculos' },
  { id: 'livros-potter', grupo: 'livro', h: 72, antes: 'dava para ler', nome: 'os 7 livros de Harry Potter', arte: 'livro' },
  { id: 'aneis', grupo: 'livro', h: 32, antes: 'dava para ler', nome: 'O Senhor dos Anéis', arte: 'anel' },
  { id: 'casmurro', grupo: 'livro', h: 4.5, antes: 'dava para ler', nome: 'Dom Casmurro', arte: 'livro' },
  { id: 'natal', grupo: 'vida', h: 78, antes: 'dava para ir a pé', nome: 'de Pau dos Ferros a Natal', arte: 'tenis' },
  { id: 'miojo', grupo: 'vida', h: 0.05, antes: 'dava para fazer', nome: 'miojo, um de cada vez', arte: 'miojo' },
  { id: 'evidencias', grupo: 'vida', h: 4.65 / 60, antes: 'dava para cantar', nome: 'Evidências', arte: 'microfone' },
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
    return [{ antes: i.antes, nome: i.nome, vezes: n >= 100 ? Math.round(n / 10) * 10 : Math.floor(n), arte: i.arte }];
  });
}
export const vezes = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'vez' : 'vezes'}`;
