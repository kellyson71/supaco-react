// Função serverless (Vercel): o painel pessoal de atividades. O supaco-cli envia o retrato do
// monitor (POST) e a página /pessoal lê (GET). Os dois provam quem são com o próprio token do
// SUAP: a função pergunta ao SUAP de quem é o token e só aceita a matrícula do dono
// (SUPACO_PESSOAL_MATRICULA). Os dados ficam num Blob privado, nunca num endereço público.

import { get, put } from '@vercel/blob';

const SUAP = 'https://suap.ifrn.edu.br';
const OWNER = (process.env.SUPACO_PESSOAL_MATRICULA ?? '').trim();
const MAX_BYTES = 512 * 1024;
const path = () => `pessoal/${OWNER}.json`;

// Quem é o dono de cada token, por alguns minutos (o SUAP responde em ~300 ms)
const who = new Map<string, { matricula: string; until: number }>();

async function matriculaOf(auth: string): Promise<string | null> {
  const hit = who.get(auth);
  if (hit && hit.until > Date.now()) return hit.matricula;
  const r = await fetch(`${SUAP}/api/rh/eu/`, { headers: { Accept: 'application/json', Authorization: auth } });
  if (!r.ok) return null;
  const eu = (await r.json()) as { identificacao?: string; matricula?: string };
  const matricula = String(eu.identificacao ?? eu.matricula ?? '').trim();
  if (who.size > 50) who.clear();
  who.set(auth, { matricula, until: Date.now() + 5 * 60_000 });
  return matricula;
}

async function authorize(request: Request): Promise<Response | null> {
  if (!OWNER) return Response.json({ detail: 'painel pessoal não configurado' }, { status: 404 });
  const auth = request.headers.get('authorization') ?? '';
  if (!/^Bearer [\w.-]+$/.test(auth)) return Response.json({ detail: 'Unauthorized' }, { status: 401 });
  const matricula = await matriculaOf(auth).catch(() => null);
  if (matricula === null) return Response.json({ detail: 'Unauthorized' }, { status: 401 });
  // Para quem não é o dono, a página simplesmente não existe
  if (matricula !== OWNER) return Response.json({ detail: 'não encontrado' }, { status: 404 });
  return null;
}

const noStore = { 'Cache-Control': 'no-store' };

export async function GET(request: Request) {
  const denied = await authorize(request);
  if (denied) return denied;
  const file = await get(path(), { access: 'private', useCache: false }).catch(() => null);
  if (!file || file.statusCode !== 200 || !file.stream) return Response.json({ empty: true }, { headers: noStore });
  return new Response(file.stream, { headers: { 'Content-Type': 'application/json', ...noStore } });
}

export async function POST(request: Request) {
  const denied = await authorize(request);
  if (denied) return denied;
  const body = await request.text();
  if (body.length > MAX_BYTES) return Response.json({ detail: 'grande demais' }, { status: 413 });
  try {
    JSON.parse(body);
  } catch {
    return Response.json({ detail: 'JSON inválido' }, { status: 400 });
  }
  await put(path(), body, { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json' });
  return Response.json({ ok: true }, { headers: noStore });
}
