// O "esqueleto" das páginas do SIGAA, para consertar a leitura quando uma tela vier diferente do esperado.
// Ficam as marcações e os títulos de coluna; nomes, notas, matrículas e textos viram "xxxx 00,0".
import type { Paginas } from './ponte';

const LINHAS = 4; // de cada tabela: as outras repetem a estrutura
const mascara = (s: string) => s.replace(/\p{L}/gu, 'x').replace(/\d/g, '0');
const digitos = (s: string) => s.replace(/\d/g, '0');
/** Títulos de coluna, itens do menu e rótulos como "Matrícula:" são da página, não da pessoa. */
const daPagina = (e: Element, s: string) => !!e.closest('th, .itemMenu') || /^[\p{L}. ]{2,40}:$/u.test(s);

function no(e: Element, nivel: number): string {
  const tag = e.tagName.toLowerCase();
  if (/^(script|style|link|meta|img|br|noscript|svg)$/.test(tag)) return '';
  const attrs = ['id', 'class', 'name', 'type', 'colspan', 'rowspan', 'action'].flatMap((a) => { const v = e.getAttribute(a); return v ? [`${a}="${digitos(v.replace(/[;?].*$/, ''))}"`] : []; });
  const js = /(?:getElementById\(\s*|forms\[\s*)'([^']+)'\s*[)\]]\s*,\s*\{([^}]*)\}/.exec(e.getAttribute('onclick') ?? '');
  if (js) attrs.push(`envia="${digitos(js[1])}: ${[...js[2].matchAll(/'([^']+)'\s*:/g)].map((k) => digitos(k[1])).join(', ')}"`);
  const recuo = ' '.repeat(nivel);
  let linhas = 0, pulou = 0, dentro = '';
  for (const f of e.childNodes) {
    if (f.nodeType === 3) {
      const s = (f.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (s) dentro += `${recuo} ${daPagina(e, s) ? digitos(s) : mascara(s).slice(0, 80)}\n`;
    } else if (f.nodeType === 1) {
      const filho = f as Element;
      if (filho.tagName === 'TR' && !filho.querySelector('th') && ++linhas > LINHAS) { pulou++; continue; }
      dentro += no(filho, nivel + 1);
    }
  }
  if (pulou) dentro += `${recuo} … mais ${pulou} linhas\n`;
  return `${recuo}<${[tag, ...attrs].join(' ')}>\n${dentro}`;
}

export function estrutura(p: Paginas, html: (s: string) => Document): string {
  const tela = (nome: string, s: string | null | undefined) => `\n===== ${nome}${s ? '' : ': não abriu'}\n${s ? no(html(s).body, 0) : ''}`;
  return [
    `Boletim no menu: ${/relatorioNotasAluno/.test(p.portal) ? 'sim' : 'não'}; turmas: ${p.turmas.length}`,
    tela('portal', p.portal), tela('notas de todos os semestres', p.notas), tela('turmas anteriores', p.historico),
    ...p.turmas.flatMap((t, i) => (['capa', 'notas', 'frequencia', 'avaliacoes', 'tarefas', 'participantes'] as const).map((k) => tela(`turma ${i + 1}, ${k}`, t[k]))),
    ...(p.anteriores ?? []).slice(0, 2).flatMap((t, i) => (['capa', 'frequencia', 'participantes'] as const).map((k) => tela(`turma anterior ${i + 1}, ${k}`, t[k]))),
  ].join('\n');
}
