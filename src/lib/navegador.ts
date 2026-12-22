// Qual navegador é e se a barra de favoritos está à vista. Nenhum navegador conta isso: dá para medir pela altura do topo da janela.
import { useEffect, useState } from 'react';

const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
const marcas = typeof navigator === 'undefined' ? '' : (navigator as { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands.map((b) => b.brand).join() ?? '';
export type Navegador = 'chrome' | 'edge' | 'brave' | 'opera' | 'firefox' | 'safari' | 'outro';
export const navegador: Navegador = /Edge/.test(marcas) ? 'edge' : /Brave/.test(marcas) ? 'brave' : /Opera/.test(marcas) ? 'opera' : /Google Chrome|Chromium/.test(marcas) ? 'chrome'
  : /Firefox\//.test(ua) ? 'firefox' : /Safari\//.test(ua) && !/Chrome|Chromium/.test(ua) ? 'safari' : 'outro';
export const NOMES: Record<Navegador, string> = { chrome: 'Chrome', edge: 'Edge', brave: 'Brave', opera: 'Opera', firefox: 'Firefox', safari: 'Safari', outro: 'seu navegador' };
/** Só os navegadores feitos sobre o Chromium aceitam a extensão fora da loja. */
export const aceitaExtensao = /Chromium/.test(marcas);
export const paginaDeExtensoes = `${navegador === 'edge' || navegador === 'brave' || navegador === 'opera' ? navegador : 'chrome'}://extensions`;
/** No app instalado não existe barra de favoritos nem outra aba. */
export const noAppInstalado = () => matchMedia('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)').matches;

export type Barra = 'visivel' | 'escondida' | 'incerta';
export type Medidas = { outerWidth: number; outerHeight: number; innerWidth: number; innerHeight: number };
const ZOOMS = [1, 0.9, 0.8, 0.75, 0.67, 0.5, 1.1, 1.25, 1.5, 1.75, 2];
/** Altura do que fica acima da página (abas, endereço e favoritos), já descontado o zoom. Null se algo ao lado atrapalha a conta. */
export function topoDaJanela(j: Medidas): number | null {
  const z = ZOOMS.find((k) => { const sobra = j.outerWidth - j.innerWidth * k; return sobra >= -4 && sobra <= 24; });
  return z ? j.outerHeight - j.innerHeight * z : null;
}
/** No Chrome o topo mede 87 sem a barra e 121 com ela, mais até uns 16 da borda da janela no Windows. Nos outros não dá para afirmar. */
export function medirBarra(j: Medidas, qual: Navegador = navegador): Barra {
  const topo = qual === 'chrome' ? topoDaJanela(j) : null;
  return topo === null ? 'incerta' : topo >= 80 && topo < 106 ? 'escondida' : topo >= 114 && topo < 140 ? 'visivel' : 'incerta';
}
/** A página encolheu ou cresceu o tamanho de uma barra sem a janela mudar: ela acabou de aparecer ou de sumir. Vale em qualquer navegador. */
export function mudouABarra(antes: Medidas, j: Medidas): Barra | null {
  const a = topoDaJanela(antes), b = topoDaJanela(j);
  if (a === null || b === null || antes.outerHeight !== j.outerHeight || antes.outerWidth !== j.outerWidth) return null;
  return b - a >= 22 && b - a <= 46 ? 'visivel' : a - b >= 22 && a - b <= 46 ? 'escondida' : null;
}

const agora = (): Medidas => ({ outerWidth: window.outerWidth, outerHeight: window.outerHeight, innerWidth: window.innerWidth, innerHeight: window.innerHeight });
/** Acompanha a barra de favoritos enquanto a pessoa mexe nela. */
export function useBarra(): Barra {
  const [barra, setBarra] = useState<Barra>(() => medirBarra(agora()));
  useEffect(() => {
    let antes = agora();
    const f = () => { const j = agora(), m = mudouABarra(antes, j) ?? medirBarra(j); antes = j; if (m !== 'incerta') setBarra(m); };
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return barra;
}
