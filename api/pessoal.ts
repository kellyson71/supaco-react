// Função serverless (Vercel): o painel pessoal de atividades. O supaco-cli envia o retrato do
// monitor e os arquivos das atividades; a página /atividades lê, mostra os documentos e deixa
// pedidos de entrega que o monitor do PC busca e executa. Todos provam quem são com o próprio
// token do SUAP: a função pergunta ao SUAP de quem é o token e só aceita a matrícula do dono
// (SUPACO_PESSOAL_MATRICULA). Tudo fica num Blob privado, nunca num endereço público.
//
//   GET  /api/pessoal                      retrato + pedidos recentes            (página)
//   POST /api/pessoal                      grava o retrato                       (CLI)
//   GET  /api/pessoal?op=file&task&path    baixa um arquivo da atividade         (página)
//   POST /api/pessoal?op=file&task&path    envia um arquivo (até 4 MB)           (CLI)
//   POST /api/pessoal?op=cmd               pede uma entrega {task, action}       (página)
//   GET  /api/pessoal?op=cmds              pedidos na fila                       (CLI)
//   POST /api/pessoal?op=cmdstatus         atualiza um pedido {id, status, ...}  (CLI)

import { del, get, list, put } from '@vercel/blob';

const SUAP = 'https://suap.ifrn.edu.br';
const OWNER = (process.env.SUPACO_PESSOAL_MATRICULA ?? '').trim();
const MAX_JSON = 768 * 1024;
const MAX_FILE = 4 * 1024 * 1024; // o corpo de uma função da Vercel vai até ~4,5 MB
const dataPath = () => `pessoal/${OWNER}.json`;
const root = () => `pessoal/${OWNER}/`;

type Command = { id: string; task: string; action: 'send' | 'review'; status: 'queued' | 'running' | 'done' | 'failed'; at: number; updated?: number; detail?: string };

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
const bad = (detail: string, status = 400) => Response.json({ detail }, { status });

/** Caminho de arquivo seguro: "entrega/respostas.pdf", sem "..", sem barra no começo. */
function filePath(url: URL): string | null {
  const task = url.searchParams.get('task') ?? '';
  const path = url.searchParams.get('path') ?? '';
  if (!/^[\w-]{1,40}$/.test(task)) return null;
  if (!path || path.length > 300 || path.startsWith('/') || path.split('/').some((p) => p === '..' || p === '' || p === '.')) return null;
  return `${root()}files/${task}/${path}`;
}

async function readJSON<T>(pathname: string): Promise<T | null> {
  const file = await get(pathname, { access: 'private', useCache: false }).catch(() => null);
  if (!file || file.statusCode !== 200 || !file.stream) return null;
  return JSON.parse(await new Response(file.stream).text()) as T;
}

const putJSON = (pathname: string, value: unknown) =>
  put(pathname, JSON.stringify(value), { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json' });

/** Pedidos de entrega das últimas 24 h; os mais antigos são apagados. */
async function commands(): Promise<Command[]> {
  const { blobs } = await list({ prefix: `${root()}cmds/`, limit: 50 });
  const cutoff = Date.now() - 24 * 3600_000;
  const old = blobs.filter((b) => new Date(b.uploadedAt).getTime() < cutoff).map((b) => b.url);
  if (old.length) await del(old).catch(() => {});
  const fresh = blobs.filter((b) => new Date(b.uploadedAt).getTime() >= cutoff);
  const out = await Promise.all(fresh.map((b) => readJSON<Command>(b.pathname)));
  return out.filter((c): c is Command => !!c).sort((a, b) => b.at - a.at);
}

export async function GET(request: Request) {
  const denied = await authorize(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const op = url.searchParams.get('op');

  if (op === 'file') {
    const path = filePath(url);
    if (!path) return bad('arquivo inválido');
    const file = await get(path, { access: 'private' }).catch(() => null);
    if (!file || file.statusCode !== 200 || !file.stream) return bad('arquivo não encontrado', 404);
    return new Response(file.stream, {
      headers: { 'Content-Type': file.blob.contentType || 'application/octet-stream', 'Cache-Control': 'private, max-age=300' },
    });
  }
  if (op === 'cmds') {
    const list = await commands();
    return Response.json(list.filter((c) => c.status === 'queued'), { headers: noStore });
  }

  const [data, cmds] = await Promise.all([readJSON<Record<string, unknown>>(dataPath()), commands().catch(() => [])]);
  if (!data) return Response.json({ empty: true }, { headers: noStore });
  return Response.json({ ...data, commands: cmds }, { headers: noStore });
}

export async function POST(request: Request) {
  const denied = await authorize(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const op = url.searchParams.get('op');

  if (op === 'file') {
    const path = filePath(url);
    if (!path) return bad('arquivo inválido');
    const body = await request.arrayBuffer();
    if (body.byteLength > MAX_FILE) return bad('arquivo grande demais', 413);
    await put(path, body, {
      access: 'private', allowOverwrite: true, addRandomSuffix: false,
      contentType: request.headers.get('content-type') || 'application/octet-stream',
    });
    return Response.json({ ok: true }, { headers: noStore });
  }

  const text = await request.text();
  if (text.length > MAX_JSON) return bad('grande demais', 413);
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text);
  } catch {
    return bad('JSON inválido');
  }

  if (op === 'cmd') {
    const task = String(body.task ?? '');
    const action = body.action === 'review' ? 'review' : 'send';
    if (!/^[\w-]{1,40}$/.test(task)) return bad('atividade inválida');
    // um pedido por atividade de cada vez: tocar de novo no botão não duplica a entrega
    const pending = (await commands()).find((c) => c.task === task && (c.status === 'queued' || c.status === 'running'));
    if (pending) return Response.json(pending, { headers: noStore });
    const cmd: Command = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, task, action, status: 'queued', at: Date.now() };
    await putJSON(`${root()}cmds/${cmd.id}.json`, cmd);
    return Response.json(cmd, { headers: noStore });
  }
  if (op === 'cmdstatus') {
    const id = String(body.id ?? '');
    if (!/^[\w-]{1,40}$/.test(id)) return bad('pedido inválido');
    const cmd = await readJSON<Command>(`${root()}cmds/${id}.json`);
    if (!cmd) return bad('pedido não encontrado', 404);
    const status = ['running', 'done', 'failed'].includes(String(body.status)) ? (body.status as Command['status']) : cmd.status;
    const next: Command = { ...cmd, status, updated: Date.now(), detail: body.detail ? String(body.detail).slice(0, 300) : cmd.detail };
    await putJSON(`${root()}cmds/${id}.json`, next);
    return Response.json(next, { headers: noStore });
  }

  await put(dataPath(), text, { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json' });
  return Response.json({ ok: true }, { headers: noStore });
}
