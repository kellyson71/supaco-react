// Linha do tempo do curso, conquistas e roteiro da retrospectiva, com boletins inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { escada } from '../src/lib/curso.ts';
import { conquistas } from '../src/lib/conquistas.ts';
import { roteiro, texto } from '../src/lib/retro.ts';
import { TELAS, telaDe } from '../src/lib/telas.ts';

const P = (ano, periodo) => ({ ano, periodo, label: `${ano}.${periodo}` });
const c = (periodo, sigla, situacao, media, over = {}) => ({ periodo, code: `${periodo}-${sigla}`, sigla, name: `Matéria ${sigla}`, situacao, media, ch: 80, dadas: 80, faltas: 4, final: null, ...over });
const req = (cumprida, esperada = 800) => ({ percentual_cumprida: (cumprida / esperada) * 100, totais: { ch_esperada: esperada, ch_cumprida: cumprida, ch_pendente: esperada - cumprida } });
const aluno = { ingresso: '2025/2', qtd_periodos: 6 };
const boletins = [
  c('2025.2', 'A', 'Aprovado', 60), c('2025.2', 'B', 'Reprovado', 40), c('2025.2', 'X', 'Trancado', null),
  c('2026.1', 'B', 'Aprovado', 72, { final: 80 }), c('2026.1', 'C', 'Aprovado', 95, { faltas: 0 }),
  c('2026.2', 'D', 'Cursando', null, { dadas: 40 }),
];
const periodos = [P(2026, 2), P(2026, 1), P(2025, 2)];

test('escada: sobe só com aprovação, em ordem, e a base conta as horas de fora do boletim', () => {
  const e = escada(boletins, periodos, req(300), aluno);
  assert.equal(e.outras, 60);
  assert.deepEqual(e.degraus.filter((d) => d.estado !== 'futuro').map((d) => [d.label, d.base, d.topo, d.aprovadas, d.reprovadas]), [
    ['2025.2', 60, 140, 1, 1], ['2026.1', 140, 300, 2, 0], ['2026.2', 300, 300, 0, 0],
  ]);
  assert.equal(e.degraus[0].materias.length, 2, 'matéria trancada não entra');
  assert.equal(e.degraus[0].media, 50);
  assert.equal(e.melhor, '2026.1');
  const futuros = e.degraus.filter((d) => d.estado === 'futuro');
  assert.ok(futuros.length > 0);
  assert.equal(futuros[0].label, '2027.1');
  assert.equal(futuros.at(-1).topo, 800);
  assert.equal(futuros.at(-1).label, e.formatura);
});
test('escada: calouro no primeiro semestre não inventa previsão', () => {
  const e = escada([c('2026.2', 'A', 'Cursando', null)], [P(2026, 2)], req(0), aluno);
  assert.equal(e.degraus.length, 1);
  assert.equal(e.formatura, null);
});

const ganhas = (over) => {
  const e = escada(boletins, periodos, req(300), aluno);
  return new Map(conquistas({ cursadas: [...boletins].reverse(), degraus: e.degraus.filter((d) => d.estado !== 'futuro'), sequencia: 12, curso: 0.375, ...over }).map((x) => [x.id, x]));
};
test('conquistas: cada regra ganha pelo motivo certo', () => {
  const g = ganhas();
  assert.deepEqual([...g.values()].filter((x) => x.feita).map((x) => x.id).sort(), ['cravou', 'dez-dias', 'final', 'inteira', 'limpo', 'noventa', 'primeira', 'revanche', 'subida']);
  assert.equal(g.get('primeira').onde, 'Matéria A, 2025.2', 'a primeira é a mais antiga, em qualquer ordem que o boletim venha');
  assert.equal(g.get('revanche').onde, 'Matéria B, 2026.1');
  assert.deepEqual(g.get('metade').passo, { n: 37, de: 50 });
  assert.equal(g.has('album'), false, 'álbum só para quem ligou os memes');
  assert.equal(ganhas({ album: { n: 27, de: 27 } }).get('album').feita, true);
});
test('conquistas: conta nova não ganha nada', () => {
  assert.equal(conquistas({ cursadas: [], degraus: [], sequencia: 0, curso: 0 }).some((x) => x.feita), false);
});

