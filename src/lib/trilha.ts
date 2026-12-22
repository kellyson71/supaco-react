// A trilha da retrospectiva e o relógio dela. As cenas não seguem o áudio: as duas coisas seguem o mesmo relógio,
// que começa na primeira batida. Assim, sem som (mudo, sem rede, navegador que bloqueou), o ritmo é o mesmo.
// Música: "Siesta", de Jahzzar, licença CC BY-SA 3.0 (cortada no fim). O crédito aparece na capa e na última cena.

export const BATIDA = 60 / 110;
export const COMPASSO = 4;
export const CREDITO = { titulo: 'Siesta', autor: 'Jahzzar', licenca: 'CC BY-SA 3.0', url: 'https://freemusicarchive.org/music/Jahzzar/Travellers_Guide/Siesta/' };
const ARQUIVO = '/musica/siesta.mp3';
/** Onde cai a primeira batida no arquivo. A música toca inteira (56 compassos) e, se a história for mais longa, volta ao 33º. */
const INICIO = 0.0208, VOLTA = 32 * COMPASSO * BATIDA, FIM = 56 * COMPASSO * BATIDA;
const posicao = (t: number) => INICIO + (t < FIM ? t : VOLTA + ((t - FIM) % (FIM - VOLTA)));
const VOLUME = 0.55;

const KEY = 'supaco:retro:mudo';
export const estaMudo = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

let arquivo: Promise<ArrayBuffer | null> | undefined;
/** Começa a baixar antes do play, para a música já entrar na primeira batida. */
export function prepararTrilha() {
  arquivo ??= fetch(ARQUIVO).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null).then((b) => { if (!b) arquivo = undefined; return b; });
  return arquivo;
}

export class Trilha {
  private ctx?: AudioContext;
  private som?: AudioBuffer;
  private fonte?: AudioBufferSourceNode;
  private ganho?: GainNode;
  private antes = 0;
  private desde: number | null = null;
  private acabou = false;
  mudo = estaMudo();

  constructor() {
    try {
      this.ctx = new AudioContext();
      // Sem um toque antes, o navegador segura o som; quando soltar, a música entra no ponto certo
      this.ctx.onstatechange = () => { if (this.ctx?.state === 'running') this.tocar(); };
    } catch { /* sem Web Audio: segue só o relógio */ }
  }

  async carregar() {
    const b = await prepararTrilha();
    if (!b || !this.ctx || this.acabou) return;
    try { this.som = await this.ctx.decodeAudioData(b.slice(0)); this.tocar(); } catch { /* formato recusado */ }
  }

  /** Segundos desde a primeira batida, sem contar as pausas. */
  agora = () => this.antes + (this.desde === null ? 0 : (performance.now() - this.desde) / 1000);
  get andando() { return this.desde !== null; }

  iniciar() {
    if (this.andando || this.acabou) return;
    this.desde = performance.now();
    this.destravar();
    this.tocar();
  }
  pausar() {
    if (!this.andando) return;
    this.antes = this.agora();
    this.desde = null;
    this.calar(0.08);
  }
  /** Só funciona dentro de um toque ou de uma tecla. */
  destravar() { if (this.ctx?.state === 'suspended') void this.ctx.resume().catch(() => {}); }

  silenciar(mudo: boolean) {
    this.mudo = mudo;
    try { localStorage.setItem(KEY, mudo ? '1' : '0'); } catch { /* quota */ }
    if (this.ctx && this.ganho) this.ganho.gain.setTargetAtTime(mudo ? 0 : VOLUME, this.ctx.currentTime, 0.04);
  }

  private tocar() {
    const { ctx, som } = this;
    if (!ctx || !som || !this.andando || this.fonte || this.acabou || ctx.state !== 'running') return;
    const fonte = ctx.createBufferSource(), ganho = ctx.createGain();
    fonte.buffer = som;
    fonte.loop = true;
    fonte.loopStart = INICIO + VOLTA;
    fonte.loopEnd = INICIO + FIM;
    // O som sai um pouco depois de pedido (mais ainda em fone sem fio): começa adiantado por essa diferença
    const espera = 0.03 + Math.min(0.4, ctx.outputLatency || 0);
    ganho.gain.setValueAtTime(0, ctx.currentTime);
    ganho.gain.setTargetAtTime(this.mudo ? 0 : VOLUME, ctx.currentTime + 0.03, 0.03);
    fonte.connect(ganho).connect(ctx.destination);
    fonte.start(ctx.currentTime + 0.03, posicao(this.agora() + espera));
    this.fonte = fonte;
    this.ganho = ganho;
  }
  private calar(s: number) {
    if (this.ctx && this.ganho && this.fonte) {
      this.ganho.gain.cancelScheduledValues(this.ctx.currentTime);
      this.ganho.gain.setTargetAtTime(0, this.ctx.currentTime, s / 3);
      this.fonte.stop(this.ctx.currentTime + s * 1.5);
    }
    this.fonte = this.ganho = undefined;
  }
  encerrar() {
    this.acabou = true;
    this.desde = null;
    this.calar(0.5);
    const ctx = this.ctx;
    if (ctx) { ctx.onstatechange = null; setTimeout(() => void ctx.close().catch(() => {}), 900); }
  }
}
