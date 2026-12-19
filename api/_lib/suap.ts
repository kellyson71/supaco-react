// Cliente do SUAP para o servidor do conector: o mesmo que o app faz no navegador (src/lib/suap.ts),
// mas com o token de quem perguntou passado em cada chamada, sem localStorage.
import { parseHorarios, shortRoom } from '../../src/lib/schedule.js';
import type { Parcial, Subject } from '../../src/lib/suap.js';

export const SUAP = 'https://suap.ifrn.edu.br';

/** O SUAP recusou o token (venceu ou foi revogado): o Claude precisa renovar ou entrar de novo. */
export class SuapAuthError extends Error {}
export class SuapError extends Error {}

type Tokens = { access: string; refresh?: string };

async function post(path: string, body: Record<string, string>, form = false, basic?: string): Promise<Response> {
  return fetch(`${SUAP}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json',
      Accept: 'application/json',
      ...(basic ? { Authorization: `Basic ${basic}` } : {}),
    },
    body: form ? new URLSearchParams(body).toString() : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => { throw new SuapError('Sem conexão com o SUAP.'); });
}

/** Login com matrícula e senha (o mesmo /api/token/pair que o app usa). */
export async function pair(username: string, password: string): Promise<Tokens & { username?: string }> {
  const res = await post('/api/token/pair', { username, password });
  if (res.status === 400 || res.status === 401) throw new SuapAuthError('Matrícula ou senha incorretas.');
  if (!res.ok) throw new SuapError(`O SUAP respondeu com erro (${res.status}). Tente de novo em instantes.`);
  return res.json();
}

/** Troca o refresh token por um access novo. O SUAP pode devolver também um refresh novo. */
export async function refreshPair(refresh: string): Promise<Tokens> {
  const res = await post('/api/token/refresh', { refresh });
  if (res.status === 400 || res.status === 401) throw new SuapAuthError('A sessão do SUAP venceu.');
  if (!res.ok) throw new SuapError(`O SUAP respondeu com erro (${res.status}).`);
  const data = await res.json();
  return { access: data.access, refresh: data.refresh ?? refresh };
}

// ---------- Login pelo site do SUAP (OAuth), usado só quando SUAP_CLIENT_ID e SUAP_CLIENT_SECRET existem ----------

export const suapOAuth = () => {
  const id = process.env.SUAP_CLIENT_ID, secret = process.env.SUAP_CLIENT_SECRET;
  return id && secret ? { id, secret, basic: Buffer.from(`${id}:${secret}`).toString('base64') } : null;
};

async function oauthTokens(res: Response, fallbackRefresh?: string): Promise<Tokens & { expires_in?: number }> {
  if (res.status === 400 || res.status === 401) throw new SuapAuthError('O SUAP recusou a autorização.');
  if (!res.ok) throw new SuapError(`O SUAP respondeu com erro (${res.status}).`);
  const d = await res.json();
  if (typeof d.access_token !== 'string') throw new SuapError('Resposta do SUAP sem token.');
  return { access: d.access_token, refresh: d.refresh_token ?? fallbackRefresh, expires_in: d.expires_in };
}

export async function oauthCode(code: string, redirectUri: string, verifier: string) {
  const app = suapOAuth()!;
  return oauthTokens(await post('/o/token/', { grant_type: 'authorization_code', code, redirect_uri: redirectUri, code_verifier: verifier }, true, app.basic));
}

export async function oauthRefresh(refresh: string) {
  const app = suapOAuth()!;
  return oauthTokens(await post('/o/token/', { grant_type: 'refresh_token', refresh_token: refresh }, true, app.basic), refresh);
}

/** Validade de um JWT do SUAP em segundos a partir de agora (0 se não der para ler). */
export function jwtTtl(token: string): number {
  try {
    const { exp } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    return typeof exp === 'number' ? Math.max(0, Math.floor(exp - Date.now() / 1000)) : 0;
  } catch { return 0; }
}

// ---------- Consultas ----------

/** Uma conexão com o SUAP em nome de uma pessoa: guarda o token e faz as chamadas. */
export class Conta {
  private token: string;
  constructor(token: string) { this.token = token; }

  async get<T>(path: string): Promise<T> {
    const url = path.startsWith('http') ? path.replace(/^http:\/\//, 'https://') : `${SUAP}${path}`;
    // Só segue links do próprio SUAP (a paginação vem como URL completa)
    if (!url.startsWith(`${SUAP}/`)) throw new SuapError('Link fora do SUAP.');
    const res = await fetch(url, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${this.token}` },
      signal: AbortSignal.timeout(20_000),
    }).catch(() => { throw new SuapError('Sem conexão com o SUAP.'); });
    if (res.status === 401) throw new SuapAuthError('O SUAP recusou o acesso.');
    if (!res.ok) throw new SuapError(`O SUAP respondeu ${res.status} em ${path.split('?')[0]}.`);
    return res.json() as Promise<T>;
  }

  /** Segue `next` até o fim (no máximo 20 páginas) e junta tudo. */
  async getAll<T>(path: string): Promise<T[]> {
    const out: T[] = [];
    let next: string | null = path;
    for (let i = 0; next && i < 20; i++) {
      const page: { results?: T[]; next?: string | null } | T[] = await this.get(next);
      if (Array.isArray(page)) return page;
      out.push(...(page.results ?? []));
      next = page.next ?? null;
    }
    return out;
  }

  eu = () => this.get<Eu>('/api/rh/eu/');
  aluno = () => this.get<DadosAluno>('/api/ensino/meus-dados-aluno/');
  requisitos = () => this.get<Record<string, unknown>>('/api/ensino/requisitos-conclusao/');
  avaliacoes = () => this.getAll<Avaliacao>('/api/ensino/minhas-proximas-avaliacoes/');
  calendario = (p: Periodo) => this.get<Record<string, string | number | null> | null>(`/api/ensino/meu-calendario-academico/${p.ano}/${p.periodo}/`);

  async periodos(): Promise<Periodo[]> {
    const list = await this.getAll<{ ano_letivo: number; periodo_letivo: number }>('/api/ensino/meus-periodos-letivos/');
    const seen = new Set<string>();
    return list
      .map((p) => ({ ano: p.ano_letivo, periodo: p.periodo_letivo, label: `${p.ano_letivo}.${p.periodo_letivo}` }))
      .filter((p) => !seen.has(p.label) && seen.add(p.label))
      .sort((a, b) => b.ano - a.ano || b.periodo - a.periodo);
  }

  async disciplinas(p: Periodo): Promise<Subject[]> {
    const [boletim, turmas] = await Promise.all([
      this.getAll<BoletimRaw>(`/api/ensino/meu-boletim/${p.ano}/${p.periodo}/`),
      this.getAll<TurmaVirtualRaw>(`/api/ensino/minhas-turmas-virtuais/${p.ano}/${p.periodo}/`).catch(() => [] as TurmaVirtualRaw[]),
    ]);
    return mergeSubjects(boletim, turmas);
  }

  /** Notas de cada avaliação (A1, A2...) das etapas ainda abertas, por código de diário. */
  async parciais(p: Periodo, subjects: Subject[]): Promise<Record<string, Parcial[]>> {
    let list: { id: number; sigla: string; descricao?: string | null }[] = [];
    for (const sem of [`${p.ano}.${p.periodo}`, `${p.ano}${p.periodo}`]) {
      try { list = await this.getAll(`/api/ensino/disciplinas/${sem}/`); if (list.length) break; } catch { /* tenta o outro formato */ }
    }
    const out: Record<string, Parcial[]> = {};
    await Promise.all(subjects.map(async (s) => {
      const d = list.find((x) => (s.sigla && x.sigla === s.sigla) || cleanName(x.descricao ?? '').toLowerCase() === s.name.toLowerCase());
      if (!d) return;
      try {
        const etapas = await this.getAll<{ numero_etapa: number; avaliacoes?: { tipo: string; sigla: string; data?: string; nota?: string | number | null; forma_calculo?: string }[] | null }>(`/api/ensino/disciplinas/${d.id}/etapas/`);
        out[s.code] = etapas.flatMap((e) => (e.avaliacoes ?? []).map((a) => ({
          etapa: e.numero_etapa, sigla: a.sigla, tipo: a.tipo, data: a.data || null, nota: num(a.nota),
          soma: /soma/i.test(a.forma_calculo ?? ''), max: null,
        })));
      } catch { /* matéria sem detalhamento liberado */ }
    }));
    return out;
  }

  async mensagens(status: 'nao_lidas' | 'todas') {
    const res = await this.get<{ results?: Mensagem[] }>(`/api/ensino/mensagens/entrada/${status}/?page=1`);
    return res.results ?? [];
  }

  async buscarServidores(nome: string) {
    const page = await this.get<{ results?: ServidorRaw[]; count?: number }>(`/api/rh/servidores/?nome=${encodeURIComponent(nome)}`);
    return { total: page.count ?? 0, lista: page.results ?? [] };
  }
}

