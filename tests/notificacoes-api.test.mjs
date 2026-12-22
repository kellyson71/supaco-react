// API das notificações (api/notificacoes.ts) e conferência pelo servidor (api/cron.ts), com banco, SUAP e push falsos.
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.MCP_SECRET = 'x'.repeat(40);
process.env.CRON_SECRET = 'segredo-do-cron';
process.env.VAPID_PUBLIC_KEY = 'pub';
process.env.VAPID_PRIVATE_KEY = 'priv';

// ---------- Banco em memória, com as mesmas funções de api/_lib/db.ts ----------
const db = { notificacoes: [], inscricoes: [], contas: new Map(), prefs: new Map(), seq: 0 };
const fakeDb = {
  salvarPreferencias: async (m, mudancas, base) => {
    const p = db.prefs.get(m) ?? { v: 0, dados: {} };
    const novo = { v: p.v + 1, dados: { ...p.dados, ...mudancas } };
    db.prefs.set(m, novo);
    return { v: novo.v, dados: novo.v === base + 1 ? null : novo.dados };
  },
  tiposPush: async (m) => db.prefs.get(m)?.dados.avisos?.push ?? null,
  listar: async (m, limite, antes, versao) => {
    const mine = db.notificacoes.filter((n) => n.matricula === m).sort((a, b) => b.id - a.id);
    return {
      itens: mine.filter((n) => !antes || n.id < antes).slice(0, limite).map(({ matricula, chave, ...n }) => n),
      naoLidas: mine.filter((n) => !n.lida).length,
      prefs: db.prefs.get(m)?.v > versao ? db.prefs.get(m) : null,
    };
  },
  inserir: async (m, avisos) => avisos.filter((a) => {
    if (db.notificacoes.some((n) => n.matricula === m && n.chave === a.chave)) return false;
    db.notificacoes.push({ id: ++db.seq, matricula: m, tipo: a.tipo, titulo: a.titulo, corpo: a.corpo, link: a.link, chave: a.chave, criada_em: new Date().toISOString(), lida: false });
    return true;
  }),
  marcarLidas: async (m, ids) => { for (const n of db.notificacoes) if (n.matricula === m && (!ids || ids.includes(n.id))) n.lida = true; },
  inscrever: async (m, i) => { db.inscricoes = db.inscricoes.filter((x) => x.endpoint !== i.endpoint).concat({ ...i, matricula: m }); },
  desinscrever: async (m, endpoint) => { db.inscricoes = db.inscricoes.filter((x) => !(x.matricula === m && x.endpoint === endpoint)); },
  inscricoes: async (m) => db.inscricoes.filter((x) => x.matricula === m),
  removerInscricao: async (endpoint) => { db.inscricoes = db.inscricoes.filter((x) => x.endpoint !== endpoint); },
  salvarConta: async (m, sessao, retrato) => { db.contas.set(m, { matricula: m, sessao, retrato: retrato ?? db.contas.get(m)?.retrato ?? null, conferida_em: null, erro: null }); },
  removerConta: async (m) => { db.contas.delete(m); },
  temConta: async (m) => { const c = db.contas.get(m); return { ativa: !!c && !c.erro, erro: c?.erro ?? null, conferida_em: c?.conferida_em ?? null }; },
  limparUso: async () => {},
  contasParaConferir: async () => [...db.contas.values()].filter((c) => !c.erro).map((c) => ({ ...c })),
  atualizarConta: async (m, campos) => {
    const c = db.contas.get(m);
    Object.assign(c, { sessao: campos.sessao ?? c.sessao, retrato: campos.retrato ?? c.retrato, erro: campos.erro ?? null, conferida_em: new Date().toISOString() });
  },
};
mock.module(new URL('../api/_lib/db.ts', import.meta.url).href, { exports: fakeDb });

// ---------- Push falso: registra o que seria enviado ----------
const enviados = [];
mock.module('web-push', { exports: {
  setVapidDetails: () => {},
  sendNotification: async (sub, body) => {
    if (sub.endpoint.includes('morta')) throw Object.assign(new Error('gone'), { statusCode: 410 });
    enviados.push({ endpoint: sub.endpoint, ...JSON.parse(body) });
  },
} });

