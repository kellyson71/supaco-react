// Linha do tempo do curso, conquistas e roteiro da retrospectiva, com boletins inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { escada } from '../src/lib/curso.ts';
import { conquistas } from '../src/lib/conquistas.ts';
import { comparar } from '../src/lib/comparacoes.ts';
import { ler } from '../src/lib/ritmo.ts';
import { caminhoDoConvite, lerConvite, PERFIS, TIPOS } from '../src/lib/perfis.ts';
import { placar, roteiro, texto } from '../src/lib/retro.ts';
import { assuntosDoAno } from '../src/lib/retro-fatos.ts';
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
  assert.deepEqual([...g.values()].filter((x) => x.feita).map((x) => x.id).sort(), ['cinco-dias', 'cravou', 'dez-dias', 'final', 'inteira', 'limpo', 'noventa', 'primeira', 'revanche', 'subida']);
  assert.equal(g.get('primeira').onde, 'Matéria A, 2025.2', 'a primeira é a mais antiga, em qualquer ordem que o boletim venha');
  assert.equal(g.get('revanche').onde, 'Matéria B, 2026.1');
  assert.deepEqual(g.get('metade').passo, { n: 37, de: 50 });
  assert.equal(g.has('album'), false, 'álbum só para quem ligou os memes');
  assert.equal(ganhas({ album: { n: 27, de: 27 } }).get('album').feita, true);
});
test('conquistas: as de nota alta e de constância contam certo', () => {
  const n = (periodo, name, media) => ({ ...boletins.find((x) => x.media !== null), periodo, name, sigla: name, media, status: 'Aprovado' });
  const g = (cursadas, sequencia = 0) => new Map(conquistas({ cursadas, degraus: [], sequencia, curso: 0 }).map((x) => [x.id, x]));
  const separadas = g([n('2025.1', 'A', 92), n('2025.2', 'B', 95)]), juntas = g([n('2025.1', 'A', 92), n('2025.2', 'B', 95), n('2025.2', 'C', 90)], 50);
  assert.equal(separadas.get('dobradinha').feita, false);
  assert.deepEqual([juntas.get('dobradinha').feita, juntas.get('dobradinha').onde], [true, '2025.2']);
  assert.deepEqual([juntas.get('cinco-noventas').passo, juntas.get('cinquenta-dias').feita], [{ n: 3, de: 5 }, true]);
  assert.equal(g([n('2025.1', 'A', 89)]).get('por-um').feita, true);
  assert.equal(juntas.get('por-um').feita, false);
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
  assert.deepEqual(r.find((x) => x.tipo === 'perfil'), { tipo: 'perfil', ano: 2026, perfil: 'fantasma', dia: 5 });
  assert.equal(texto(r.at(-2), { nome: 'Ana', zueira: false, semente: 'a' }).titulo, 'Fantasma de sexta');
});
test('retrospectiva: pessoas diferentes, histórias diferentes', () => {
  const a = roteiro({ ...base, semestres: [{ label: '2026.2', subjects: [mat('1', [95, 97]), mat('2', [90, 91]), mat('3', [88, 90])], aulas: aulas('1', 15, 0) }] });
  const b = roteiro({ ...base, feriados: [{ date: '2026-08-10', name: 'Dia Inventado' }], semestres: [{ label: '2026.2', subjects: [mat('1', [30, 92]), mat('2', [60, 61], { absences: 9 }), mat('3', [88, 90], { absences: 3 })], aulas: aulas('1', 15, 3) }] });
  assert.equal(a.find((x) => x.tipo === 'perfil').perfil, 'relogio');
  assert.ok(tipos(a).includes('sequencia') && !tipos(a).includes('semana'));
  assert.ok(tipos(b).includes('virada') && tipos(b).includes('semana') && b.find((x) => x.tipo === 'premios').trofeus.some((x) => /raspou|cravou/.test(x.id)));
  assert.notDeepEqual(tipos(a), tipos(b));
});
test('retrospectiva: abre, fecha, cabe no tempo e não tem texto quebrado', () => {
  const s = [mat('1', [40, 90], { absences: 12 }), mat('2', [60, 60]), mat('3', [95, 99], { absences: 0 })];
  const r = roteiro({ ...base, professores: { 1: [{ nome: 'Beatriz Souza', foto: '' }], 2: [{ nome: 'Beatriz Souza', foto: '' }] }, semestres: [{ label: '2026.1', subjects: s, aulas: aulas('1', 10, 4) }, { label: '2026.2', subjects: [mat('4', [50, 55], { status: 'Reprovado' })], aulas: [] }] });
  assert.equal(r[0].tipo, 'abertura');
  assert.equal(r.at(-1).tipo, 'fim');
  assert.ok(r.length <= 12);
  for (const cena of r) for (const zueira of [true, false]) {
    const t = texto(cena, { nome: 'Ana', zueira, semente: 'x' });
    for (const k of ['antes', 'titulo', 'depois']) assert.doesNotMatch(t[k], /undefined|NaN|null|^\s*$/, `${cena.tipo}.${k}`);
  }
});
test('retrospectiva: feriado no domingo não é emenda, e a emenda conta os dias em volta', () => {
  const s = [mat('1', [70, 75], { absences: 6 })], sem = [{ label: '2026.2', subjects: s, aulas: aulas('1', 15, 3) }];
  assert.ok(!tipos(roteiro({ ...base, feriados: [{ date: '2026-08-09', name: 'Domingo' }], semestres: sem })).includes('emenda'));
  // Falta na sexta 7/8, fim de semana e o feriado na segunda 10/8
  const e = roteiro({ ...base, feriados: [{ date: '2026-08-10', name: 'Segunda' }], semestres: [{ ...sem[0], aulas: sem[0].aulas.filter((a) => a.data !== '2026-08-10') }] }).find((x) => x.tipo === 'emenda');
  assert.deepEqual(e.tira.map((d) => d.tipo), ['falta', 'fds', 'fds', 'feriado']);
  assert.equal(e.faltas, 2);
});
test('retrospectiva: toda matéria citada vem com o semestre, e a imagem final não expõe ninguém', () => {
  const r = roteiro({ ...base, professores: { 1: [{ nome: 'Beatriz Souza', foto: 'https://x.example/f.jpg' }] }, semestres: [
    { label: '2026.1', subjects: [mat('1', [40, 90], { absences: 12 }), mat('2', [60, 60])], aulas: aulas('1', 10, 4) },
    { label: '2026.2', subjects: [mat('4', [20, 25], { status: 'Reprovado', absences: 30 }), mat('5', [95, 99])], aulas: aulas('4', 10, 6) }] });
  const f = r.find((x) => x.tipo === 'faltas');
  assert.deepEqual([f.mais.nome, f.mais.semestre, f.menos.faltas], ['Matéria 4', '2026.2', 0]);
  const prof = r.find((x) => x.tipo === 'professor');
  if (prof) assert.deepEqual([prof.foto, prof.materias[0].semestre], ['https://x.example/f.jpg', '2026.1']);
  assert.doesNotMatch(JSON.stringify(r.at(-1).resumo), /reprov|falta(s|ram)|"22"/i);
});
test('retrospectiva: a disputa conta os rounds, e empate não vira vitória', () => {
  const x = (a, b) => ({ nome: 'x', a, b, sufixo: '' });
  assert.deepEqual(placar([x(1, 2), x(3, 3), x(5, 4), x(0, 9)]), { a: 1, b: 2 });
});
test('retrospectiva: a aula repetida aparece com quantas vezes foi dada', () => {
  const r = roteiro({ ...base, semestres: [{ label: '2026.2', subjects: [mat('1', [70, 75])], aulas: aulas('1', 8, 0) }] }).find((x) => x.tipo === 'reprise');
  assert.deepEqual([r.conteudo, r.vezes, r.materia.semestre], ['Django e banco', 16, '2026.2']);
});
test('retrospectiva: assuntos são trechos inteiros, sem "aula 3" nem "continuação"', () => {
  const a = ['Aula 03: Listas encadeadas', 'Continuação de listas encadeadas; Pilhas e filas', 'Revisão', 'Introdução a pilhas e filas'].map((conteudo) => ({ conteudo }));
  assert.deepEqual(assuntosDoAno(a, [{ word: 'primeira', count: 9 }]).map((x) => x.word), ['Listas encadeadas', 'Pilhas e filas', 'Primeira']);
});
test('comparações: cabem nas horas, são três e não mudam para a mesma pessoa', () => {
  const c = comparar(282, 'ana');
  assert.equal(c.length, 3);
  assert.ok(c.every((x) => x.vezes >= 1));
  assert.deepEqual(c, comparar(282, 'ana'));
  assert.deepEqual(comparar(0, 'ana'), []);
});
test('tipos de estudante: os 12 completos, e cada par existe', () => {
  assert.equal(TIPOS.length, 12);
  for (const k of TIPOS) {
    const p = PERFIS[k];
    assert.ok(PERFIS[p.par] && p.zueira.length >= 2 && p.como && !p.como.endsWith('.'), k);
    for (const d of [p.poder, p.fraco, p.frase, p.porque]) assert.equal(d.length, 2, k);
  }
});
test('link: vai e volta, e não aceita recado no lugar do nome', () => {
  const c = { ano: 2026, perfil: 'fantasma', dia: 5, nome: 'José' };
  assert.deepEqual(lerConvite(caminhoDoConvite(c)), c);
  assert.equal(lerConvite('/r/2026-hacker-Ana'), null);
  assert.equal(lerConvite('/r/2026-constructor-Ana'), null);
  assert.equal(lerConvite('/r/%E0%A4%A'), null);
  assert.equal(lerConvite('/r/2026-turista-%3Cb%3Eoi%20x').nome, 'boix');
});
test('link: a prévia leva o tipo e o nome, e o link quebrado vai para a retrospectiva', async (t) => {
  const { GET } = await import('../api/r.ts');
  t.mock.method(globalThis, 'fetch', async (u) => { assert.equal(String(u), 'https://supaco.example/app.html'); return new Response('<head><!--seo--><title>x</title><!--/seo--></head><div id="root"></div>'); });
  const h = await (await GET(new Request('https://supaco.example/api/r?d=2026-fantasma5-Ana'))).text();
  assert.match(h, /<title>A retrospectiva 2026 de Ana: Fantasma de sexta<\/title>/);
  assert.match(h, /og:image" content="https:\/\/supaco\.vercel\.app\/tipos\/fantasma\.jpg"/);
  assert.match(h, /noindex/);
  const fora = await GET(new Request('https://supaco.example/api/r?d=nada'));
  assert.deepEqual([fora.status, fora.headers.get('location')], [302, '/retrospectiva']);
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

test('retrospectiva: quem estava perdido e passou ganha a reviravolta, sem a matéria nem a nota no texto', () => {
  const cena = (notas, over) => roteiro({ ...base, semestres: [{ label: '2026.2', subjects: [mat('1', notas, over), mat('2', [80, 82]), mat('3', [88, 90])], aulas: aulas('1', 15, 3) }] });
  const salvo = cena([22, 91]), final = cena([40, 50], { finalExam: 78 }), subiu = cena([65, 90]), caiu = cena([22, 40], { status: 'Reprovado' });
  const v = (r) => r.find((x) => x.tipo === 'virada');
  assert.deepEqual([v(salvo).salvou, v(salvo).de, v(salvo).para], [true, 22, 91]);
  assert.deepEqual([v(final).salvou, v(final).final], [true, 78]);
  assert.equal(v(subiu).salvou, false);
  assert.equal(v(caiu), undefined);
  assert.equal(tipos(salvo).slice(tipos(salvo).indexOf('virada') + 1).join().replace('premios,', ''), 'perfil,fim', 'fecha os fatos: depois dela só vêm os prêmios e o tipo');
  for (const r of [salvo, final, subiu]) for (const zueira of [true, false]) for (const semente of ['a', 'b', 'c', 'd']) {
    const t = Object.values(texto(v(r), { nome: 'Ana', zueira, semente })).join(' ');
    assert.doesNotMatch(t, /Matéria \d|\d/, t);
  }
});

test('retrospectiva: o tempo de leitura cresce com o texto', () => {
  assert.ok(ler('uma frase curta') < 2);
  assert.ok(ler('uma frase bem mais comprida, dessas que pedem uns segundos a mais de quem lê') > 4);
  assert.equal(ler('duas partes', 'somam'), ler('duas partes somam'));
});
