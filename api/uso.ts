// Função serverless (Vercel): quem usa o Supaco e o que usa. A pessoa prova quem é com o próprio token do SUAP.
//
//   POST   /api/uso            marca a visita do dia e soma as telas abertas {perfil, telas}
//   POST   /api/uso?op=passo   soma um passo de quem chegou, sem login e sem dizer quem é {origem, porta, passo}
//   POST   /api/uso?op=sair    tira a pessoa da contagem
//   POST   /api/uso?op=sugestao guarda uma sugestão ou um problema {tipo, texto, tela, aparelho}
//   DELETE /api/uso            apaga tudo que o banco tem ligado à matrícula
//   GET    /api/uso            o painel, só para o dono (SUPACO_PESSOAL_MATRICULA)
import { ehOrigem, ehPasso, ehPorta } from '../src/lib/funil.js';
import { ehTipoSugestao, type Perfil } from '../src/lib/painel.js';
import { conhecido } from '../src/lib/telas.js';
import { apagarTudo, painel, registrarPasso, registrarSugestao, registrarUso, sairDoUso, type Contagem } from './_lib/db.js';
import { autenticar } from './_lib/quem.js';

const noStore = { 'Cache-Control': 'no-store' };
const ok = (data: unknown) => Response.json(data, { headers: noStore });
const bad = (detail: string, status = 400) => Response.json({ detail }, { status, headers: noStore });

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const um = <T extends string>(v: unknown, de: readonly T[]): T | '' => (de.includes(v as T) ? (v as T) : '');

/** Só o caminho de uma foto do próprio SUAP: o painel põe isso direto numa imagem. */
export function lerFoto(v: unknown): string {
  const f = typeof v === 'string' ? v.trim() : '';
  if (f.length > 300) return '';
  if (/^\/media\/[\w./-]+$/.test(f) && !f.includes('..')) return f;
  try { const u = new URL(f); return u.protocol === 'https:' && /^(cdn\.)?suap\.ifrn\.edu\.br$/.test(u.hostname) ? u.href : ''; } catch { return ''; }
}

/** A matrícula do IFRN começa com o ano e o semestre de entrada: 20251... entrou em 2025.1. */
export const ingressoDe = (matricula: string) => { const m = matricula.match(/^(20\d\d)([12])\d{6,}$/); return m ? `${m[1]}.${m[2]}` : ''; };

export function lerPerfil(raw: unknown, matricula: string): Perfil {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const periodo = Number(p.periodo);
  return {
    campus: str(p.campus, 12).toUpperCase(), curso: str(p.curso, 120), ingresso: ingressoDe(matricula),
    periodo: Number.isInteger(periodo) && periodo > 0 && periodo < 30 ? periodo : null,
    turno: um(p.turno, ['Matutino', 'Vespertino', 'Noturno']), aparelho: um(p.aparelho, ['celular', 'computador']), instalado: p.instalado === true,
    foto: lerFoto(p.foto),
  };
}

/** Só nomes conhecidos, da última semana, com teto: ninguém infla o painel mandando número grande. */
export function lerTelas(raw: unknown): Contagem[] {
  if (!Array.isArray(raw)) return [];
  return (raw.slice(0, 80) as Record<string, unknown>[]).flatMap((t) => {
    const nome = str(t?.nome, 40), ha = Number(t?.ha), vezes = Number(t?.vezes);
    return conhecido(nome) && Number.isInteger(ha) && ha >= 0 && ha <= 7 && Number.isInteger(vezes) && vezes > 0 ? [{ ha, nome, vezes: Math.min(vezes, 200) }] : [];
  });
}

/** Aberto, porque conta quem ainda não entrou: aceita só nomes conhecidos, um por vez e vindos do próprio site. */
async function somarPasso(request: Request) {
  let host = '';
  try { host = new URL(request.headers.get('origin') ?? '').host; } catch { /* sem origem */ }
  if (!host || host !== (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url).host)) return bad('origem inválida', 403);
  const b = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!b || !ehOrigem(b.origem) || !ehPorta(b.porta) || !ehPasso(b.passo)) return bad('Formato inválido.');
  await registrarPasso(b.origem, b.porta, b.passo);
  return ok({ ok: true });
}

async function guardarSugestao(request: Request, who: string) {
  const b = await request.json().catch(() => null) as Record<string, unknown> | null;
  // O texto guarda as quebras de linha, só tira o excesso
  const texto = typeof b?.texto === 'string' ? b.texto.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 2000) : '';
  if (!b || !ehTipoSugestao(b.tipo) || texto.length < 3) return bad('Escreva um pouco mais.');
  const tela = str(b.tela, 40);
  const salvou = await registrarSugestao(who, { tipo: b.tipo, texto, tela: conhecido(tela) ? tela : '', aparelho: um(b.aparelho, ['celular', 'computador']) });
  return salvou ? ok({ ok: true }) : bad('Você já mandou muitas hoje. Tente amanhã.', 429);
}

export async function POST(request: Request) {
  const op = new URL(request.url).searchParams.get('op');
  if (op === 'passo') return somarPasso(request);
  const who = await autenticar(request);
  if (who instanceof Response) return who;
  if (op === 'sair') { await sairDoUso(who); return ok({ ok: true }); }
  if (op === 'sugestao') return guardarSugestao(request, who);
  const b = await request.json().catch(() => null) as { perfil?: unknown; telas?: unknown } | null;
  if (!b || typeof b !== 'object') return bad('Formato inválido.');
  const veio = (b.perfil as Record<string, unknown> | undefined)?.origem;
  await registrarUso(who, lerPerfil(b.perfil, who), lerTelas(b.telas), ehOrigem(veio) ? veio : '');
  return ok({ ok: true });
}

export async function DELETE(request: Request) {
  const who = await autenticar(request);
  if (who instanceof Response) return who;
  await apagarTudo(who);
  return ok({ ok: true });
}

export async function GET(request: Request) {
  const who = await autenticar(request);
  if (who instanceof Response) return who;
  // Para quem não é o dono, o painel simplesmente não existe
  const dono = (process.env.SUPACO_PESSOAL_MATRICULA ?? '').trim();
  if (!dono || who !== dono) return bad('não encontrado', 404);
  return ok(await painel());
}
