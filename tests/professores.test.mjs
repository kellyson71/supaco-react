// Os prêmios dos professores, com um ano inventado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { feito, professoresPremiados } from '../src/lib/professores.ts';
import { lancamentos } from '../src/lib/registro.ts';
import { manchete, roteiro, texto } from '../src/lib/retro.ts';
import { TROFEUS, trofeus } from '../src/lib/trofeus.ts';

let n = 0;
const aula = (data, disciplina, over = {}) => ({ id: ++n, etapa: 1, conteudo: `Assunto número ${n} desta matéria`, data, qtd_aulas: 2, faltas: 0, disciplina, ...over });
const mat = (code, over = {}) => ({ code, sigla: code, name: `Matéria ${code}`, status: 'Cursando', stages: 2, grades: [75, 75], finalExam: null, average: 75, finalAverage: null, absences: 0, workload: 80, workloadDone: 80, attendance: 95, limit: 20, rooms: [], slots: [], ...over });
const P = { AAA: 'Ana Souza', BBB: 'Bruno Lima', CCC: 'Carla Dias', DDD: 'Davi Reis' };
const semana = Array.from({ length: 40 }, (_, i) => new Date(2026, 2, 2 + i)).filter((d) => d.getDay() % 6).map((d) => `2026-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
const dias = (code, q, over) => semana.slice(0, q).map((d) => aula(d, code, over));
const ano = (subjects, aulas, professores = Object.fromEntries(Object.entries(P).map(([k, nome]) => [k, [{ nome, foto: '' }]]))) => ({ ano: 2026, hoje: '2026-12-22', ferias: true, feriados: [], professores, semestres: [{ label: '2026.1', subjects, aulas, encerrado: true }] });
const premios = (d) => professoresPremiados(d, trofeus(d));

const cheio = () => ano(
  [mat('AAA', { workloadDone: 60 }), mat('BBB'), mat('CCC'), mat('DDD', { absences: 12 })],
  [...dias('AAA', 10), ...dias('BBB', 10, { conteudo: 'Aula' }), ...dias('CCC', 10, { conteudo: 'Models no Django' }), ...dias('DDD', 10)],
);

test('cada professor leva um prêmio só, e nenhum fala da nota ou da falta do aluno', () => {
  const l = premios(cheio());
  assert.ok(l.length >= 3 && l.length <= 6);
  assert.equal(new Set(l.map((x) => x.nome)).size, l.length);
  assert.equal(new Set(l.map((x) => x.id)).size, l.length);
  assert.ok(l.every((x) => TROFEUS[x.medalha] && x.valor && x.onde && !/undefined|NaN/.test(JSON.stringify(x))));
  assert.ok(l.every((x) => !/sua média|faltas? suas|você faltou/i.test(JSON.stringify(x))));
  assert.deepEqual([l.find((x) => x.nome === 'Ana Souza').id, l.find((x) => x.nome === 'Ana Souza').valor], ['fantasma', '60/80']);
});

// Um diário numerado como o do SUAP: `quando` é o dia do registro
const em = (code, data, quando, k = 0, over = {}) => { const d = (x) => Math.round(new Date(`${x}T12:00:00`) / 864e5); return aula(data, code, { id: 1_000_000 + (d(quando) - 20000) * 1500 + ({ AAA: 100, BBB: 400, CCC: 700, DDD: 1000 })[code] + k, ...over }); };
const uteis = Array.from({ length: 40 }, (_, i) => new Date(2026, 7, 3 + i)).filter((d) => d.getDay() % 6).map((d) => `2026-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
const pontual = (code) => uteis.map((d) => em(code, d, d));

test('registro: atraso, lote e aula lançada antes da hora saem do número, sempre por baixo', () => {
  const junto = uteis.slice(0, 6).map((d, k) => em('BBB', d, '2026-09-04', k * 2)), cedo = em('CCC', '2026-09-30', '2026-09-02');
  const l = lancamentos([...pontual('AAA'), ...junto, cedo], '2026-12-22'), de = (a) => l.find((x) => x.aula.id === a.id);
  assert.ok(l.filter((x) => x.aula.disciplina === 'AAA').every((x) => x.atraso === 0));
  assert.equal(new Set(junto.map((a) => de(a).lote)).size, 1);
  assert.ok(de(junto[0]).atraso >= 30 && de(junto[0]).atraso <= 32, String(de(junto[0]).atraso));
  assert.ok(de(cedo).atraso <= -26 && de(cedo).atraso >= -28, String(de(cedo).atraso));
});

test('registro: uma aula solta, lançada antes da hora, não aumenta o atraso de ninguém', () => {
  const solta = em('CCC', '2026-09-23', '2026-09-14'), tarde = em('BBB', '2026-08-10', '2026-09-15');
  const l = lancamentos([...pontual('AAA').filter((a) => a.data <= '2026-09-11'), solta, tarde], '2026-12-22'), t = l.find((x) => x.aula.id === tarde.id);
  assert.ok(t.atraso <= 36, `disse ${t.atraso}, e foram 36`);
  assert.ok(t.atraso >= 30);
});

test('registro: sem número (SIGAA), número repetido ou pouca aula não rende conclusão', () => {
  assert.equal(lancamentos(pontual('AAA').map((a) => ({ ...a, id: 0 })), '2026-12-22'), null);
  assert.equal(lancamentos(pontual('AAA').slice(0, 8), '2026-12-22'), null);
  assert.equal(lancamentos([], '2026-12-22'), null);
});

test('mutirão, futuro e relógio suíço vão para quem fez cada um', () => {
  const l = premios(ano([mat('AAA'), mat('BBB'), mat('CCC')], [...pontual('AAA'), ...uteis.slice(0, 12).map((d, k) => em('BBB', d, '2026-09-04', k)), ...uteis.slice(0, 9).map((d) => em('CCC', d, d)), em('CCC', '2026-09-30', '2026-09-02')]));
  const de = Object.fromEntries(l.map((x) => [x.nome, x]));
  assert.deepEqual([de['Ana Souza'].id, de['Bruno Lima'].id, de['Carla Dias'].id], ['pontual', 'mutirao', 'futuro']);
  assert.equal(de['Bruno Lima'].valor, '12');
  assert.ok(de['Bruno Lima'].linha.every((p) => p.aula >= 0 && p.aula <= 1 && p.diario >= 0 && p.diario <= 1));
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

test('a frase para o grupo se entende sozinha, e o que foi escondido não vaza nela', () => {
  const ana = premios(cheio()).find((x) => x.nome === 'Ana Souza');
  assert.equal(feito(ana), 'deixou 20 de 80 aulas sem registro');
  assert.ok(premios(cheio()).every((x) => !/undefined|NaN/.test(feito(x)) && !feito(x).includes(x.nome)));
  assert.equal(feito({ ...ana, id: 'futuro', valor: '1' }), 'lançou 1 aula que nem tinha acontecido');
  assert.equal(feito({ ...ana, id: 'atraso', valor: '94+' }), 'demorou pelo menos 94 dias para lançar uma aula');
  const M = { nome: 'Banco de Dados', semestre: '2026.2' };
  assert.match(manchete({ tipo: 'professor', nome: 'Ana Souza', foto: '', aulas: 9, materias: [M] }, 2026), /Ana Souza/);
  for (const c of [{ tipo: 'professor', nome: 'Ana Souza', foto: '', aulas: 9, materias: [M] }, { tipo: 'raspando', media: 61, ...M }, { tipo: 'virada', de: 22, para: 91, salvou: true, final: null, ...M }]) assert.doesNotMatch(manchete(c, 2026, true), /Ana|Banco|61|22|91/);
});
