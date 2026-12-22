// Função serverless (Vercel): quem usa o Supaco e o que usa. A pessoa prova quem é com o próprio token do SUAP.
//
//   POST   /api/uso            marca a visita do dia e soma as telas abertas {perfil, telas}
//   POST   /api/uso?op=sair    tira a pessoa da contagem
//   DELETE /api/uso            apaga tudo que o banco tem ligado à matrícula
//   GET    /api/uso            o painel, só para o dono (SUPACO_PESSOAL_MATRICULA)
import type { Perfil } from '../src/lib/painel.js';
import { conhecido } from '../src/lib/telas.js';
import { apagarTudo, painel, registrarUso, sairDoUso, type Contagem } from './_lib/db.js';
import { autenticar } from './_lib/quem.js';

const noStore = { 'Cache-Control': 'no-store' };
const ok = (data: unknown) => Response.json(data, { headers: noStore });
const bad = (detail: string, status = 400) => Response.json({ detail }, { status, headers: noStore });

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const um = <T extends string>(v: unknown, de: readonly T[]): T | '' => (de.includes(v as T) ? (v as T) : '');

/** A matrícula do IFRN começa com o ano e o semestre de entrada: 20251... entrou em 2025.1. */
export const ingressoDe = (matricula: string) => { const m = matricula.match(/^(20\d\d)([12])\d{6,}$/); return m ? `${m[1]}.${m[2]}` : ''; };

export function lerPerfil(raw: unknown, matricula: string): Perfil {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const periodo = Number(p.periodo);
  return {
    campus: str(p.campus, 12).toUpperCase(), curso: str(p.curso, 120), ingresso: ingressoDe(matricula),
    periodo: Number.isInteger(periodo) && periodo > 0 && periodo < 30 ? periodo : null,
    turno: um(p.turno, ['Matutino', 'Vespertino', 'Noturno']), aparelho: um(p.aparelho, ['celular', 'computador']), instalado: p.instalado === true,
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

export async function POST(request: Request) {
  const who = await autenticar(request);
  if (who instanceof Response) return who;
  if (new URL(request.url).searchParams.get('op') === 'sair') { await sairDoUso(who); return ok({ ok: true }); }
  const b = await request.json().catch(() => null) as { perfil?: unknown; telas?: unknown } | null;
  if (!b || typeof b !== 'object') return bad('Formato inválido.');
  await registrarUso(who, lerPerfil(b.perfil, who), lerTelas(b.telas));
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
