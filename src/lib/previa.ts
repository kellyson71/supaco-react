// Prévia da grade de um semestre: como fica cada dia, onde sobra tempo e quando dá para dormir mais.
import { classesOn, toMin, type ClassItem, type Slot } from './schedule';

export type DiaPrevia = { d: number; items: ClassItem[]; aulas: number; inicio: number; fim: number };
export type Janela = { d: number; de: string; ate: string; min: number };
export type Previa = {
  dias: DiaPrevia[];
  aulas: number;
  /** Dia com mais aulas, se um só se destaca. */
  pesado: DiaPrevia | null;
  /** Dias úteis sem nenhuma aula. */
  livres: number[];
  /** Dia que começa mais tarde, se a diferença para o mais cedo compensar. */
  tarde: DiaPrevia | null;
  cedo: DiaPrevia | null;
  janelas: Janela[];
};

/** O almoço (12h às 13h) e a troca de turno (18h às 19h) não contam como janela. */
const JANELA = 60;

export function previa(subjects: { code: string; name: string; slots: Slot[] }[]): Previa {
  const dias = [1, 2, 3, 4, 5, 6].map((d): DiaPrevia => {
    const items = classesOn(subjects, d);
    return {
      d, items, aulas: items.reduce((a, c) => a + c.lessons, 0),
      inicio: Math.min(...items.map((c) => toMin(c.start))), fim: Math.max(...items.map((c) => toMin(c.end))),
    };
  }).filter((x) => x.d <= 5 || x.items.length);
  const cheios = dias.filter((x) => x.items.length);
  const porPeso = [...cheios].sort((a, b) => b.aulas - a.aulas);
  const porInicio = [...cheios].sort((a, b) => a.inicio - b.inicio);
  const cedo = porInicio[0] ?? null, tarde = porInicio[porInicio.length - 1] ?? null;
  return {
    dias, aulas: cheios.reduce((a, x) => a + x.aulas, 0),
    pesado: porPeso.length && porPeso[0].aulas > (porPeso[1]?.aulas ?? 0) ? porPeso[0] : null,
    livres: dias.filter((x) => x.d <= 5 && !x.items.length).map((x) => x.d),
    cedo, tarde: cedo && tarde && tarde.inicio - cedo.inicio >= 60 ? tarde : null,
    janelas: cheios.flatMap((x) => x.items.slice(1).flatMap((c, i): Janela[] => {
      const min = toMin(c.start) - toMin(x.items[i].end);
      return min > JANELA ? [{ d: x.d, de: x.items[i].end, ate: c.start, min }] : [];
    })),
  };
}
