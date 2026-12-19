// Regras de novidade (src/lib/novidades.ts): as mesmas no app e no servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { detectar, retratoDe } from '../src/lib/novidades.ts';

const materia = (over = {}) => ({
  code: 'D1', name: 'Física', sigla: 'TEC.1', status: 'Cursando', stages: 2, grades: [null, null], finalExam: null,
  average: null, finalAverage: null, absences: 0, workload: 60, workloadDone: 0, attendance: 100, limit: 15, rooms: [], slots: [],
  ...over,
});
const base = (over = {}, msgs = [{ id: 1 }]) => retratoDe([materia(over)], msgs, null, 0);
const chaves = (l) => l.map((a) => a.chave).sort();

test('nota nova vira aviso com push; nota parcial não conta', () => {
  const prev = base();
  const out = detectar(prev, [materia({ grades: [72.5, null] })], undefined);
  assert.deepEqual(chaves(out), ['nota:D1:1']);
  assert.equal(out[0].titulo, 'Saiu a N1 de Física');
  assert.equal(out[0].corpo, 'Nota 72,5');
  assert.equal(out[0].push, true);
  assert.deepEqual(detectar(prev, [materia({ grades: [80, null], partial: [true, false] })], undefined), []);
});

test('a mesma mudança tem a mesma chave, vista no app ou no servidor', () => {
  const prev = base();
  const now = [materia({ grades: [90, null] })];
  assert.deepEqual(chaves(detectar(prev, now, undefined)), chaves(detectar(structuredClone(prev), now, undefined)));
});

test('falta nova é guardada sem push; o limite avisa uma vez ao zerar e outra ao passar', () => {
  const um = detectar(base({ absences: 10 }), [materia({ absences: 12 })], undefined);
  assert.deepEqual(chaves(um), ['falta:D1:12']);
  assert.equal(um[0].push, false);
  assert.equal(um[0].titulo, '+2 faltas em Física');

  const zerou = detectar(base({ absences: 14 }), [materia({ absences: 15 })], undefined);
  assert.deepEqual(chaves(zerou), ['falta:D1:15', 'limite:D1:zerou']);
  assert.equal(zerou.find((a) => a.tipo === 'limite').titulo, 'Você não pode mais faltar em Física');

  const passou = detectar(base({ absences: 15 }), [materia({ absences: 16 })], undefined);
  assert.deepEqual(chaves(passou), ['falta:D1:16', 'limite:D1:passou']);

  // Já tinha passado: só a falta nova
  assert.deepEqual(chaves(detectar(base({ absences: 16 }), [materia({ absences: 17 })], undefined)), ['falta:D1:17']);
  // Pulou direto de folga para além do limite: um aviso só, o de que passou
  assert.deepEqual(chaves(detectar(base({ absences: 13 }), [materia({ absences: 17 })], undefined)), ['falta:D1:17', 'limite:D1:passou']);
});

test('retrato antigo, sem o limite guardado, ainda funciona', () => {
  const prev = base({ absences: 14 });
  delete prev.subjects.D1.limit;
  assert.ok(chaves(detectar(prev, [materia({ absences: 15 })], undefined)).includes('limite:D1:zerou'));
});

test('prova final e situação final', () => {
  const out = detectar(base(), [materia({ finalExam: 65, status: 'Aprovado' })], undefined);
  assert.deepEqual(chaves(out), ['final:D1', 'situacao:D1:aprovado']);
  assert.ok(out.every((a) => a.push));
  assert.deepEqual(detectar(base({ status: 'Aprovado' }), [materia({ status: 'Cursando' })], undefined), []);
});

test('mensagens novas não lidas, uma por mensagem, sem push', () => {
  const msgs = [
    { id: 1, remetente: { nome: 'MARIA SILVA SOUZA' }, assunto: 'Velha' },
    { id: 2, remetente: { nome: 'JOAO PEDRO LIMA' }, assunto: '  Prova adiada  ' },
    { id: 3, remetente: { nome: 'ANA' }, assunto: 'Lida', registro_leitura: true },
    { id: 4, remetente: { nome: 'COORDENACAO DO CURSO' }, assunto: 'Rematrícula' },
  ];
  const out = detectar(base(), [materia()], msgs);
  assert.deepEqual(chaves(out), ['mensagem:2', 'mensagem:4']);
  assert.equal(out[0].titulo, 'Mensagem de Joao Pedro');
  assert.equal(out[1].titulo, 'Mensagem de Coordenacao do Curso');
  assert.equal(out[0].corpo, 'Prova adiada');
  assert.equal(out[0].push, false);
  // Primeiro retrato sem mensagens: não inventa novidade com a caixa inteira
  assert.deepEqual(detectar(base({}, []), [materia()], msgs), []);
});

test('matéria que não estava no retrato não gera aviso; o retrato guarda as de outros períodos', () => {
  assert.deepEqual(detectar(base(), [materia({ code: 'D9', grades: [100, null] })], undefined), []);
  const r = retratoDe([materia({ code: 'D9' })], undefined, base());
  assert.deepEqual(Object.keys(r.subjects).sort(), ['D1', 'D9']);
  assert.deepEqual(r.msgs, [1]);
});
