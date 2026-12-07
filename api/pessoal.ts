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

import { BlobPreconditionFailedError, get, list, put } from '@vercel/blob';

const SUAP = 'https://suap.ifrn.edu.br';
const OWNER = (process.env.SUPACO_PESSOAL_MATRICULA ?? '').trim();
const MAX_JSON = 768 * 1024;
const MAX_FILE = 4 * 1024 * 1024; // o corpo de uma função da Vercel vai até ~4,5 MB
const dataPath = () => `pessoal/${OWNER}.json`;
const root = () => `pessoal/${OWNER}/`;

type Command = { id: string; task: string; action: 'send' | 'review'; status: 'queued' | 'running' | 'done' | 'failed'; at: number; updated?: number; detail?: string; expired?: boolean };

// Quem é o dono de cada token, por alguns minutos (o SUAP responde em ~300 ms)
const who = new Map<string, { matricula: string; until: number }>();

async function matriculaOf(auth: string): Promise<string | null> {
  const hit = who.get(auth);
  if (hit && hit.until > Date.now()) return hit.matricula;
  const r = await fetch(`${SUAP}/api/rh/eu/`, { headers: { Accept: 'application/json', Authorization: auth }, signal: AbortSignal.timeout(10_000) });
  if (r.status === 401 || r.status === 403) return null;
  if (!r.ok) throw new Error('SUAP indisponível');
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
  let matricula: string | null;
  try { matricula = await matriculaOf(auth); }
  catch { return Response.json({ detail: 'Não foi possível conferir a sessão no SUAP. Tente novamente.' }, { status: 503 }); }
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

async function readVersion<T>(pathname: string): Promise<{ value: T; etag: string } | null> {
  const file = await get(pathname, { access: 'private', useCache: false });
  if (!file || file.statusCode !== 200 || !file.stream) return null;
  return { value: JSON.parse(await new Response(file.stream).text()) as T, etag: file.blob.etag };
}
async function readJSON<T>(pathname: string): Promise<T | null> {
  return (await readVersion<T>(pathname))?.value ?? null;
}
const putJSON = (pathname: string, value: unknown, etag?: string) =>
  put(pathname, JSON.stringify(value), { access: 'private', allowOverwrite: !!etag, ...(etag ? { ifMatch: etag } : {}), addRandomSuffix: false, contentType: 'application/json' });

// An interrupted browser job is never automatically sent a second time.
async function commands(): Promise<Command[]> {
  const out: Command[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: `${root()}cmds/`, limit: 100, cursor });
    for (const blob of page.blobs) {
      const version = await readVersion<Command>(blob.pathname);
      if (!version) continue;
      let c = version.value;
      const stale = c.status === 'running' ? Date.now() - (c.updated ?? c.at) > 20 * 60_000
        : c.status === 'queued' && Date.now() - c.at > 15 * 60_000;
      if (stale) {
        const expired: Command = { ...c, status: 'failed', expired: true, updated: Date.now(), detail: c.status === 'queued'
          ? 'O PC não recebeu o pedido em 15 minutos. Peça novamente quando estiver online.'
          : 'A execução foi interrompida ou não confirmou. Confira o Classroom antes de tentar novamente.' };
        try { await putJSON(blob.pathname, expired, version.etag); c = expired; }
        catch (e) { if (!(e instanceof BlobPreconditionFailedError)) throw e; c = (await readJSON<Command>(blob.pathname)) ?? c; }
      }
      if (Date.now() - c.at < 24 * 3600_000 || c.status === 'queued' || c.status === 'running') out.push(c);
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out.sort((a, b) => b.at - a.at);
}

export async function GET(request: Request) {
  const denied = await authorize(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const op = url.searchParams.get('op');
  if (op === 'access') return Response.json({ allowed: true }, { headers: noStore });

  if (op === 'file') {
    const path = filePath(url);
    if (!path) return bad('arquivo inválido');
    const file = await get(path, { access: 'private', useCache: false }).catch(() => null);
    if (!file || file.statusCode !== 200 || !file.stream) return bad('arquivo não encontrado', 404);
    return new Response(file.stream, {
      headers: { 'Content-Type': file.blob.contentType || 'application/octet-stream', 'Cache-Control': 'private, no-store' },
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
    if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('objeto JSON esperado');
  } catch {
    return bad('JSON inválido');
  }

  if (op === 'cmd') {
    const task = String(body.task ?? '');
    if (body.action !== 'review' && body.action !== 'send') return bad('ação inválida');
    const action = body.action;
    if (!/^[\w-]{1,40}$/.test(task)) return bad('atividade inválida');
    // um pedido por atividade de cada vez: tocar de novo no botão não duplica a entrega
    const pending = (await commands()).find((c) => c.task === task && (c.status === 'queued' || c.status === 'running'));
    if (pending) return Response.json(pending, { headers: noStore });
    // One atomic slot per task. Concurrent requests cannot create duplicate jobs.
    const pathname = `${root()}cmds/${task}.json`;
    const old = await readVersion<Command>(pathname);
    if (old && (old.value.status === 'queued' || old.value.status === 'running')) return Response.json(old.value, { headers: noStore });
    const cmd: Command = { id: task, task, action, status: 'queued', at: Math.max(Date.now(), (old?.value.at ?? 0) + 1) };
    try { await putJSON(pathname, cmd, old?.etag); }
    catch { return bad('O pedido mudou. Atualize antes de tentar novamente.', 409); }
    return Response.json(cmd, { headers: noStore });
  }
  if (op === 'cmdstatus') {
    const id = String(body.id ?? '');
    if (!/^[\w-]{1,40}$/.test(id)) return bad('pedido inválido');
    const pathname = `${root()}cmds/${id}.json`;
    const version = await readVersion<Command>(pathname);
    if (!version) return bad('pedido não encontrado', 404);
    const cmd = version.value;
    if (body.at !== cmd.at) return bad('versão do pedido mudou; atualize o CLI', 409);
    const status = String(body.status);
    const claim = status === 'running' && cmd.status === 'queued' && Date.now() - cmd.at <= 15 * 60_000;
    const finish = (status === 'done' || status === 'failed') && (cmd.status === 'running' || cmd.status === 'queued' || (cmd.expired === true && cmd.status === 'failed' && status === 'done'));
    if (!claim && !finish) return bad('transição inválida', 409);
    const next: Command = { ...cmd, status: status as Command['status'], updated: Date.now(), detail: body.detail ? String(body.detail).slice(0, 300) : cmd.detail };
    try { await putJSON(pathname, next, version.etag); }
    catch (e) { if (e instanceof BlobPreconditionFailedError) return bad('pedido já adquirido por outra execução', 409); throw e; }

    return Response.json(next, { headers: noStore });
  }

  if (body.v !== 1 || body.matricula !== OWNER || !Array.isArray(body.pending) || !body.monitor || !Number.isFinite(body.generated)) return bad('retrato inválido');
  const current = await readVersion<Record<string, unknown>>(dataPath());
  if (current && Number(current.value.generated) > Number(body.generated)) return bad('retrato antigo', 409);
  await put(dataPath(), text, { access: 'private', allowOverwrite: !!current, ...(current ? { ifMatch: current.etag } : {}), addRandomSuffix: false, contentType: 'application/json' });
  return Response.json({ ok: true }, { headers: noStore });
}
