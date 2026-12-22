// Os troféus e o mapa do ano, com um ano inventado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { anoInteiro, TROFEUS, trofeus, trofeuSrc } from '../src/lib/trofeus.ts';
import { roteiro, texto } from '../src/lib/retro.ts';

let n = 0;
const aula = (data, disciplina, over = {}) => ({ id: ++n, etapa: 1, conteudo: `Assunto ${n} do dia`, data, qtd_aulas: 2, faltas: 0, disciplina, ...over });
const mat = (code, over = {}) => ({ code, sigla: code, name: `Matéria ${code}`, status: 'Cursando', stages: 2, grades: [70, 70], finalExam: null, average: 70, finalAverage: null, absences: 4, workload: 80, workloadDone: 80, attendance: 95, limit: 20, rooms: [], slots: [], ...over });
const ano = (subjects, aulas, over = {}) => ({ ano: 2026, hoje: '2026-12-22', ferias: true, feriados: [{ date: '2026-09-07', name: 'Independência do Brasil' }, { date: '2026-04-21', name: 'Tiradentes' }], professores: {}, semestres: [{ label: '2026.1', subjects, aulas, encerrado: true }], ...over });
const acha = (d, id) => trofeus(d).find((t) => t.id === id);

test('todo troféu tem imagem e nome', () => {
  for (const [id, t] of Object.entries(TROFEUS)) { assert.ok(existsSync(`public${trofeuSrc(id)}`), id); assert.ok(t.nome && t.como, id); }
});

test('notas: reviravolta, média cravada, raspando e prova final', () => {
  const ap = { status: 'Aprovado' };
  const d = ano([mat('A', { ...ap, grades: [30, 95], average: 69 }), mat('B', { ...ap, grades: [60, 60], average: 60 }), mat('C', { ...ap, grades: [62, 63], average: 63 }), mat('D', { ...ap, grades: [50, 40], average: 44, finalExam: 80, finalAverage: 62 })], [aula('2026-03-02', 'A')]);
  assert.equal(acha(d, 'reviravolta').onde.slice(0, 9), 'Matéria A');
  assert.equal(acha(d, 'cravou').onde, 'Matéria B, 2026.1');
  assert.equal(acha(d, 'raspou').valor, '+3');
  assert.equal(acha(d, 'final').valor, '80');
  assert.equal(acha(d, 'aprovado').valor, '4');
  assert.equal(acha(d, 'fogo').valor, '3');
  assert.equal(acha(ano([mat('A')], [aula('2026-03-02', 'A')]), 'fogo'), undefined);
});

test('feriados: conta de cinco dias antes a dois depois, e cada falta vale para um só', () => {
  const f = (data, faltas = 2) => aula(data, 'A', { faltas });
  const d = ano([mat('A')], [f('2026-06-19'), f('2026-06-22'), f('2026-06-26'), f('2026-06-29'), f('2026-09-04', 1), f('2026-12-23')]);
  assert.equal(acha(d, 'sao-joao').valor, '6', 'dia 29 fica de fora');
  assert.equal(acha(d, 'sao-joao').medida, 'faltas perto do São João');
  assert.equal(acha(d, 'natal').valor, '2');
  assert.equal(acha(d, 'independencia'), undefined, 'uma falta só não rende');
});

test('limite de faltas: perto conta, estourado não', () => {
  const com = (absences) => acha(ano([mat('A', { absences })], [aula('2026-03-02', 'A')]), 'limite');
  assert.equal(com(19).valor, '19/20'); assert.equal(com(20).valor, '20/20');
  assert.equal(com(21), undefined); assert.equal(com(10), undefined);
});

test('aulas: só fala do que o diário mostra, e o professor só aparece se for um', () => {
  const s = [mat('A', { workloadDone: 60 }), mat('B', { workloadDone: 88 })];
  const prof = { A: [{ nome: 'Ana Souza', foto: '' }], B: [{ nome: 'Bia', foto: '' }, { nome: 'Caio', foto: '' }] };
  const d = ano(s, [aula('2026-03-02', 'A')], { professores: prof });
  assert.equal(acha(d, 'fantasma').valor, '60/80');
  assert.equal(acha(d, 'fantasma').professor.nome, 'Ana Souza');
  assert.equal(acha(d, 'extra').valor, '+8');
  assert.equal(acha(d, 'extra').professor, undefined);
  d.semestres[0].encerrado = false;
  assert.equal(acha(d, 'fantasma'), undefined, 'semestre aberto ainda pode ter aula');
});

test('nota que não saiu: precisa ter passado da data, sem nota nela nem na etapa', () => {
  const p = (over) => ({ etapa: 2, sigla: 'P', tipo: 'Prova', data: '02/12/2026', nota: null, soma: false, max: null, ...over });
  const com = (over, grades = [70, null]) => { const d = ano([mat('A', { grades, average: null })], [aula('2026-03-02', 'A')]); d.semestres[0].parciais = { A: [p(over)] }; return acha(d, 'espera'); };
  assert.equal(com({}).valor, '20');
  assert.equal(com({ nota: 80 }), undefined);
  assert.equal(com({ data: '20/12/2026' }), undefined);
  assert.equal(com({}, [70, 70]), undefined);
});

test('Django Livre: três dias de aula com a palavra inteira', () => {
  const l = ['2026-03-02', '2026-03-09', '2026-03-16'];
  assert.equal(acha(ano([mat('A')], l.map((x) => aula(x, 'A', { conteudo: 'Models no Django' }))), 'django').valor, '3');
  assert.equal(acha(ano([mat('A')], l.map((x) => aula(x, 'A', { conteudo: 'Djangologia' }))), 'django'), undefined);
});

test('mapa do ano: um dia de cada, e a história leva o mapa e os prêmios', () => {
  const d = ano([mat('A', { grades: [30, 95], status: 'Aprovado' }), mat('B', { absences: 19 }), mat('C', { workloadDone: 60 })], [aula('2026-03-02', 'A'), aula('2026-03-03', 'A', { faltas: 2 })]);
  const dias = anoInteiro(d);
  assert.equal(dias.length, 365);
  const de = (x) => dias.find((y) => y.data === x).estado;
  assert.deepEqual(['2026-03-02', '2026-03-03', '2026-04-21', '2026-01-10', '2026-12-30'].map(de), ['aula', 'falta', 'feriado', 'livre', 'depois']);
  assert.equal(anoInteiro({ ...d, ano: 2028 }).length, 366);
  const cenas = roteiro(d), tipos = cenas.map((c) => c.tipo);
  assert.ok(tipos.indexOf('mapa') > 0 && tipos.indexOf('premios') === tipos.indexOf('perfil') - 1, tipos.join());
  for (const c of cenas) for (const zueira of [true, false]) { const t = texto(c, { nome: 'Marina', zueira, semente: 'x' }); assert.ok(t.antes && t.titulo && t.depois && !/undefined|NaN/.test(Object.values(t).join(' ')), c.tipo); }
});
