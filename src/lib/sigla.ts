const LIGA = new Set(['a', 'à', 'ao', 'as', 'às', 'o', 'os', 'e', 'em', 'de', 'da', 'do', 'das', 'dos', 'na', 'no', 'para', 'com', 'por']);
const ROMANO = /^(i{1,3}|iv|vi{0,3}|ix|x)$/i;

/** Como o aluno chama a matéria no grupo: "Estrutura de Dados Lineares" vira EDL, "Física II" vira Fís. II. */
export function siglaDaMateria(nome: string): string {
  const palavras = nome.replace(/\(.*?\)/g, ' ').split(/[\s\-–:,./]+/).filter((p) => p && !LIGA.has(p.toLowerCase()));
  const numero = palavras.length > 1 && (ROMANO.test(palavras.at(-1)!) || /^\d+$/.test(palavras.at(-1)!)) ? palavras.pop()!.toUpperCase() : '';
  const base = palavras.length === 1 ? (palavras[0].length <= 6 ? palavras[0] : `${palavras[0].slice(0, 3)}.`) : palavras.map((p) => p[0].toUpperCase()).join('').slice(0, 5);
  return [base, numero].filter(Boolean).join(' ');
}
