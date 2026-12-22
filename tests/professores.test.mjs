// Os prêmios dos professores, com um ano inventado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { professoresPremiados } from '../src/lib/professores.ts';
import { roteiro, texto } from '../src/lib/retro.ts';
import { TROFEUS, trofeus } from '../src/lib/trofeus.ts';

let n = 0;
const aula = (data, disciplina, over = {}) => ({ id: ++n, etapa: 1, conteudo: `Assunto número ${n} desta matéria`, data, qtd_aulas: 2, faltas: 0, disciplina, ...over });
const mat = (code, over = {}) => ({ code, sigla: code, name: `Matéria ${code}`, status: 'Cursando', stages: 2, grades: [75, 75], finalExam: null, average: 75, finalAverage: null, absences: 0, workload: 80, workloadDone: 80, attendance: 95, limit: 20, rooms: [], slots: [], ...over });
const P = { AAA: 'Ana Souza', BBB: 'Bruno Lima', CCC: 'Carla Dias', DDD: 'Davi Reis' };
const dias = (code, q, over) => Array.from({ length: q }, (_, i) => aula(`2026-0${3 + Math.floor(i / 25)}-${String(1 + (i % 25)).padStart(2, '0')}`, code, over));
const ano = (subjects, aulas, professores = Object.fromEntries(Object.entries(P).map(([k, nome]) => [k, [{ nome, foto: '' }]]))) => ({ ano: 2026, hoje: '2026-12-22', ferias: true, feriados: [], professores, semestres: [{ label: '2026.1', subjects, aulas, encerrado: true }] });
const premios = (d) => professoresPremiados(d, trofeus(d));

const cheio = () => ano(
  [mat('AAA', { workloadDone: 60 }), mat('BBB', { grades: [40, 45], average: 43 }), mat('CCC', { grades: [95, 95], average: 95 }), mat('DDD', { absences: 12 })],
  [...dias('AAA', 10), ...dias('BBB', 10, { conteudo: 'Aula' }), ...dias('CCC', 10), ...dias('DDD', 10)],
);

test('cada professor leva um prêmio só, e cada prêmio sai uma vez', () => {
  const l = premios(cheio());
  assert.ok(l.length >= 3 && l.length <= 6);
  assert.equal(new Set(l.map((x) => x.nome)).size, l.length);
  assert.equal(new Set(l.map((x) => x.id)).size, l.length);
  assert.ok(l.every((x) => TROFEUS[x.medalha] && x.valor && x.onde && !/undefined|NaN/.test(Object.values(x).join(' '))));
  assert.deepEqual([l.find((x) => x.nome === 'Ana Souza').id, l.find((x) => x.nome === 'Ana Souza').valor], ['fantasma', '60/80']);
  assert.equal(l.find((x) => x.nome === 'Davi Reis').id, 'saudade');
  assert.equal(l.find((x) => x.nome === 'Carla Dias').id, 'mae');
});

test('matéria com dois professores não entra: não dá para saber de quem era a aula', () => {
  const d = cheio();
  d.professores.AAA = [{ nome: 'Ana Souza', foto: '' }, { nome: 'Edu Melo', foto: '' }];
  assert.ok(!premios(d).some((x) => /Ana|Edu/.test(x.nome)));
  assert.deepEqual(premios(ano([mat('AAA')], dias('AAA', 3), {})), []);
});

test('a história tem a cena dos professores no lugar da de um só, e ela fala nos dois tons', () => {
  const r = roteiro(cheio()), tipos = r.map((c) => c.tipo);
  assert.ok(tipos.includes('professores') && !tipos.includes('professor') && tipos.indexOf('professores') < tipos.indexOf('perfil'), tipos.join());
  for (const zueira of [true, false]) { const t = texto(r.find((c) => c.tipo === 'professores'), { nome: 'Marina', zueira, semente: 'x' }); assert.ok(t.antes && t.titulo && t.depois); }
});
