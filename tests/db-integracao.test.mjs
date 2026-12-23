// Consultas de api/_lib/db.ts contra o Postgres de verdade. Só roda com DATABASE_URL
// (node --env-file=.env.local ...). Usa uma matrícula de teste e apaga tudo no fim.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

const skip = !process.env.DATABASE_URL && 'sem DATABASE_URL';
const M = `teste-${Date.now()}`;
const CAMPUS = `T${Date.now()}`; // as contagens de teste ficam num campus que não existe
const db = skip ? null : await import('../api/_lib/db.ts');
const aviso = (chave, tipo = 'nota') => ({ tipo, titulo: `T ${chave}`, corpo: 'c', link: '/x', chave, push: true });

after(async () => {
  if (!db) return;
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(process.env.DATABASE_URL);
  await sql`delete from notificacoes where matricula = ${M}`;
  await sql`delete from push_inscricoes where matricula = ${M}`;
  await sql`delete from preferencias where matricula = ${M}`;
  await sql`delete from contas where matricula = ${M}`;
  await sql`delete from visitas where matricula = ${M}`;
  await sql`delete from pessoas where matricula = ${M}`;
  await sql`delete from uso where campus = ${CAMPUS}`;
  await sql`delete from funil where origem = ${CAMPUS}`;
});

test('inserir ignora chave repetida e a lista pagina por id', { skip }, async () => {
  assert.equal((await db.inserir(M, [aviso('nota:A:1'), aviso('nota:B:1'), aviso('nota:C:1')])).length, 3);
  const de_novo = await db.inserir(M, [aviso('nota:A:1'), aviso('falta:A:2', 'falta')]);
  assert.deepEqual(de_novo.map((a) => a.chave), ['falta:A:2']);
  const p1 = await db.listar(M, 2);
  assert.equal(p1.naoLidas, 4);
  assert.deepEqual(p1.itens.map((n) => n.titulo), ['T falta:A:2', 'T nota:C:1']);
  assert.equal(typeof p1.itens[0].id, 'number');
  assert.equal(p1.itens[0].lida, false);
  const p2 = await db.listar(M, 2, p1.itens[1].id);
  assert.deepEqual(p2.itens.map((n) => n.titulo), ['T nota:B:1', 'T nota:A:1']);
  await db.marcarLidas(M, [p1.itens[0].id]);
  assert.equal((await db.listar(M, 10)).naoLidas, 3);
  await db.marcarLidas(M);
  assert.equal((await db.listar(M, 10)).naoLidas, 0);
});

test('inscrições de push e conta do servidor', { skip }, async () => {
  await db.inscrever(M, { endpoint: `https://push/${M}`, p256dh: 'p', auth: 'a' });
  await db.inscrever(M, { endpoint: `https://push/${M}`, p256dh: 'p2', auth: 'a2' });
  assert.deepEqual(await db.inscricoes(M), [{ endpoint: `https://push/${M}`, p256dh: 'p2', auth: 'a2' }]);
  await db.removerInscricao(`https://push/${M}`);
  assert.deepEqual(await db.inscricoes(M), []);

  await db.salvarConta(M, 'lacre', { at: 1, subjects: {}, msgs: [] });
  assert.deepEqual(await db.temConta(M), { ativa: true, erro: null, conferida_em: null });
  const c = (await db.contasParaConferir(500)).find((x) => x.matricula === M);
  assert.deepEqual(c.retrato, { at: 1, subjects: {}, msgs: [] });
  await db.atualizarConta(M, { erro: 'sessao' });
  assert.equal((await db.temConta(M)).ativa, false);
  await db.salvarConta(M, 'lacre2', null);
  const t = await db.temConta(M);
  assert.equal(t.ativa, true);
  await db.atualizarConta(M, { retrato: { at: 2, subjects: {}, msgs: [9] } });
  assert.ok((await db.temConta(M)).conferida_em);
  await db.removerConta(M);
  assert.equal((await db.temConta(M)).ativa, false);
});

