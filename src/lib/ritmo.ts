// O tempo da retrospectiva. Cada tela dura o que se leva para ler o texto dela, com um pouco mais onde há desenho para ver.

/** Em segundos: o passo das animações, que acontecem uma depois da outra. */
export const BATIDA = 0.6;
/** Segundos para ler um texto: umas 190 palavras por minuto, mais o instante de achar onde ele está. */
export const ler = (...s: string[]) => 0.5 + s.join(' ').split(/\s+/).filter(Boolean).length / 3.2;

export class Relogio {
  private antes = 0;
  private desde: number | null = null;

  /** Segundos desde o começo, sem contar as pausas. */
  agora = () => this.antes + (this.desde === null ? 0 : (performance.now() - this.desde) / 1000);
  iniciar() { this.desde ??= performance.now(); }
  pausar() { this.antes = this.agora(); this.desde = null; }
}

/** O toque manual é imediato. O fato volta à grade e a próxima troca cai no início de um compasso. */
export function compassos(desde: number, minimo: { chamada: number; total: number }) {
  const acima = (s: number, passo: number) => Math.ceil(s / passo - 1e-8) * passo;
  const fato = acima(desde + minimo.chamada, BATIDA);
  const fim = acima(fato + (minimo.total - minimo.chamada), 4 * BATIDA);
  return { chamada: fato - desde, total: fim - desde, fim };
}
