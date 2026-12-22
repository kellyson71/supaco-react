import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { parseHTML } from 'linkedom';
import { paginas } from './sigaa-falso.mjs';

// A conta é da UFERSA: as regras são escolhidas ao entrar
const loja = new Map([['supaco:fonte', 'ufersa'], ['supaco:user', '2025010203']]);
globalThis.localStorage = { getItem: (k) => loja.get(k) ?? null, setItem: (k, v) => loja.set(k, v), removeItem: (k) => loja.delete(k) };
const doc = (s) => parseHTML(s).document;
let r, G, L;
before(async () => {
  G = await import('../src/lib/grades.ts'); L = await import('../src/lib/sigaa/leitura.ts');
  r = (await import('../src/lib/sigaa/retrato.ts')).montar(paginas(), doc, new Date(2026, 9, 6));
});
const m = (sigla, p = '2026.2') => r.materias[p].find((s) => s.sigla === sigla);

test('SIGAA: quem é a pessoa, o curso e os semestres', () => {
  assert.deepEqual([r.eu.identificacao, r.eu.nome, r.eu.nome_usual, r.aluno.ingresso], ['2025010203', 'Marina Duarte de Almeida', 'Marina Almeida', '2025.2']);
  assert.deepEqual(r.periodos.map((p) => p.label), ['2026.2', '2026.1', '2025.2']);
  assert.equal(r.requisitos.percentual_cumprida, 30.25);
  assert.equal(r.requisitos.totais.ch_cumprida, 726);
  assert.equal(r.aluno.ira, '3.9');
  // O carrossel de novidades repete nomes de turmas e não conta
  assert.equal(r.materias['2026.2'].length, 3);
});
test('SIGAA: notas por unidade na escala do app, com as avaliações dentro', () => {
  assert.deepEqual(m('PEX1241').grades, [81, 74, null]);
  assert.deepEqual(r.parciais['PEX1241-2026.2'].map((p) => [p.etapa, p.sigla, p.nota, p.max, p.soma]), [[1, 'L1', 30, 40, true], [2, 'P1', 51, 60, true]]);
  assert.deepEqual(m('EXA0131').grades, [40, 32, 55]);
  assert.equal(m('EXA0131').average, 42.3);
});
test('SIGAA: faltas, limite e conteúdo de cada dia; dia sem registro não conta', () => {
  const s = m('PEX1241'), aulas = r.aulas.filter((a) => a.disciplina.startsWith('PEX1241'));
  assert.deepEqual([s.absences, s.limit, s.workload, s.workloadDone], [2, 16, 60, 6]);
  assert.deepEqual(aulas.map((a) => [a.data, a.qtd_aulas, a.faltas, a.conteudo]), [['2026-08-18', 2, 0, 'Listas encadeadas'], ['2026-08-13', 2, 2, 'Listas encadeadas'], ['2026-08-11', 2, 0, 'Apresentação e revisão']]);
});
test('SIGAA: horário com as aulas de 55 minutos da UFERSA', () => {
  assert.deepEqual(m('EXA0126').slots.map((s) => [s.day, s.start, s.end]), [[1, '08:50', '10:50'], [3, '08:50', '10:50']]);
  assert.deepEqual(m('PEX1241').slots.map((s) => [s.day, s.start, s.end]), [[2, '13:00', '14:50'], [4, '13:00', '14:50']]);
});
test('SIGAA: horário trocado no meio do semestre usa o trecho de hoje', async () => {
  const { horario } = await import('../src/lib/sigaa/retrato.ts');
  const c = '2M12 (03/08/2026 - 30/09/2026), 4M12 (01/10/2026 - 18/12/2026)';
  assert.deepEqual([horario(c, '', '2026-09-01'), horario(c, '', '2026-10-06')].map((x) => x.map((s) => s.day)), [[1], [3]]);
});
test('SIGAA: semestres antigos com média, final e situação', () => {
  const h = (s) => r.historico.find((c) => c.sigla === s);
  assert.deepEqual([h('EXA0125').situacao, h('EXA0125').media, h('EXA0125').final, h('EXA0125').ch], ['Aprovado', 57, 60, 60]);
  assert.deepEqual([h('EXA0110').situacao, h('EXA0110').media], ['Reprovado', 25]);
});
test('SIGAA: professores entram, colegas nem são guardados', () => {
  assert.deepEqual(r.turmas['EXA0126-2026.2'].professores.map((p) => p.nome), ['Antônia Ribeiro da Costa']);
  assert.ok(!JSON.stringify(r).includes('Colega') && !JSON.stringify(r).includes('2025010999'));
});
test('SIGAA: avaliações do portal e da turma não se repetem', () => {
  assert.deepEqual(r.avaliacoes.map((a) => a.data), ['2026-10-09', '2026-10-15', '2026-10-16', '2026-10-16', '2026-10-17']);
});
test('UFERSA: 7,0 passa direto, 3,5 dá direito à final, e a final pesa 4', () => {
  const g = (...n) => ({ stages: 3, grades: n, status: 'Cursando', average: null, finalAverage: null, finalExam: null });
  assert.equal(G.outlook(g(70, 70, 70)).kind, 'passed');
  assert.equal(G.outlook(g(30, 30, 40)).kind, 'failed');
  // MP 5,0: 5,0 × 6 + AF × 4 = 50 → AF 5,0
  assert.deepEqual(G.outlook(g(50, 50, 50)), { kind: 'final', average: 50, needed: 50 });
  assert.equal(G.neededFinal(g(35, 35, 35)), 73);
  assert.deepEqual(G.neededGrade(g(65, null, null)), { needed: 73, stagesLeft: 2 });
});
test('SIGAA: nomes em maiúsculas viram títulos legíveis', () => {
  assert.equal(L.titulo('CÁLCULO DIFERENCIAL E INTEGRAL II'), 'Cálculo Diferencial e Integral II');
  assert.deepEqual(['APROVADO POR NOTA', 'REPF', '--', 'APR'].map(L.situacao), ['Aprovado', 'Reprovado', 'Cursando', 'Aprovado']);
});
test('SIGAA: a estrutura para conserto leva os títulos e nenhum dado da pessoa', async () => {
  const { estrutura } = await import('../src/lib/sigaa/estrutura.ts');
  const e = estrutura(paginas(), doc);
  for (const t of ['Unid.', 'Matrícula', 'Situação', 'id="trAval"', 'Frequência', 'Boletim no menu: sim']) assert.ok(e.includes(t), t);
  for (const t of ['MARINA', 'DUARTE', 'COLEGA', 'ANTÔNIA', '2025010', 'CÁLCULO', 'EXA0126', '6,5', 'exemplo.br', 'ABC1', 'j_id', 'Prova 1', 'Listas']) assert.ok(!e.includes(t), t);
});
test('SIGAA: o semestre anterior do ano entra com faltas e professor, e a leitura seguinte não perde', async () => {
  const { montar } = await import('../src/lib/sigaa/retrato.ts');
  const f = m('EXA0110', '2026.1');
  assert.deepEqual([f.absences, f.workloadDone, r.turmas['EXA0110-2026.1'].professores[0].nome], [10, 6, 'José Marcos de Lima']);
  assert.equal(r.aulas.filter((a) => a.data < '2026-07-01').length, 6);
  const depois = montar({ ...paginas(), anteriores: null }, doc, new Date(2026, 9, 7), r);
  assert.equal(depois.aulas.length, r.aulas.length);
  assert.equal(depois.materias['2026.1'].find((s) => s.sigla === 'EXA0110').workloadDone, 6);
});
test('SIGAA: cada semestre tem a sua frequência, e a retrospectiva não zera quando só o anterior tem aulas lançadas', async () => {
  const { frequenciaDe, montar } = await import('../src/lib/sigaa/retrato.ts'), { roteiro } = await import('../src/lib/retro.ts');
  const soma = (l) => r.materias[l].reduce((a, s) => a + s.workloadDone, 0);
  assert.deepEqual(['2026.1', '2026.2'].map((l) => frequenciaDe(r, l).total_aulas), [soma('2026.1'), soma('2026.2')]);
  assert.ok(soma('2026.1') > 0);
  // Nenhum professor do semestre atual lançou a frequência
  const p = paginas(), so = montar({ ...p, turmas: p.turmas.map((t) => ({ ...t, frequencia: null })) }, doc, new Date(2026, 9, 6));
  const semestres = ['2026.1', '2026.2'].map((label) => ({ label, subjects: so.materias[label], aulas: so.aulas.filter((a) => (a.data < '2026-07-15') === (label === '2026.1')), freq: frequenciaDe(so, label), parciais: undefined, encerrado: label === '2026.1' }));
  assert.deepEqual(semestres.map((s) => s.aulas.length > 0), [true, false]);
  const horas = (s) => roteiro({ ano: 2026, semestres: s, feriados: [], professores: {}, ferias: false, hoje: '2026-10-06' }).find((c) => c.tipo === 'horas').aulas;
  assert.ok(horas(semestres) > 0);
  // Mesmo que o total oficial venha zerado, valem as aulas da lista
  assert.ok(horas(semestres.map((s) => ({ ...s, freq: { total_aulas: 0, total_faltas: 0, total_abonos: 0, percentual_frequencia: 100 } }))) > 0);
});
test('SIGAA: o semestre começa e termina pelas datas dos horários', () => {
  assert.deepEqual(['2026.1', '2026.2'].map((l) => [r.calendarios[l].data_inicio, r.calendarios[l].data_fim]), [['2026-03-02', '2026-07-10'], ['2026-08-03', '2026-12-18']]);
});
test('SIGAA: o código da turma não vem do menu Trocar de Turma', () => {
  assert.deepEqual(r.materias['2026.2'].map((s) => s.sigla).sort(), ['EXA0126', 'EXA0131', 'PEX1241']);
});
test('SIGAA: o favorito publicado é o que sai dos arquivos da extensão', async () => {
  const { gerarFavorito } = await import('../scripts/extensao.mjs');
  assert.equal(readFileSync(new URL('../src/lib/sigaa/favorito.gen.ts', import.meta.url), 'utf8'), gerarFavorito(), 'rode npm run extensao');
});
test('UFRN: aulas de 50 minutos, com os horários do Anexo I do regulamento', async () => {
  const { horario } = await import('../src/lib/sigaa/retrato.ts');
  assert.deepEqual(horario('35M34 6N12', '', '2026-10-06', 'ufrn').map((s) => [s.day, s.start, s.end]), [[2, '08:50', '10:30'], [4, '08:50', '10:30'], [5, '18:40', '20:20']]);
});
test('UFRN: passa com média 6 e pelo menos 4 em cada unidade; a reposição troca a menor', async () => {
  const { entrarPeloSigaa } = await import('../src/lib/api.ts'), g = await import('../src/lib/grades.ts');
  entrarPeloSigaa('1', 'ufrn');
  assert.equal((await import('../src/lib/instituicao.ts')).inst.id, 'ufrn');
  const o = (grades) => g.outlook({ stages: 3, grades, status: 'Cursando', average: null, finalAverage: null, finalExam: null });
  assert.equal(o([60, 60, 60]).kind, 'passed');
  // Média 7,3, mas com 3,0 numa unidade: reposição, e 4,0 nela já resolve
  assert.deepEqual([o([30, 90, 100]).kind, o([30, 90, 100]).needed], ['final', 40]);
  // Média 4,0: (0→x, 50, 70) precisa chegar a 5,0
  assert.deepEqual([o([0, 50, 70]).kind, o([0, 50, 70]).needed], ['final', 40]);
  assert.deepEqual([o([30, 40, 45]).kind, o([30, 40, 45]).needed], ['final', 65]);
  assert.equal(o([20, 30, 35]).kind, 'failed');
  // Já garantiu a média, mas ainda precisa de 4 na última
  assert.deepEqual([o([95, 95, null]).kind, o([95, 95, null]).needed], ['needs', 40]);
  assert.ok(o([35, 90, null]).needed > 100);
  entrarPeloSigaa('1', 'ufersa');
  assert.equal(o([30, 90, 100]).kind, 'passed');
});
