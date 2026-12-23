// API da foto (api/campus.ts?foto=): só para quem está logado, só do SUAP e só imagem. SUAP falso.
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

let pedidos = [], destino, tipo;
mock.method(globalThis, 'fetch', async (url, opts) => {
  const u = String(url);
  if (u.endsWith('/api/rh/eu/')) return opts.headers.Authorization === 'Bearer bom' ? Response.json({ identificacao: '2026' }) : new Response('', { status: 401 });
  pedidos.push(u);
  if (u.includes('/vinculo/')) return new Response(null, { status: 302, headers: { location: destino } });
  return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': tipo } });
});
const { GET } = await import('../api/campus.ts');
const ID = '0a5a83dd-0000-4000-8000-000000000001';
const pede = (v = ID, auth = 'bom') => GET(new Request(`https://local/api/campus?foto=${encodeURIComponent(v)}`, { headers: auth ? { authorization: `Bearer ${auth}` } : {} }));
beforeEach(() => { pedidos = []; destino = 'https://cdn.suap.ifrn.edu.br/media/fotos/75x100/1.jpg?x=1'; tipo = 'image/jpeg'; });

test('devolve a foto em texto para quem está logado', async () => {
  const r = await pede();
  assert.equal(r.status, 200);
  assert.equal((await r.json()).foto, 'data:image/jpeg;base64,AQID');
  assert.match(r.headers.get('cache-control'), /private/);
});

test('sem login, com sessão recusada ou com endereço estranho, nem consulta o SUAP', async () => {
  assert.equal((await pede(ID, '')).status, 401);
  assert.equal((await pede(ID, 'ruim')).status, 401);
  assert.equal((await pede('../../admin')).status, 400);
  assert.equal((await pede('')).status, 400);
  assert.deepEqual(pedidos, []);
});

test('não segue para outro servidor nem entrega o que não é imagem', async () => {
  for (const d of ['https://exemplo.com/x.jpg', 'http://cdn.suap.ifrn.edu.br/x.jpg', '/accounts/login/']) { destino = d; pedidos = []; assert.equal((await pede()).status, 404, d); assert.equal(pedidos.length, 1); }
  destino = 'https://cdn.suap.ifrn.edu.br/x'; tipo = 'text/html';
  assert.equal((await pede()).status, 404);
});