// ---------- SUAP falso ----------
const suap = { boletim: [], refreshVencido: false, senhas: { aluno: 'certa' } };
const nota = (v) => (v === null ? null : { nota: v, faltas: 0 });
mock.method(globalThis, 'fetch', async (url, opts = {}) => {
  const u = String(url);
  const auth = opts.headers?.Authorization ?? opts.headers?.authorization ?? '';
  if (u.endsWith('/api/rh/eu/')) {
    if (auth === 'Bearer invalido') return new Response('', { status: 401 });
    return Response.json({ identificacao: auth.includes('outro') ? 'outro' : 'aluno' });
  }
  if (u.endsWith('/api/token/pair')) {
    const { username, password } = JSON.parse(opts.body);
    return suap.senhas[username] === password ? Response.json({ access: 'acc-aluno', refresh: 'ref-1' }) : new Response('', { status: 401 });
  }
  if (u.endsWith('/api/token/refresh')) {
    return suap.refreshVencido ? new Response('', { status: 401 }) : Response.json({ access: 'acc-aluno', refresh: 'ref-2' });
  }
  if (u.includes('/meus-periodos-letivos/')) return Response.json({ results: [{ ano_letivo: 2026, periodo_letivo: 2 }], next: null });
  if (u.includes('/meu-boletim/')) return Response.json({ results: suap.boletim, next: null });
  if (u.includes('/minhas-turmas-virtuais/')) return Response.json({ results: [], next: null });
  if (u.includes('/mensagens/entrada/')) return Response.json({ results: [] });
  return new Response('', { status: 404 });
});
const boletim = (n1, faltas = 0, situacao = 'Cursando') => [{
  codigo_diario: 'D1', disciplina: 'TEC.1 - Física', carga_horaria: 60, carga_horaria_cumprida: 30, numero_faltas: faltas,
  percentual_carga_horaria_frequentada: 100, situacao, quantidade_avaliacoes: 2,
  nota_etapa_1: nota(n1), nota_etapa_2: null, nota_etapa_3: null, nota_etapa_4: null, nota_avaliacao_final: null,
  media_disciplina: null, media_final_disciplina: null,
}];

const { GET, POST, validar } = await import('../api/notificacoes.ts');
const cron = await import('../api/cron.ts');