// ---------- Retrospectiva ----------
const mat = (code, notas, over = {}) => ({
  code, name: `Matéria ${code}`, sigla: `TEC.${code}`, status: 'Aprovado', stages: 2, grades: notas, finalExam: null, average: null, finalAverage: null,
  absences: 0, workload: 80, workloadDone: 80, attendance: 100, limit: 20, rooms: [], slots: [], ...over,
});
/** `n` semanas de aula na segunda e na sexta, faltando às sextas indicadas. */
const aulas = (code, n, faltasSexta) => Array.from({ length: n }, (_, i) => [0, 4].map((d) => {
  const x = new Date(2026, 7, 3 + i * 7 + d);
  return { id: i * 10 + d, conteudo: 'Django e banco', data: `2026-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`, qtd_aulas: 2, faltas: d === 4 && i < faltasSexta ? 2 : 0, disciplina: `TEC.${code} - Matéria` };
})).flat();
const base = { ano: 2026, feriados: [], professores: {}, ferias: true };
const tipos = (r) => r.map((x) => x.tipo);

test('retrospectiva: quem some na sexta vira fantasma de sexta', () => {
  const s = [mat('1', [70, 75], { absences: 12 }), mat('2', [72, 74], { absences: 3 })];
  const r = roteiro({ ...base, semestres: [{ label: '2026.2', subjects: s, aulas: aulas('1', 15, 6) }] });
  const semana = r.find((x) => x.tipo === 'semana');
  assert.deepEqual([semana.dia, semana.faltas, semana.total], [5, 12, 12]);
  assert.deepEqual(r.find((x) => x.tipo === 'perfil'), { tipo: 'perfil', perfil: 'fantasma', dia: 5 });
  assert.equal(texto(r.at(-2), { nome: 'Ana', zueira: false, semente: 'a' }).titulo, 'Fantasma de sexta');
});
test('retrospectiva: pessoas diferentes, histórias diferentes', () => {
  const a = roteiro({ ...base, semestres: [{ label: '2026.2', subjects: [mat('1', [95, 97]), mat('2', [90, 91]), mat('3', [88, 90])], aulas: aulas('1', 15, 0) }] });
  const b = roteiro({ ...base, feriados: [{ date: '2026-08-10', name: 'Dia Inventado' }], semestres: [{ label: '2026.2', subjects: [mat('1', [30, 92]), mat('2', [60, 61], { absences: 9 }), mat('3', [88, 90], { absences: 3 })], aulas: aulas('1', 15, 3) }] });
  assert.equal(a.find((x) => x.tipo === 'perfil').perfil, 'relogio');
  assert.ok(tipos(a).includes('sequencia') && !tipos(a).includes('semana'));
  assert.ok(tipos(b).includes('virada') && tipos(b).includes('raspando') && tipos(b).includes('emenda'));
  assert.equal(b.find((x) => x.tipo === 'emenda').faltas, 2);
  assert.notDeepEqual(tipos(a), tipos(b));
});
test('retrospectiva: abre, fecha, cabe no tempo e não tem texto quebrado', () => {
  const s = [mat('1', [40, 90], { absences: 12 }), mat('2', [60, 60]), mat('3', [95, 99], { absences: 0 })];
  const r = roteiro({ ...base, professores: { 1: ['Beatriz Souza'], 2: ['Beatriz Souza'] }, semestres: [{ label: '2026.1', subjects: s, aulas: aulas('1', 10, 4) }, { label: '2026.2', subjects: [mat('4', [50, 55], { status: 'Reprovado' })], aulas: [] }] });
  assert.equal(r[0].tipo, 'abertura');
  assert.equal(r.at(-1).tipo, 'fim');
  assert.ok(r.length <= 10);
  for (const cena of r) for (const zueira of [true, false]) {
    const t = texto(cena, { nome: 'Ana', zueira, semente: 'x' });
    for (const k of ['antes', 'titulo', 'depois']) assert.doesNotMatch(t[k], /undefined|NaN|null|^\s*$/, `${cena.tipo}.${k}`);
  }
});
test('retrospectiva: sem aula lançada não há história', () => {
  assert.equal(roteiro({ ...base, semestres: [{ label: '2026.2', subjects: [mat('1', [null, null])], aulas: [] }] }), null);
});

test('telas: detalhe não leva o código, e o painel não conta a si mesmo', () => {
  assert.equal(telaDe('/disciplinas/169113'), 'materia');
  assert.equal(telaDe('/servidores/1111111'), 'servidor');
  assert.equal(telaDe('/admin'), null);
  assert.ok(Object.keys(TELAS).every((k) => !/\d/.test(k)));
});