// ---------- Tipos e normalização (iguais aos de src/lib/suap.ts) ----------

export type Periodo = { ano: number; periodo: number; label: string };
export type Eu = { identificacao: string; nome_usual: string; nome: string; email_academico?: string; campus: string; tipo_usuario: string };
export type DadosAluno = { ingresso: string; curso: string; matriz: string; ira: string; situacao: string; periodo_referencia: number; qtd_periodos: number };
export type Avaliacao = { id: number | null; tipo: string; sigla: string; descricao: string; data: string | null; nota_maxima: number; peso: number | null; diario: string; etapa: string | null };
export type Mensagem = { id: number; remetente: { nome: string }; assunto: string; conteudo: string; data_envio: string; registro_leitura: boolean };
export type ServidorRaw = { matricula: string; nome: string; setor_suap: string | null; campus: string | null; cargo: string | null; categoria: string | null; disciplina_ingresso: string | null };

type NotaEtapa = { nota: number | string | null; faltas: number | null } | null;
type BoletimRaw = {
  codigo_diario: string; disciplina: string; carga_horaria: number; carga_horaria_cumprida: number; numero_faltas: number;
  percentual_carga_horaria_frequentada: number; situacao: string; quantidade_avaliacoes: number;
  nota_etapa_1: NotaEtapa; nota_etapa_2: NotaEtapa; nota_etapa_3: NotaEtapa; nota_etapa_4: NotaEtapa; nota_avaliacao_final: NotaEtapa;
  media_disciplina: number | string | null; media_final_disciplina: number | string | null;
};
type TurmaVirtualRaw = { id: string; sigla: string; descricao: string; locais_de_aula: string[]; horarios_de_aula: string };

