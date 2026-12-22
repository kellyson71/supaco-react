// Transforma a resposta do "posso faltar?" numa imagem para mandar no grupo: veredito gigante, meme e frase.
import { memeSrc, type Verdict } from './memes';

const W = 1080, H = 1350, M = 72;
const COR: Record<Verdict, string> = { pode: 'success', depende: 'warning', 'melhor-nao': 'error', zerou: 'error', estourou: 'error' };

/** Quebra o texto em linhas que cabem em `max`. */
function linhas(g: CanvasRenderingContext2D, texto: string, max: number): string[] {
  const out: string[] = [];
  let atual = '';
  for (const p of texto.split(' ')) {
    const t = atual ? `${atual} ${p}` : p;
    if (atual && g.measureText(t).width > max) { out.push(atual); atual = p; } else atual = t;
  }
  return [...out, atual];
}

export async function compartilharFigurinha({ meme, titulo, frase, cor }: { meme: string; titulo: string; frase: string; cor: Verdict }): Promise<void> {
  const css = getComputedStyle(document.documentElement);
  const v = (n: string) => css.getPropertyValue(n).trim();
  const fonte = getComputedStyle(document.body).fontFamily;
  const img = new Image();
  img.src = memeSrc(meme);
  await Promise.all([img.decode(), document.fonts.ready]);

  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d')!;
  g.fillStyle = v(`--c-${COR[cor]}-container`);
  g.fillRect(0, 0, W, H);
  g.fillStyle = v(`--c-${COR[cor]}-on-container`);

  // Veredito: o maior tamanho que cabe na largura
  let px = 300;
  do { px -= 10; g.font = `700 ${px}px ${fonte}`; } while (g.measureText(titulo).width > W - M * 2);
  g.textBaseline = 'alphabetic';
  g.fillText(titulo, M - px * 0.04, M + px * 0.8);
  const topo = M + px * 0.8 + 70;

  g.font = `600 54px ${fonte}`;
  const texto = linhas(g, frase, W - M * 2).slice(0, 5);
  const base = H - M - 60 - (texto.length - 1) * 64;
  texto.forEach((l, i) => g.fillText(l, M, base + i * 64));
  g.font = `600 32px ${fonte}`;
  g.globalAlpha = 0.7;
  g.fillText('supaco.vercel.app', M, H - 56);
  g.globalAlpha = 1;

  // A figurinha ocupa o que sobra entre os dois textos, torta e com borda branca
  const lado = Math.min(W - M * 3, base - topo - 110);
  const escala = lado / Math.max(img.width, img.height);
  const w = img.width * escala, h = img.height * escala;
  g.save();
  g.translate(W / 2, topo + lado / 2);
  g.rotate(-0.05);
  g.shadowColor = 'rgb(0 0 0 / .35)'; g.shadowBlur = 50; g.shadowOffsetY = 20;
  g.fillStyle = '#fff';
  g.beginPath(); g.roundRect(-w / 2 - 14, -h / 2 - 14, w + 28, h + 28, 44); g.fill();
  g.shadowColor = 'transparent';
  g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 32); g.clip();
  g.drawImage(img, -w / 2, -h / 2, w, h);
  g.restore();

  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'));
  if (blob) await entregar(blob, 'supaco.png');
}

/** Abre a folha de compartilhamento do aparelho ou, onde ela não existe, baixa o arquivo. */
async function entregar(blob: Blob, nome: string, texto?: string): Promise<'enviada' | 'salva'> {
  const file = new File([blob], nome, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    // Fechar a folha de compartilhamento também rejeita: não é erro
    await navigator.share({ files: [file], ...(texto ? { text: texto } : {}) }).catch(() => {});
    return 'enviada';
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5_000);
  return 'salva';
}

/** Fotografa um cartão da tela e compartilha. O cartão não pode ter ícones: só a fonte do texto vai junto (a de ícones pesa ~1 MB). */
export async function compartilharCartao(el: HTMLElement, nome: string, texto?: string): Promise<'enviada' | 'salva'> {
  const { toBlob, getFontEmbedCSS } = await import('html-to-image');
  const fonts = (await getFontEmbedCSS(el)).split(/(?=@font-face)/).filter((f) => !/Material Symbols/i.test(f)).join('');
  const blob = await toBlob(el, { pixelRatio: Math.max(2, 1080 / el.offsetWidth), fontEmbedCSS: fonts });
  if (!blob) throw new Error('imagem');
  return entregar(blob, nome, texto);
}

/** Manda um link pela folha de compartilhamento do aparelho ou, onde ela não existe, copia. */
export async function compartilharLink(url: string, texto: string): Promise<'enviada' | 'copiado'> {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    await navigator.share({ text: texto, url }).catch(() => {});
    return 'enviada';
  }
  await navigator.clipboard.writeText(url);
  return 'copiado';
}