test('preferências: junta seções, sobe a versão e só devolve o que o aparelho não tem', { skip }, async () => {
  assert.equal((await db.listar(M, 1, undefined, 0)).prefs, null);
  assert.deepEqual(await db.salvarPreferencias(M, { humor: { tone: 'zueira' } }, 0), { v: 1, dados: null });
  assert.deepEqual(await db.salvarPreferencias(M, { avisos: { push: ['nota'] } }, 1), { v: 2, dados: null });
  assert.deepEqual(await db.salvarPreferencias(M, { humor: { tone: 'serio' } }, 0), { v: 3, dados: { humor: { tone: 'serio' }, avisos: { push: ['nota'] } } });
  assert.equal((await db.listar(M, 1, undefined, 2)).prefs.v, 3);
  assert.equal((await db.listar(M, 1, undefined, 3)).prefs, null);
  assert.equal((await db.listar(M, 1)).prefs, null);
  assert.deepEqual(await db.tiposPush(M), ['nota']);
  assert.equal(await db.tiposPush('ninguem'), null);
});

test('uso: soma as telas, respeita quem desligou e apaga tudo da matrícula', { skip }, async () => {
  const perfil = { campus: CAMPUS, curso: 'ADS', ingresso: '2025.1', periodo: 2, turno: 'Vespertino', aparelho: 'celular', instalado: true };
  const meu = async () => { const p = await db.painel(); return { pessoa: p.pessoas.find((x) => x.matricula === M), uso: p.uso.filter((u) => u.campus === CAMPUS).sort((a, b) => a.nome.localeCompare(b.nome)) }; };
  await db.registrarUso(M, perfil, [{ ha: 0, nome: 'hoje', vezes: 2 }, { ha: 1, nome: 'hoje', vezes: 1 }, { ha: 0, nome: 'agenda', vezes: 1 }]);
  await db.registrarUso(M, { ...perfil, turno: '', aparelho: 'computador' }, [{ ha: 0, nome: 'hoje', vezes: 4 }]);
  await db.registrarUso(M, perfil, []);
  let r = await meu();
  assert.deepEqual(r.uso.map((u) => [u.nome, u.vezes]), [['agenda', 1], ['hoje', 7]]);
  assert.deepEqual([r.pessoa.campus, r.pessoa.curso, r.pessoa.ingresso, r.pessoa.periodo, r.pessoa.turno, r.pessoa.instalado, r.pessoa.dias], [CAMPUS, 'ADS', '2025.1', 2, 'Vespertino', true, [0]]);

  await db.sairDoUso(M);
  await db.salvarPreferencias(M, { uso: { contar: false } }, 0);
  await db.registrarUso(M, perfil, [{ ha: 0, nome: 'hoje', vezes: 50 }]);
  r = await meu();
  assert.equal(r.pessoa, undefined);
  assert.equal(r.uso.find((u) => u.nome === 'hoje').vezes, 7);

  await db.inserir(M, [aviso('nota:Z:1')]);
  await db.apagarTudo(M);
  assert.equal((await db.listar(M, 5, undefined, 0)).itens.length, 0);
  assert.equal((await db.listar(M, 5, undefined, 0)).prefs, null);
  await db.limparUso();
});

test('os passos de quem chega somam no dia, e a origem fica com quem entrou pela primeira vez', { skip }, async () => {
  for (const passo of ['chegou', 'chegou', 'entrou']) await db.registrarPasso(CAMPUS, 'retrospectiva', passo);
  const f = (await db.painel()).funil.filter((l) => l.origem === CAMPUS).sort((a, b) => a.passo.localeCompare(b.passo));
  assert.deepEqual(f, [{ ha: 0, origem: CAMPUS, porta: 'retrospectiva', passo: 'chegou', vezes: 2 }, { ha: 0, origem: CAMPUS, porta: 'retrospectiva', passo: 'entrou', vezes: 1 }]);
  const perfil = { campus: CAMPUS, curso: '', ingresso: '', periodo: null, turno: '', aparelho: '', instalado: false };
  const origem = async () => (await db.painel()).pessoas.find((x) => x.matricula === M)?.origem;
  await db.registrarUso(M, perfil, [], 'instagram');
  assert.equal(await origem(), 'instagram');
  await db.registrarUso(M, perfil, [], 'whatsapp');
  assert.equal(await origem(), 'instagram', 'a segunda visita não troca a origem');
});
