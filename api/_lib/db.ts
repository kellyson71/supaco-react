// Banco das notificações (Postgres no Neon, ligado ao projeto pela integração da Vercel: DATABASE_URL).
// Três tabelas, criadas por sql/notificacoes.sql:
//   notificacoes    uma linha por novidade de cada matrícula, com data e se já foi lida
//   push_inscricoes os navegadores de cada matrícula que aceitaram receber notificações
//   contas          quem pediu para o servidor conferir o SUAP sozinho: sessão lacrada e último retrato
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import type { Aviso, Retrato } from '../../src/lib/novidades.js';

let client: NeonQueryFunction<false, false> | null = null;
const sql = () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL ausente.');
  return (client ??= neon(url));
};

export type Notificacao = { id: number; tipo: string; titulo: string; corpo: string; link: string | null; criada_em: string; lida: boolean };
export type Inscricao = { endpoint: string; p256dh: string; auth: string };
export type Conta = { matricula: string; sessao: string; retrato: Retrato | null; conferida_em: string | null };

/** Página da lista, da mais nova para a mais antiga. `antes` é o id da última da página anterior. */
export async function listar(matricula: string, limite: number, antes?: number): Promise<{ itens: Notificacao[]; naoLidas: number }> {
  const q = sql();
  const [itens, [{ n }]] = await Promise.all([
    q`select id, tipo, titulo, corpo, link, criada_em, lida_em is not null as lida
        from notificacoes where matricula = ${matricula} and (${antes ?? null}::bigint is null or id < ${antes ?? null}::bigint)
        order by id desc limit ${limite}` as unknown as Promise<Notificacao[]>,
    q`select count(*)::int as n from notificacoes where matricula = ${matricula} and lida_em is null` as unknown as Promise<{ n: number }[]>,
  ]);
  return { itens: itens.map((i) => ({ ...i, id: Number(i.id) })), naoLidas: n };
}

/** Grava as novidades que ainda não existiam e devolve só essas (as repetidas são ignoradas pela chave). */
export async function inserir(matricula: string, avisos: Aviso[]): Promise<Aviso[]> {
  if (!avisos.length) return [];
  const rows = await sql()`
    insert into notificacoes (matricula, tipo, titulo, corpo, link, chave)
    select ${matricula}, a.tipo, a.titulo, a.corpo, a.link, a.chave
      from jsonb_to_recordset(${JSON.stringify(avisos)}::jsonb) as a(tipo text, titulo text, corpo text, link text, chave text)
    on conflict (matricula, chave) do nothing
    returning chave` as { chave: string }[];
  const novas = new Set(rows.map((r) => r.chave));
  return avisos.filter((a) => novas.has(a.chave));
}

/** Marca como lidas as notificações indicadas, ou todas se `ids` não vier. */
export async function marcarLidas(matricula: string, ids?: number[]): Promise<void> {
  if (ids) await sql()`update notificacoes set lida_em = now() where matricula = ${matricula} and lida_em is null and id = any(${ids}::bigint[])`;
  else await sql()`update notificacoes set lida_em = now() where matricula = ${matricula} and lida_em is null`;
}

export async function inscrever(matricula: string, i: Inscricao): Promise<void> {
  await sql()`insert into push_inscricoes (endpoint, matricula, p256dh, auth) values (${i.endpoint}, ${matricula}, ${i.p256dh}, ${i.auth})
    on conflict (endpoint) do update set matricula = excluded.matricula, p256dh = excluded.p256dh, auth = excluded.auth, falhas = 0`;
}

export async function desinscrever(matricula: string, endpoint: string): Promise<void> {
  await sql()`delete from push_inscricoes where matricula = ${matricula} and endpoint = ${endpoint}`;
}

export const inscricoes = (matricula: string) =>
  sql()`select endpoint, p256dh, auth from push_inscricoes where matricula = ${matricula}` as unknown as Promise<Inscricao[]>;

/** O navegador avisou que a inscrição não vale mais (desinstalou, limpou os dados ou bloqueou). */
export async function removerInscricao(endpoint: string): Promise<void> {
  await sql()`delete from push_inscricoes where endpoint = ${endpoint}`;
}

// ---------- Conferência pelo servidor ----------

export async function salvarConta(matricula: string, sessao: string, retrato: Retrato | null): Promise<void> {
  await sql()`insert into contas (matricula, sessao, retrato) values (${matricula}, ${sessao}, ${retrato ? JSON.stringify(retrato) : null}::jsonb)
    on conflict (matricula) do update set sessao = excluded.sessao, retrato = coalesce(excluded.retrato, contas.retrato), erro = null`;
}

export async function removerConta(matricula: string): Promise<void> {
  await sql()`delete from contas where matricula = ${matricula}`;
}

export async function temConta(matricula: string): Promise<{ ativa: boolean; erro: string | null; conferida_em: string | null }> {
  const [row] = await sql()`select erro, conferida_em from contas where matricula = ${matricula}` as { erro: string | null; conferida_em: string | null }[];
  return { ativa: !!row && !row.erro, erro: row?.erro ?? null, conferida_em: row?.conferida_em ?? null };
}

/** As contas conferidas há mais tempo primeiro; as que pararam com erro ficam de fora até a pessoa ligar de novo. */
export const contasParaConferir = (limite: number) =>
  sql()`select matricula, sessao, retrato, conferida_em from contas where erro is null order by conferida_em asc nulls first limit ${limite}` as unknown as Promise<Conta[]>;

export async function atualizarConta(matricula: string, campos: { sessao?: string; retrato?: Retrato; erro?: string | null }): Promise<void> {
  await sql()`update contas set
      sessao = coalesce(${campos.sessao ?? null}, sessao),
      retrato = coalesce(${campos.retrato ? JSON.stringify(campos.retrato) : null}::jsonb, retrato),
      erro = ${campos.erro ?? null},
      conferida_em = now()
    where matricula = ${matricula}`;
}