export const cleanName = (raw: string) =>
  raw.replace(/^[A-Z]+\.\d+\s*-\s*/, '').replace(/\s*\((Curso\s*\d+|NCT|[^)]*)\)\s*$/i, '').trim();

const siglaOf = (raw: string) => raw.match(/^([A-Z]+\.\d+)/)?.[1] ?? '';

export const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '' || v === '-') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

const PARTICLES = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
/** "ADRYAN ERYK DE OLIVEIRA" → "Adryan Eryk de Oliveira" */
export const titleCase = (name: string) =>
  name.toLowerCase().split(/\s+/).filter(Boolean)
    .map((w, i) => (i > 0 && PARTICLES.has(w) ? w : w[0].toUpperCase() + w.slice(1))).join(' ');

function mergeSubjects(boletim: BoletimRaw[], turmas: TurmaVirtualRaw[]): Subject[] {
  const bySigla = new Map(turmas.map((t) => [t.sigla, t]));
  const byName = new Map(turmas.map((t) => [cleanName(t.descricao).toLowerCase(), t]));
  return boletim.map((b) => {
    const sigla = siglaOf(b.disciplina);
    const name = cleanName(b.disciplina);
    const turma = bySigla.get(sigla) ?? byName.get(name.toLowerCase());
    const stages = [1, 2, 4].includes(b.quantidade_avaliacoes) ? b.quantidade_avaliacoes : 2;
    const etapas = [b.nota_etapa_1, b.nota_etapa_2, b.nota_etapa_3, b.nota_etapa_4];
    const rooms = (turma?.locais_de_aula ?? []).map(shortRoom);
    const average = num(b.media_disciplina);
    const finalExam = num(b.nota_avaliacao_final?.nota);
    // media_final_disciplina às vezes vem na escala 0–10 ("7,5") e só vale depois da prova final
    let finalAverage = finalExam !== null ? num(b.media_final_disciplina) : null;
    if (finalAverage !== null && finalAverage <= 10 && (average ?? 0) > 10) finalAverage *= 10;
    return {
      code: b.codigo_diario, name, sigla, status: b.situacao || '', stages,
      grades: etapas.slice(0, stages).map((e) => num(e?.nota)),
      finalExam, average, finalAverage,
      absences: b.numero_faltas || 0,
      workload: b.carga_horaria || 0,
      workloadDone: b.carga_horaria_cumprida || 0,
      attendance: b.percentual_carga_horaria_frequentada ?? 100,
      limit: Math.floor((b.carga_horaria || 0) * 0.25),
      rooms,
      slots: parseHorarios(turma?.horarios_de_aula, rooms[0] ?? ''),
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}
