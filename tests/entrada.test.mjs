// A entrada pelo site do SUAP (OAuth com PKCE), com o SUAP simulado.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { beforeEach, test } from 'node:test';

const loja = new Map();
globalThis.localStorage = { getItem: (k) => loja.get(k) ?? null, setItem: (k, v) => loja.set(k, String(v)), removeItem: (k) => loja.delete(k) };
let foi = '', pedidos = [], responder;
const local = { origin: 'https://supaco.vercel.app', pathname: '/', search: '', hash: '', assign: (u) => { foi = u; } };
globalThis.window = { location: local, addEventListener() {} };
globalThis.history = { state: null, replaceState: (_s, _t, u) => { local.search = ''; local.pathname = u; } };
const json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'Content-Type': 'application/json' } });
globalThis.fetch = async (url, o = {}) => { const p = { url: String(url), corpo: Object.fromEntries(new URLSearchParams(o.body ?? '')), auth: o.headers?.Authorization }; pedidos.push(p); return responder(p); };
const api = await import('../src/lib/api.ts');
const suap = (p) => (p.url.endsWith('/o/token/') ? json({ access_token: 'opaco-1', refresh_token: 'renova-1', expires_in: 36000 }) : json({ identificacao: '20251010101010' }));
beforeEach(() => { loja.clear(); pedidos = []; foi = ''; local.search = ''; local.pathname = '/'; responder = suap; });
const ir = async () => { await api.entrarPeloSuap(); return new URL(foi).searchParams; };

test('SUAP: vai com o desafio e volta com o verificador que o gerou; nenhum segredo sai daqui', async () => {
  local.pathname = '/retrospectiva';
  const q = await ir();
  assert.deepEqual([q.get('response_type'), q.get('redirect_uri'), q.get('code_challenge_method'), q.has('client_secret')], ['code', 'https://supaco.vercel.app/', 'S256', false]);
  assert.equal(q.get('scope'), 'identificacao');
  local.pathname = '/'; local.search = `?code=abc&state=${q.get('state')}`;
  const volta = api.voltaDoSuap();
  assert.equal(local.search, '', 'o código sai do endereço');
  assert.equal(await api.concluirEntrada(volta), '/retrospectiva');
  const { corpo } = pedidos[0];
  assert.equal(createHash('sha256').update(corpo.code_verifier).digest('base64url'), q.get('code_challenge'));
  assert.deepEqual([corpo.grant_type, corpo.code, 'client_secret' in corpo], ['authorization_code', 'abc', false]);
  assert.equal(pedidos[1].auth, 'Bearer opaco-1');
  assert.equal(loja.get('supaco:user'), '20251010101010');
  assert.ok(!loja.has('supaco:pedido-suap'));
});
test('SUAP: resposta de outro pedido, vencida ou recusada não entra e não derruba quem já estava', async () => {
  loja.set('supaco:user', 'antes');
  await ir();
  await assert.rejects(api.concluirEntrada({ code: 'abc', state: 'outro', error: null }), /venceu/);
  const q = await ir();
  await assert.rejects(api.concluirEntrada({ code: null, state: q.get('state'), error: 'access_denied' }), /não autorizou/);
  const q2 = await ir();
  responder = () => json({ error: 'invalid_grant' }, 400);
  await assert.rejects(api.concluirEntrada({ code: 'abc', state: q2.get('state'), error: null }), /não confirmou/);
  assert.equal(loja.get('supaco:user'), 'antes');
});
test('SUAP: se o token não abre as notas, não entra e manda para a matrícula', async () => {
  const q = await ir();
  responder = (p) => (p.url.includes('/ensino/') ? json({ detail: 'negado' }, 403) : suap(p));
  await assert.rejects(api.concluirEntrada({ code: 'abc', state: q.get('state'), error: null }), /a matrícula e a senha/);
  assert.ok(!loja.has('supaco:access') && !loja.has('supaco:user'));
});
test('SUAP: sem pedido feito aqui, um endereço com code e state é ignorado', () => {
  local.search = '?code=abc&state=xyz';
  assert.equal(api.voltaDoSuap(), null);
});
test('SUAP: token vencido se renova pelo OAuth e guarda a renovação nova', async () => {
  const q = await ir();
  await api.concluirEntrada({ code: 'abc', state: q.get('state'), error: null });
  loja.set('supaco:vence', String(Date.now() - 1000));
  pedidos = [];
  responder = (p) => (p.url.endsWith('/o/token/') ? json({ access_token: 'opaco-2', refresh_token: 'renova-2', expires_in: 36000 }) : json({ ok: 1 }));
  await api.get('/api/rh/eu/');
  assert.deepEqual([pedidos[0].corpo.grant_type, pedidos[0].corpo.refresh_token, pedidos[1].auth], ['refresh_token', 'renova-1', 'Bearer opaco-2']);
  assert.equal([...loja.values()].includes('renova-2'), true);
});
test('SUAP: fora dos endereços cadastrados, a entrada é pela matrícula', () => {
  assert.equal(api.temEntradaPeloSuap(), true);
  local.origin = 'https://outra.vercel.app';
  assert.equal(api.temEntradaPeloSuap(), false);
  local.origin = 'https://supaco.vercel.app';
});
