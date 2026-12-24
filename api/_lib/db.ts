// Banco das notificações (Postgres no Neon, ligado ao projeto pela integração da Vercel: DATABASE_URL).
// As tabelas são criadas por sql/notificacoes.sql:
//   notificacoes    uma linha por novidade de cada matrícula, com data e se já foi lida
//   push_inscricoes os navegadores de cada matrícula que aceitaram receber notificações
//   preferencias    tema, humor, figurinhas e tipos de aviso de cada matrícula, numa linha só
//   pessoas, visitas campus, curso, turma e dias em que cada matrícula usou o app
//   funil           quantos aparelhos chegaram, tocaram em entrar e entraram por dia, sem dizer quais
//   uso             quantas vezes cada tela foi aberta por dia e campus, sem dizer por quem
//   sugestoes       sugestões e problemas que as pessoas mandam pelo app
//   contas          quem pediu para o servidor conferir o SUAP sozinho: sessão lacrada e último retrato
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import type { Aviso, Retrato, TipoAviso } from '../../src/lib/novidades.js';
import type { LinhaFunil, Origem, Passo, Porta } from '../../src/lib/funil.js';
import type { Painel, Perfil, PessoaUso, Sugestao, TipoSugestao } from '../../src/lib/painel.js';
import type { Pacote, Preferencias } from '../../src/lib/preferencias.js';

let client: NeonQueryFunction<false, false> | null = null;
const sql = () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL ausente.');
  return (client ??= neon(url));
};

export type Notificacao = { id: number; tipo: string; titulo: string; corpo: string; link: string | null; criada_em: string; lida: boolean };
export type Inscricao = { endpoint: string; p256dh: string; auth: string };
export type Conta = { matricula: string; sessao: string; retrato: Retrato | null; conferida_em: string | null };

/**
 * Página da lista, da mais nova para a mais antiga. `antes` é o id da última da página anterior.
 * As preferências vêm de carona, sem outra ida ao banco, e só se forem mais novas que `versao`, a que o app já tem.
 */
