// Regras de férias (lib/ferias.ts) e a prévia da grade do semestre novo (lib/previa.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fechada, motivoFerias, passou, seguinte } from '../src/lib/ferias.ts';
import { previa } from '../src/lib/previa.ts';
import { parseHorarios } from '../src/lib/schedule.ts';

const materia = (over = {}) => ({
  code: 'D1', name: 'Física', sigla: 'TEC.1', status: 'Cursando', stages: 2, grades: [null, null], finalExam: null, average: null, finalAverage: null,
  absences: 0, workload: 80, workloadDone: 40, attendance: 100, limit: 20, rooms: [], slots: [], ...over,
});
const cal = { data_inicio: '2026-08-03', data_fim: '2026-12-11', data_inicio_prova_final: '2026-12-14', data_fim_prova_final: '2026-12-18' };
const dia = (s) => new Date(`${s}T10:00:00`);
const aprovada = materia({ status: 'Aprovado', finalAverage: 80, grades: [80, 80] });
const cursando = materia({ grades: [70, null] });

test('durante as aulas não é férias', () => {
  assert.equal(motivoFerias([cursando], cal, dia('2026-10-06')), null);
  assert.equal(motivoFerias([cursando], null, dia('2026-10-06')), null, 'sem calendário, com matéria aberta');
});
test('o último dia ainda é semestre, e a semana de prova final também', () => {
  assert.equal(motivoFerias([cursando], cal, dia('2026-12-15')), null);
  assert.equal(motivoFerias([cursando], cal, dia('2026-12-18')), null);
  assert.equal(motivoFerias([cursando], cal, dia('2026-12-19')), 'acabou');
  assert.equal(motivoFerias([cursando], { ...cal, data_fim_prova_final: null }, dia('2026-12-12')), 'acabou');
});
test('tudo com resultado antes do fim já libera; uma matéria aberta segura', () => {
  assert.equal(motivoFerias([aprovada, aprovada], cal, dia('2026-12-01')), 'fechou');
  assert.equal(motivoFerias([aprovada, cursando], cal, dia('2026-12-01')), null);
});
test('semestre novo: sem matérias ou antes do primeiro dia é espera, e no primeiro dia acaba', () => {
  assert.equal(motivoFerias([], cal, dia('2026-09-01')), 'espera');
  assert.equal(motivoFerias([cursando], cal, dia('2026-08-02')), 'espera');
  assert.equal(motivoFerias([cursando], cal, dia('2026-08-03')), null);
  assert.equal(motivoFerias([], cal, dia('2027-01-10')), 'espera');
});
test('resultado da matéria: SUAP, média fechada, reprovação, dispensa e prova final pendente', () => {
  assert.equal(fechada(aprovada), true);
  assert.equal(fechada(materia({ grades: [70, 80] })), true, 'média já fecha acima de 60');
  assert.equal(fechada(materia({ grades: [40, 50] })), false, 'ainda tem prova final');
  assert.equal(fechada(materia({ status: 'Reprovado por Falta' })), true);
  assert.equal(passou(materia({ status: 'Reprovado por Falta' })), false);
  assert.equal(passou(materia({ status: 'Dispensado' })), true);
  assert.equal(passou(aprovada), true);
});
test('o próximo semestre vira o ano', () => {
  assert.equal(seguinte({ ano: 2026, periodo: 1, label: '2026.1' }).label, '2026.2');
  assert.equal(seguinte({ ano: 2026, periodo: 2, label: '2026.2' }).label, '2027.1');
});

const grade = (...hs) => hs.map((h, i) => ({ code: String(i), name: `M${i}`, slots: parseHorarios(h, '') }));
test('prévia: dia pesado, dia livre, dia de dormir mais e janelas', () => {
  const p = previa(grade('2M1234', '3M12 3V12', '4M56', '6V1234 6N12'));
  assert.equal(p.aulas, 16);
  assert.equal(p.pesado.d, 5);
  assert.deepEqual(p.livres, [4]);
  assert.equal(p.cedo.inicio, 7 * 60);
  assert.equal(p.tarde.d, 5);
  // Terça: 8h30 às 13h. A troca da tarde para a noite na sexta (15h45 às 19h) também passa de uma hora
  assert.deepEqual(p.janelas.map((j) => [j.d, j.de, j.ate]), [[2, '08:30', '13:00'], [5, '16:20', '19:00']]);
});
test('prévia: almoço e troca de turno não são janela; empate não tem dia pesado; sem aula não quebra', () => {
  const p = previa(grade('2M56 2V123456 2N12', '3M56 3V123456 3N12'));
  assert.deepEqual(p.janelas, []);
  assert.equal(p.pesado, null);
  assert.equal(p.tarde, null);
  const vazia = previa([]);
  assert.equal(vazia.aulas, 0);
  assert.equal(vazia.cedo, null);
  assert.equal(vazia.livres.length, 5);
});
