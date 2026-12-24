// API de uso (api/uso.ts): quem pode ver o painel, o que é aceito e o que é apagado. Banco e SUAP falsos.
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPACO_PESSOAL_MATRICULA = '20251094040011';
const feito = [];
mock.module(new URL('../api/_lib/db.ts', import.meta.url).href, { exports: {
  registrarUso: async (...a) => { feito.push(['registrar', ...a]); },
  registrarPasso: async (...a) => { feito.push(['passo', ...a]); },
  sairDoUso: async (m) => { feito.push(['sair', m]); },
  apagarTudo: async (m) => { feito.push(['apagar', m]); },
  registrarSugestao: async (...a) => { feito.push(['sugestao', ...a]); return a[1].texto !== 'cheio'; },
  painel: async () => ({ pessoas: [], uso: [], avisos: [], fora: 0 }),
} });
mock.method(globalThis, 'fetch', async (_url, opts) => {
  const m = opts.headers.Authorization.replace('Bearer ', '');
  return m === 'invalido' ? new Response('', { status: 401 }) : Response.json({ identificacao: m });
});
const { GET, POST, DELETE, lerFoto, lerPerfil, lerTelas } = await import('../api/uso.ts');
const DONO = '20251094040011', OUTRA = '20242094040022';
const req = (method, auth, body, op = '') => new Request(`https://local/api/uso${op}`, { method, headers: auth ? { authorization: `Bearer ${auth}` } : {}, body: body && JSON.stringify(body) });
beforeEach(() => { feito.length = 0; });

test('o painel só existe para o dono', async () => {
  assert.equal((await GET(req('GET', DONO))).status, 200);
  assert.equal((await GET(req('GET', OUTRA))).status, 404);
  assert.equal((await GET(req('GET', 'invalido'))).status, 401);
  assert.equal((await GET(req('GET', ''))).status, 401);
  process.env.SUPACO_PESSOAL_MATRICULA = '';
  assert.equal((await GET(req('GET', DONO))).status, 404, 'sem dono configurado, ninguém entra');
  process.env.SUPACO_PESSOAL_MATRICULA = DONO;
});
test('registra para a própria matrícula, com o ingresso tirado dela', async () => {
  await POST(req('POST', OUTRA, { matricula: DONO, perfil: { campus: 'pf', curso: ' ADS ', periodo: 3, turno: 'Vespertino', aparelho: 'celular', instalado: true, ingresso: '1990.1' }, telas: [{ ha: 0, nome: 'hoje', vezes: 3 }] }));
  assert.deepEqual(feito, [['registrar', OUTRA, { campus: 'PF', curso: 'ADS', ingresso: '2024.2', periodo: 3, turno: 'Vespertino', aparelho: 'celular', instalado: true, foto: '' }, [{ ha: 0, nome: 'hoje', vezes: 3 }], '']]);
});
test('perfil e telas fora do formato não passam', () => {
  assert.deepEqual(lerPerfil(null, 'visitante'), { campus: '', curso: '', ingresso: '', periodo: null, turno: '', aparelho: '', instalado: false, foto: '' });
  assert.equal(lerPerfil({ turno: 'Madrugada', periodo: 99 }, OUTRA).turno, '');
  assert.deepEqual(lerTelas([{ ha: 0, nome: '/disciplinas/169113', vezes: 1 }, { ha: 30, nome: 'hoje', vezes: 1 }, { ha: 0, nome: 'hoje', vezes: -5 }, { ha: 1, nome: 'agenda', vezes: 1e9 }, null]), [{ ha: 1, nome: 'agenda', vezes: 200 }]);
  assert.deepEqual(lerTelas('x'), []);
});
test('sair da contagem e apagar tudo valem só para quem pediu', async () => {
  await POST(req('POST', OUTRA, undefined, '?op=sair'));
  await DELETE(req('DELETE', OUTRA));
  assert.deepEqual(feito, [['sair', OUTRA], ['apagar', OUTRA]]);
  assert.equal((await DELETE(req('DELETE', 'invalido'))).status, 401);
  assert.equal(feito.length, 2);
});
test('os passos de quem chega são abertos, mas só do próprio site e só com nomes conhecidos', async () => {
  const passo = (body, origin = 'https://local') => POST(new Request('https://local/api/uso?op=passo', { method: 'POST', headers: origin ? { origin } : {}, body: JSON.stringify(body) }));
  const bom = { origem: 'instagram', porta: 'retrospectiva', passo: 'chegou' };
  assert.equal((await passo(bom)).status, 200);
  assert.deepEqual(feito, [['passo', 'instagram', 'retrospectiva', 'chegou']]);
  assert.equal((await passo(bom, 'https://outro.site')).status, 403);
  assert.equal((await passo(bom, '')).status, 403);
  for (const ruim of [{ ...bom, origem: 'tiktok' }, { ...bom, passo: 'toString' }, { ...bom, porta: '/r/2026-foguete-Ana' }, null]) assert.equal((await passo(ruim)).status, 400);
  assert.equal(feito.length, 1);
});

test('a foto só passa se for do próprio SUAP', () => {
  assert.equal(lerFoto('/media/alunos/75x100/123.jpg'), '/media/alunos/75x100/123.jpg');
  assert.equal(lerFoto('https://cdn.suap.ifrn.edu.br/media/a.jpg?x=1'), 'https://cdn.suap.ifrn.edu.br/media/a.jpg?x=1');
  assert.equal(lerFoto('https://evil.com/a.jpg'), '');
  assert.equal(lerFoto('http://suap.ifrn.edu.br/media/a.jpg'), '');
  assert.equal(lerFoto('/media/../api/x'), '');
  assert.equal(lerFoto('javascript:alert(1)'), '');
  assert.equal(lerFoto(42), '');
});
test('sugestão: só com login, tipo conhecido e texto de verdade', async () => {
  assert.equal((await POST(req('POST', '', { tipo: 'bug', texto: 'quebrou' }, '?op=sugestao'))).status, 401);
  assert.equal((await POST(req('POST', OUTRA, { tipo: 'xingamento', texto: 'quebrou' }, '?op=sugestao'))).status, 400);
  assert.equal((await POST(req('POST', OUTRA, { tipo: 'bug', texto: '  a ' }, '?op=sugestao'))).status, 400);
  assert.equal(feito.length, 0);
  const r = await POST(req('POST', OUTRA, { tipo: 'ideia', texto: 'Linha 1\r\n\n\n\nLinha 2', tela: '/disciplinas/1', aparelho: 'tablet' }, '?op=sugestao'));
  assert.equal(r.status, 200);
  assert.deepEqual(feito, [['sugestao', OUTRA, { tipo: 'ideia', texto: 'Linha 1\n\nLinha 2', tela: '', aparelho: '' }]]);
  assert.equal((await POST(req('POST', OUTRA, { tipo: 'outro', texto: 'cheio', tela: 'agenda' }, '?op=sugestao'))).status, 429);
});
