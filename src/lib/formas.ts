// Formas ao redor de um centro, descritas pelo raio em cada ângulo. Servem de contorno (SVG) e de recorte (clip-path).

export type Raio = (a: number) => number;

/** Pétalas: `n` ondas de profundidade `d`. */
export const flor = (n: number, d: number): Raio => (a) => (1 + d * Math.cos(n * a)) / (1 + d);
/** Polígono de `n` lados com os cantos amaciados; `mole` vai de 0 (reto) a 1 (círculo). */
export const poligono = (n: number, mole = 0.35): Raio => (a) => {
  const p = (2 * Math.PI) / n, x = ((a % p) + p) % p;
  return (Math.cos(p / 2) / Math.cos(x - p / 2)) * (1 - mole) + mole * Math.cos(p / 2) + mole * (1 - Math.cos(p / 2)) * 0.5;
};
export const circulo: Raio = () => 1;

/** Contorno fechado em volta de (100, 100), para um viewBox de 200. */
export function contorno(raio: Raio, r = 92, pts = 180, giro = -Math.PI / 2): string {
  return Array.from({ length: pts }, (_, i) => {
    const a = (i / pts) * 2 * Math.PI, k = raio(a) * r;
    return `${i ? 'L' : 'M'}${(100 + Math.cos(a + giro) * k).toFixed(2)} ${(100 + Math.sin(a + giro) * k).toFixed(2)}`;
  }).join('') + 'Z';
}

const PTS = 90;
/** A mesma forma como recorte de tela, com o raio em vmax. O número de pontos é fixo para o navegador interpolar. */
export const recorte = (raio: Raio, r: number, giro = 0, x = 50, y = 50) => `polygon(${Array.from({ length: PTS }, (_, i) => {
  const a = (i / PTS) * 2 * Math.PI, k = raio(a) * r;
  return `calc(${x}% + ${(Math.cos(a + giro) * k).toFixed(2)}vmax) calc(${y}% + ${(Math.sin(a + giro) * k).toFixed(2)}vmax)`;
}).join(',')})`;

const suave = (t: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
const QUADROS = 14;
/** Uma sequência de recortes em que cada uma das `n` faixas entra um pouco depois da outra. */
const faixas = (n: number, desenha: (i: number, v: number) => string) => Array.from({ length: QUADROS }, (_, q) => {
  const t = q / (QUADROS - 1);
  return { clipPath: `polygon(${Array.from({ length: n }, (_, i) => desenha(i, suave(t * 1.6 - (i / n) * 0.6))).join(',')})` };
});

/** Entradas de cena. Cada uma é uma lista de quadros para `element.animate`. */
export const ENTRADAS: Record<string, () => Keyframe[]> = {
  flor: () => [{ clipPath: recorte(flor(8, 0.22), 0) }, { clipPath: recorte(flor(8, 0.22), 118, 0.9) }],
  persiana: () => faixas(6, (i, v) => { const x = (i * 100) / 6, w = v * (100 / 6 + 0.3); return `${x}% 0%,${x}% 100%,${x + w}% 100%,${x + w}% 0%`; }),
  canto: () => [{ clipPath: recorte(flor(12, 0.08), 0, 0, 100, 100) }, { clipPath: recorte(flor(12, 0.08), 168, -0.7, 100, 100) }],
  zíper: () => faixas(6, (i, v) => {
    const a = (i * 100) / 6, b = a + 100 / 6 + 0.3, w = v * 100;
    return i % 2 ? `0% ${a}%,${100 - w}% ${a}%,100% ${a}%,100% ${b}%,${100 - w}% ${b}%,${100 - w}% ${a}%,0% ${a}%,0% ${b}%` : `0% ${a}%,${w}% ${a}%,${w}% ${b}%,0% ${b}%`;
  }),
  trevo: () => [{ clipPath: recorte(flor(4, 0.28), 0, -0.8) }, { clipPath: recorte(flor(4, 0.28), 132, 0.2) }],
  diagonal: () => [{ clipPath: 'polygon(100% 0%, 100% 0%, 140% 100%, 140% 100%)' }, { clipPath: 'polygon(-40% 0%, 100% 0%, 140% 100%, 0% 100%)' }],
  volta: () => [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }],
};
export const ORDEM = ['flor', 'persiana', 'canto', 'zíper', 'trevo', 'diagonal'];
