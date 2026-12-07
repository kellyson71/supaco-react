import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
process.env.SUPACO_PESSOAL_MATRICULA = 'owner';
const blobs = new Map();
let seq = 0;
class Conflict extends Error {}
mock.module('@vercel/blob', { namedExports: {
  BlobPreconditionFailedError: Conflict,
  get: async path => {
    const b = blobs.get(path);
    return b ? { statusCode: 200, stream: new Response(b.text).body, blob: { etag: b.etag } } : null;
  },
  put: async (path, text, opts) => {
    const old = blobs.get(path);
    if (opts.ifMatch && old?.etag !== opts.ifMatch || !opts.allowOverwrite && old) throw new Conflict();
    blobs.set(path, { text, etag: String(++seq) });
  },
  list: async ({ prefix, cursor, limit }) => {
    const keys = [...blobs.keys()].filter(k => k.startsWith(prefix));
    const offset = Number(cursor || 0);
    return { blobs: keys.slice(offset, offset + limit).map(pathname => ({ pathname })), hasMore: keys.length > offset + limit, cursor: String(offset + limit) };
  },
} });
mock.method(globalThis, 'fetch', async (_url, opts) => Response.json({ identificacao: opts.headers.Authorization === 'Bearer other' ? 'other' : 'owner' }));
const { GET, POST } = await import('../api/pessoal.ts');
const req = (op, body, auth = 'owner') => new Request(`https://local/api/pessoal?op=${op}`, { method: body === undefined ? 'GET' : 'POST', headers: { authorization: `Bearer ${auth}` }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const submit = async (task = 'a') => (await POST(req('cmd', { task, action: 'send' }))).json();
const path = id => `pessoal/owner/cmds/${id}.json`;

test('owner-only authorization and input validation', async () => {
  assert.equal((await GET(req('access', undefined, 'other'))).status, 404);
  assert.equal((await GET(req('access'))).status, 200);
  assert.equal((await POST(req('cmd', { task: 'a', action: 'unknown' }))).status, 400);
  assert.equal((await POST(req('cmd', null))).status, 400);
});
test('simultaneous submissions create one task slot; only one claimant can run', async () => {
  blobs.clear();
  await Promise.all([submit(), submit()]);
  assert.equal(blobs.size, 1);
  const c = JSON.parse(blobs.get(path('a')).text);
  const responses = await Promise.all([POST(req('cmdstatus', { ...c, status: 'running' })), POST(req('cmdstatus', { ...c, status: 'running' }))]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
  assert.equal((await GET(req('cmds')).then(r => r.json())).length, 0);
});
test('old attempts cannot overwrite a new attempt', async () => {
  blobs.clear();
  const c = await submit();
  assert.equal((await POST(req('cmdstatus', { ...c, status: 'failed' }))).status, 200);
  const next = await submit();
  assert.ok(next.at > c.at);
  assert.equal((await POST(req('cmdstatus', { ...c, status: 'done' }))).status, 409);
});
test('expired queued or interrupted running jobs fail instead of resending', async () => {
  blobs.clear();
  for (const status of ['queued', 'running']) blobs.set(path(status), { etag: String(++seq), text: JSON.stringify({ id: status, task: status, action: 'send', status, at: Date.now() - 25 * 60_000 }) });
  assert.deepEqual(await GET(req('cmds')).then(r => r.json()), []);
  for (const b of blobs.values()) assert.equal(JSON.parse(b.text).status, 'failed');
});
test('queue pagination does not hide commands after the first page', async () => {
  blobs.clear();
  for (let i = 0; i < 105; i++) blobs.set(path(String(i)), { etag: String(++seq), text: JSON.stringify({ id: String(i), task: String(i), status: 'queued', action: 'send', at: Date.now() }) });
  assert.equal((await GET(req('cmds')).then(r => r.json())).length, 105);
});
