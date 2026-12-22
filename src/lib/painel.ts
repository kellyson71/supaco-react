// Os números do painel de administração, calculados na tela a partir de uma resposta só da API (api/uso.ts).

export type Perfil = { campus: string; curso: string; ingresso: string; periodo: number | null; turno: string; aparelho: string; instalado: boolean };
export type PessoaUso = Perfil & {
  matricula: string; criada_em: string; vista_em: string;
  /** Há quantos dias a pessoa abriu o app, nos últimos 60 (0 = hoje). */
  dias: number[];
  tom: string | null; modo: string | null; push: boolean; conta: 'ligada' | 'erro' | null;
};
export type Painel = {
  pessoas: PessoaUso[];
  uso: { campus: string; nome: string; vezes: number }[];
  avisos: { tipo: string; n: number; lidas: number }[];
  /** Matrículas que têm algo guardado (avisos, preferências) mas não entram na contagem. */
  fora: number;
};

export type Filtro = { campus?: string; turma?: string };
export type Grupo = { id: string; nome: string; n: number; ativos: number };

/** "Tecnologia em Análise e Desenvolvimento de Sistemas" → "Análise e Desenvolvimento de Sistemas" */
export const cursoCurto = (c: string) => c.replace(/^(Curso\s+)?(Superior\s+de\s+)?(Tecnologia|Licenciatura|Bacharelado|Engenharia|T[ée]cnico(?:\s+de\s+N[íi]vel\s+M[ée]dio)?)\s+em\s+/i, (m) => (/engenharia/i.test(m) ? m : '')).trim() || 'Curso não informado';
/** Quem entrou junto, no mesmo curso, campus e turno: é o mais perto de "turma" que o SUAP deixa saber. */
export const turmaDe = (p: Perfil) => [p.campus, p.curso, p.ingresso, p.turno].join('|');
export const nomeTurma = (p: Perfil) => [cursoCurto(p.curso), p.ingresso, p.turno.toLowerCase()].filter(Boolean).join(', ');

const SEMANA = 7;
const ativo = (p: PessoaUso, dias = SEMANA) => p.dias.some((d) => d < dias);

function agrupar(pessoas: PessoaUso[], id: (p: PessoaUso) => string, nome: (p: PessoaUso) => string): Grupo[] {
  const g = new Map<string, Grupo>();
  pessoas.forEach((p) => {
    const k = id(p), x = g.get(k) ?? { id: k, nome: nome(p), n: 0, ativos: 0 };
    g.set(k, { ...x, n: x.n + 1, ativos: x.ativos + (ativo(p) ? 1 : 0) });
  });
  return [...g.values()].sort((a, b) => b.n - a.n || b.ativos - a.ativos || a.nome.localeCompare(b.nome));
}

export function resumir(p: Painel, f: Filtro, agora = Date.now()) {
  const doCampus = p.pessoas.filter((x) => !f.campus || x.campus === f.campus);
  const pessoas = doCampus.filter((x) => !f.turma || turmaDe(x) === f.turma);
  const conta = (g: (x: PessoaUso) => boolean) => pessoas.filter(g).length;
  const novas = (dias: number) => conta((x) => agora - Date.parse(x.criada_em) < dias * 86_400_000);
  // Voltou: usou nesta semana e também na anterior
  const antes = pessoas.filter((x) => x.dias.some((d) => d >= SEMANA && d < SEMANA * 2));
  const uso = new Map<string, number>();
  p.uso.filter((u) => !f.campus || u.campus === f.campus).forEach((u) => uso.set(u.nome, (uso.get(u.nome) ?? 0) + u.vezes));
  return {
    pessoas, total: pessoas.length, hoje: conta((x) => x.dias.includes(0)), semana: conta((x) => ativo(x)), mes: conta((x) => ativo(x, 30)), novas: novas(7),
    voltaram: antes.length ? antes.filter((x) => ativo(x)).length / antes.length : null,
    /** Pessoas por dia nos últimos 30, do mais antigo para hoje. */
    porDia: Array.from({ length: 30 }, (_, i) => ({ ha: 29 - i, n: conta((x) => x.dias.includes(29 - i)) })),
    campi: agrupar(p.pessoas, (x) => x.campus, (x) => x.campus || 'Campus não informado'),
    cursos: agrupar(doCampus, (x) => x.curso, (x) => cursoCurto(x.curso)),
    turmas: agrupar(doCampus, turmaDe, nomeTurma),
    jeito: [
      { nome: 'No celular', n: conta((x) => x.aparelho === 'celular') }, { nome: 'App instalado', n: conta((x) => x.instalado) },
      { nome: 'Modo zueira', n: conta((x) => x.tom === 'zueira') }, { nome: 'Tema claro', n: conta((x) => x.modo === 'light') },
      { nome: 'Recebe push', n: conta((x) => x.push) }, { nome: 'Conferência com o app fechado', n: conta((x) => x.conta === 'ligada') },
    ],
    uso: [...uso].map(([nome, vezes]) => ({ nome, vezes })).sort((a, b) => b.vezes - a.vezes),
  };
}