const req = (op, body, auth = 'aluno', extra = '') => new Request(`https://local/api/notificacoes?${op ? `op=${op}` : ''}${extra}`, {
  method: body === undefined ? 'GET' : 'POST',
  headers: { authorization: `Bearer ${auth}`, 'content-type': 'application/json' },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
const aviso = (chave, tipo = 'nota', over = {}) => ({ tipo, titulo: `Aviso ${chave}`, corpo: '', link: '/disciplinas/D1', chave, push: false, ...over });

beforeEach(() => {
  db.notificacoes = []; db.inscricoes = []; db.contas.clear(); db.prefs.clear(); db.seq = 0; enviados.length = 0;
  suap.boletim = []; suap.refreshVencido = false;
});

test('sem token ou com token recusado pelo SUAP, nada feito', async () => {
  assert.equal((await GET(new Request('https://local/api/notificacoes'))).status, 401);
  assert.equal((await GET(req('', undefined, 'invalido'))).status, 401);
});

test('validação: tipo desconhecido, link para fora e chave sem forma são recusados; o push é decidido no servidor', () => {
  assert.equal(validar([aviso('nota:D1:1', 'qualquer')]), null);
  assert.equal(validar([aviso('nota:D1:1', 'nota', { link: 'https://golpe.example' })]), null);
  assert.equal(validar([aviso('nota:D1:1', 'nota', { link: '//golpe.example' })]), null);
  assert.equal(validar([aviso('sem chave')]), null);
  assert.equal(validar(Array.from({ length: 41 }, (_, i) => aviso(`nota:D${i}:1`))), null);
  const [a, b] = validar([aviso('nota:D1:1', 'nota'), aviso('falta:D1:3', 'falta', { push: true })]);
  assert.equal(a.push, true);
  assert.equal(b.push, false);
});

test('grava cada novidade uma vez, manda push só do que importa e não para o aparelho que enviou', async () => {
  await POST(req('inscrever', { endpoint: 'https://push/este', keys: { p256dh: 'k', auth: 'a' } }));
  await POST(req('inscrever', { endpoint: 'https://push/outro', keys: { p256dh: 'k', auth: 'a' } }));
  const r1 = await (await POST(req('', { avisos: [aviso('nota:D1:1'), aviso('falta:D1:3', 'falta')], exceto: 'https://push/este' }))).json();
  assert.deepEqual(r1, { novas: 2, enviados: 1 });
  assert.deepEqual(enviados.map((e) => [e.endpoint, e.title]), [['https://push/outro', 'Aviso nota:D1:1']]);
  // A mesma novidade de novo (o servidor já tinha visto): nada novo, nenhum push
  const r2 = await (await POST(req('', { avisos: [aviso('nota:D1:1')] }))).json();
  assert.deepEqual(r2, { novas: 0, enviados: 0 });
  assert.equal(db.notificacoes.length, 2);
});

test('inscrição morta (410) é apagada ao enviar', async () => {
  await POST(req('inscrever', { endpoint: 'https://push/morta', keys: { p256dh: 'k', auth: 'a' } }));
  await POST(req('', { avisos: [aviso('nota:D1:2')] }));
  assert.equal(db.inscricoes.length, 0);
});

test('várias novidades importantes viram um push só', async () => {
  await POST(req('inscrever', { endpoint: 'https://push/x', keys: { p256dh: 'k', auth: 'a' } }));
  await POST(req('', { avisos: [aviso('nota:D1:1'), aviso('nota:D2:1'), aviso('limite:D3:zerou', 'limite')] }));
  assert.equal(enviados.length, 1);
  assert.equal(enviados[0].title, '3 novidades no SUAP');
  assert.equal(enviados[0].url, '/notificacoes');
});

test('lista paginada da mais nova para a mais antiga, só da própria matrícula, e marcar como lidas', async () => {
  await POST(req('', { avisos: Array.from({ length: 25 }, (_, i) => aviso(`nota:D${i}:1`)) }));
  await POST(req('', { avisos: [aviso('nota:X:1')] }, 'outro'));
  const p1 = await (await GET(req('', undefined, 'aluno', '&limite=10'))).json();
  assert.equal(p1.itens.length, 10);
  assert.equal(p1.naoLidas, 25);
  assert.equal(p1.itens[0].titulo, 'Aviso nota:D24:1');
  const p2 = await (await GET(req('', undefined, 'aluno', `&limite=10&antes=${p1.proximo}`))).json();
  const p3 = await (await GET(req('', undefined, 'aluno', `&limite=10&antes=${p2.proximo}`))).json();
  assert.equal(p3.itens.length, 5);
  assert.equal(p3.proximo, null);
  assert.equal(new Set([...p1.itens, ...p2.itens, ...p3.itens].map((n) => n.id)).size, 25);

  await POST(req('lidas', { ids: [p1.itens[0].id] }));
  assert.equal((await (await GET(req(''))).json()).naoLidas, 24);
  await POST(req('lidas', {}));
  assert.equal((await (await GET(req(''))).json()).naoLidas, 0);
  assert.equal((await (await GET(req('', undefined, 'outro'))).json()).naoLidas, 1);
});

test('ligar a conferência: senha errada recusa; certa guarda só a sessão lacrada, nunca a senha às claras', async () => {
  assert.equal((await POST(req('conta', { password: 'errada' }))).status, 400);
  const r = await (await POST(req('conta', { password: 'certa', manter: false }))).json();
  assert.equal(r.conta.ativa, true);
  const salva = db.contas.get('aluno').sessao;
  assert.ok(!salva.includes('certa') && !salva.includes('ref-1'));
  const cfg = await (await GET(req('config'))).json();
  assert.deepEqual(cfg, { vapid: 'pub', conta: { ativa: true, erro: null, conferida_em: null } });
  await POST(req('sair', {}));
  assert.equal(db.contas.has('aluno'), false);
});

test('cron: precisa da CRON_SECRET', async () => {
  assert.equal((await cron.GET(new Request('https://local/api/cron'))).status, 401);
  assert.equal((await cron.GET(new Request('https://local/api/cron', { headers: { authorization: 'Bearer errado' } }))).status, 401);
});

test('cron: primeira rodada só guarda o retrato; depois avisa nota nova e não repete', async () => {
  await POST(req('inscrever', { endpoint: 'https://push/cel', keys: { p256dh: 'k', auth: 'a' } }));
  await POST(req('conta', { password: 'certa', manter: false }));
  const run = async () => (await cron.GET(new Request('https://local/api/cron', { headers: { authorization: 'Bearer segredo-do-cron' } }))).json();

  suap.boletim = boletim(null);
  assert.deepEqual(await run(), { conferidas: 1, restantes: 0, novas: 0, enviados: 0, erros: 0 });

  suap.boletim = boletim(88, 15);
  const r = await run();
  assert.equal(r.novas, 3); // nota, falta e limite
  assert.equal(enviados.length, 1);
  assert.equal(enviados[0].title, '2 novidades no SUAP'); // a falta comum fica só na lista
  assert.deepEqual(db.notificacoes.map((n) => n.chave).sort(), ['falta:D1:15', 'limite:D1:zerou', 'nota:D1:1']);

  assert.equal((await run()).novas, 0);
  assert.equal(enviados.length, 1);
});

test('cron: sessão vencida sem senha guardada para e marca erro; com a senha, entra de novo sozinho', async () => {
  suap.boletim = boletim(null);
  await POST(req('conta', { password: 'certa', manter: false }));
  suap.refreshVencido = true;
  const auth = { headers: { authorization: 'Bearer segredo-do-cron' } };
  assert.equal((await (await cron.GET(new Request('https://local/api/cron', auth))).json()).erros, 1);
  assert.equal(db.contas.get('aluno').erro, 'sessao');
  assert.equal((await (await GET(req('config'))).json()).conta.ativa, false);

  await POST(req('conta', { password: 'certa', manter: true }));
  assert.equal((await (await cron.GET(new Request('https://local/api/cron', auth))).json()).erros, 0);
  assert.equal(db.contas.get('aluno').erro, null);
});

// ---------- Preferências ----------

const HUMOR = { tone: 'zueira', memes: true, palavrao: false, asked: true };

test('preferências: grava só o que mudou e baixa de carona na lista, uma vez por versão', async () => {
  const vazia = await (await GET(req('', undefined, 'aluno', '&prefs=0'))).json();
  assert.equal(vazia.prefs, null);
  assert.ok(!('prefs' in await (await GET(req(''))).json()));

  assert.deepEqual(await (await POST(req('prefs', { base: 0, dados: { humor: HUMOR } }))).json(), { v: 1, dados: null });
  assert.deepEqual(await (await POST(req('prefs', { base: 1, dados: { avisos: { push: ['mensagem'] } } }))).json(), { v: 2, dados: null });
  // Um aparelho parado na versão 1 grava: recebe também o que o outro mudou
  const r = await (await POST(req('prefs', { base: 1, dados: { aparencia: { mode: 'light' } } }))).json();
  assert.deepEqual(r, { v: 3, dados: { humor: HUMOR, avisos: { push: ['mensagem'] }, aparencia: { mode: 'light' } } });

  assert.equal((await (await GET(req('', undefined, 'aluno', '&prefs=2'))).json()).prefs.v, 3);
  assert.equal((await (await GET(req('', undefined, 'aluno', '&prefs=3'))).json()).prefs, null);
});

test('preferências: seção desconhecida, forma errada e conteúdo grande demais são recusados', async () => {
  const ruim = [null, {}, [], { senha: {} }, { humor: { tone: 'x' } }, { figurinhas: { vistas: ['<img>'], amei: [], nao: [] } },
    { aparencia: { seed: 'url(x)' } }, { avisos: { push: ['qualquer'] } }, { horario: { a: { status: 'x' } } }, { aparencia: { prefs: { a: 'x'.repeat(7000) } } }];
  for (const dados of ruim) assert.equal((await POST(req('prefs', { base: 0, dados }))).status, 400, JSON.stringify(dados)?.slice(0, 60));
  assert.equal(db.prefs.size, 0);
});

test('push respeita os tipos escolhidos: liga mensagem e desliga nota', async () => {
  await POST(req('inscrever', { endpoint: 'https://push/a', keys: { p256dh: 'p', auth: 'a' } }));
  await POST(req('prefs', { base: 0, dados: { avisos: { push: ['mensagem'] } } }));
  assert.equal((await (await POST(req('', { avisos: [aviso('nota:D1:1')] }))).json()).enviados, 0);
  assert.equal((await (await POST(req('', { avisos: [aviso('mensagem:9', 'mensagem')] }))).json()).enviados, 1);
});