export async function listar(matricula: string, limite: number, antes?: number, versao?: number): Promise<{ itens: Notificacao[]; naoLidas: number; prefs: Pacote | null }> {
  const q = sql();
  const [itens, [{ n, prefs }]] = await Promise.all([
    q`select id, tipo, titulo, corpo, link, criada_em, lida_em is not null as lida
        from notificacoes where matricula = ${matricula} and (${antes ?? null}::bigint is null or id < ${antes ?? null}::bigint)
        order by id desc limit ${limite}` as unknown as Promise<Notificacao[]>,
    q`select (select count(*)::int from notificacoes where matricula = ${matricula} and lida_em is null) as n,
             (select jsonb_build_object('v', versao, 'dados', dados) from preferencias where matricula = ${matricula} and versao > ${versao ?? null}::int) as prefs` as unknown as Promise<{ n: number; prefs: Pacote | null }[]>,
  ]);
  return { itens: itens.map((i) => ({ ...i, id: Number(i.id) })), naoLidas: n, prefs };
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

// ---------- Preferências ----------

/**
 * Junta as seções que mudaram às que já estavam guardadas. Devolve a versão nova e, se outro aparelho gravou
 * depois da versão `base`, também o conteúdo inteiro, para este aparelho se atualizar na mesma resposta.
 */
export async function salvarPreferencias(matricula: string, mudancas: Preferencias, base: number): Promise<{ v: number; dados: Preferencias | null }> {
  const [row] = await sql()`
    insert into preferencias as p (matricula, dados) values (${matricula}, ${JSON.stringify(mudancas)}::jsonb)
    on conflict (matricula) do update set dados = p.dados || excluded.dados, versao = p.versao + 1, atualizada_em = now()
    returning versao as v, case when versao = ${base + 1}::int then null else dados end as dados` as { v: number; dados: Preferencias | null }[];
  return row;
}

/** Tipos de novidade que a pessoa escolheu receber no celular; null se ela nunca mexeu nisso. */
export async function tiposPush(matricula: string): Promise<TipoAviso[] | null> {
  const [row] = await sql()`select dados->'avisos'->'push' as push from preferencias where matricula = ${matricula}` as { push: TipoAviso[] | null }[];
  return row?.push ?? null;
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

// ---------- Uso do app ----------

/** `ha`: há quantos dias as telas foram abertas (0 = hoje), para a fila de ontem cair no dia certo. */
export type Contagem = { ha: number; nome: string; vezes: number };

/**
 * Marca a visita de hoje, atualiza o perfil e soma as telas abertas, tudo num comando só.
 * Quem desligou a contagem não entra em nenhuma das três tabelas.
 */
export async function registrarUso(matricula: string, p: Perfil, telas: Contagem[], origem: Origem | '' = ''): Promise<void> {
  await sql()`
    with quem as (
      select ${matricula}::text as matricula, (now() at time zone 'America/Fortaleza')::date as hoje
       where not exists (select 1 from preferencias where matricula = ${matricula} and dados->'uso'->>'contar' = 'false')
    ), perfil as (
      insert into pessoas (matricula, campus, curso, ingresso, periodo, turno, aparelho, instalado, origem, foto)
      select matricula, ${p.campus}, ${p.curso}, ${p.ingresso}, ${p.periodo}::smallint, ${p.turno}, ${p.aparelho}, ${p.instalado}::boolean, ${origem}, ${p.foto} from quem
      on conflict (matricula) do update set campus = excluded.campus, foto = coalesce(nullif(excluded.foto, ''), pessoas.foto), curso = coalesce(nullif(excluded.curso, ''), pessoas.curso), ingresso = excluded.ingresso, periodo = coalesce(excluded.periodo, pessoas.periodo),
        turno = coalesce(nullif(excluded.turno, ''), pessoas.turno), aparelho = excluded.aparelho, instalado = excluded.instalado, vista_em = now()
    ), visita as (
      insert into visitas (matricula, dia) select matricula, hoje from quem on conflict do nothing
    )
    insert into uso (dia, campus, nome, vezes)
    select quem.hoje - t.ha, ${p.campus}, t.nome, sum(t.vezes)::int
      from quem, jsonb_to_recordset(${JSON.stringify(telas)}::jsonb) as t(ha int, nome text, vezes int)
     group by 1, 3
    on conflict (dia, campus, nome) do update set vezes = uso.vezes + excluded.vezes`;
}

/** Soma um passo de quem chegou. Não recebe nem guarda nada que diga quem foi. */
export async function registrarPasso(origem: Origem, porta: Porta, passo: Passo): Promise<void> {
  await sql()`
    insert into funil (dia, origem, porta, passo, vezes) values ((now() at time zone 'America/Fortaleza')::date, ${origem}, ${porta}, ${passo}, 1)
    on conflict (dia, origem, porta, passo) do update set vezes = funil.vezes + 1`;
}

/** Guarda uma sugestão. Quem manda muitas seguidas fica sem gravar até o dia seguinte. */
export async function registrarSugestao(matricula: string, s: { tipo: TipoSugestao; texto: string; tela: string; aparelho: string }): Promise<boolean> {
  const rows = await sql()`
    insert into sugestoes (matricula, tipo, texto, tela, aparelho)
    select ${matricula}, ${s.tipo}, ${s.texto}, ${s.tela}, ${s.aparelho}
     where (select count(*) from sugestoes where matricula = ${matricula} and criada_em > now() - interval '1 day') < 10
    returning id` as { id: number }[];
  return rows.length > 0;
}

/** Tira a pessoa da contagem. O total por tela fica, porque não diz de quem era. */
export async function sairDoUso(matricula: string): Promise<void> {
  const q = sql();
  await q.transaction([q`delete from visitas where matricula = ${matricula}`, q`delete from pessoas where matricula = ${matricula}`]);
}

/** Apaga tudo que o banco tem ligado à matrícula. */
export async function apagarTudo(matricula: string): Promise<void> {
  const q = sql();
  await q.transaction([
    q`delete from contas where matricula = ${matricula}`,
    q`delete from sugestoes where matricula = ${matricula}`,
    q`delete from push_inscricoes where matricula = ${matricula}`,
    q`delete from notificacoes where matricula = ${matricula}`,
    q`delete from preferencias where matricula = ${matricula}`,
    q`delete from visitas where matricula = ${matricula}`,
    q`delete from pessoas where matricula = ${matricula}`,
  ]);
}

/** Visitas e contagens de mais de um ano não servem para mais nada. */
export async function limparUso(): Promise<void> {
  const q = sql();
  await q.transaction([q`delete from visitas where dia < current_date - 400`, q`delete from uso where dia < current_date - 400`, q`delete from funil where dia < current_date - 400`]);
}

/** Tudo que o painel mostra. Os recortes por campus e turma são feitos na tela, com esta mesma resposta. */
export async function painel(): Promise<Painel> {
  const q = sql();
  const [pessoas, uso, avisos, [{ fora }], funil, sugestoes] = await Promise.all([
    q`with hoje as (select (now() at time zone 'America/Fortaleza')::date as d),
           v as (select matricula, array_agg((select d from hoje) - dia order by dia desc) as dias from visitas where dia > (select d from hoje) - 60 group by 1)
      select p.matricula, p.foto, p.campus, p.curso, p.ingresso, p.periodo, p.turno, p.aparelho, p.instalado, p.origem, p.criada_em, p.vista_em,
             coalesce(v.dias, '{}') as dias, f.dados->'humor'->>'tone' as tom, f.dados->'aparencia'->>'mode' as modo,
             exists (select 1 from push_inscricoes i where i.matricula = p.matricula) as push,
             case when c.matricula is null then null when c.erro is null then 'ligada' else 'erro' end as conta
        from pessoas p left join v using (matricula) left join preferencias f using (matricula) left join contas c using (matricula)
       order by p.vista_em desc limit 3000` as unknown as Promise<PessoaUso[]>,
    q`select campus, nome, sum(vezes)::int as vezes from uso where dia > (now() at time zone 'America/Fortaleza')::date - 30 group by 1, 2` as unknown as Promise<Painel['uso']>,
    q`select tipo, count(*)::int as n, count(lida_em)::int as lidas from notificacoes where criada_em > now() - interval '30 days' group by 1 order by 2 desc` as unknown as Promise<Painel['avisos']>,
    q`select count(*)::int as fora from (select matricula from notificacoes union select matricula from preferencias) x
       where not exists (select 1 from pessoas p where p.matricula = x.matricula)` as unknown as Promise<{ fora: number }[]>,
    q`with hoje as (select (now() at time zone 'America/Fortaleza')::date as d)
      select (select d from hoje) - dia as ha, origem, porta, passo, vezes from funil where dia > (select d from hoje) - 30` as unknown as Promise<LinhaFunil[]>,
    q`select s.id::int as id, s.matricula, coalesce(p.foto, '') as foto, s.tipo, s.texto, s.tela, s.aparelho, s.criada_em
        from sugestoes s left join pessoas p using (matricula) order by s.criada_em desc limit 200` as unknown as Promise<Sugestao[]>,
  ]);
  return { pessoas, uso, avisos, fora, funil, sugestoes };
}
