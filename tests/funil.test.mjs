// De onde a pessoa veio, até onde foi e se voltou: as contas do painel de administração.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { origemDe, portaDe, resumirFunil } from '../src/lib/funil.ts';
import { idadeDe, retencao } from '../src/lib/painel.ts';

const o = (x) => origemDe({ ua: 'Mozilla/5.0 Chrome/140', referrer: '', busca: '', instalado: false, site: 'supaco.vercel.app', ...x });
test('reconhece de onde a pessoa veio', () => {
  assert.equal(o({ ua: 'Mozilla/5.0 (iPhone) Mobile/22A Instagram 410.0.0.1 (iPhone15,2)' }), 'instagram', 'o navegador interno não manda o site de origem');
  assert.equal(o({ referrer: 'https://l.instagram.com/?u=x' }), 'instagram');
  assert.equal(o({ busca: '?utm_source=ig' }), 'instagram');
  assert.equal(o({ referrer: 'https://web.whatsapp.com/' }), 'whatsapp');
  assert.equal(o({ referrer: 'https://m.facebook.com/' }), 'facebook');
  assert.equal(o({ referrer: 'https://www.google.com.br/' }), 'busca');
  assert.equal(o({ referrer: 'android-app://com.google.android.googlequicksearchbox/' }), 'busca');
  assert.equal(o({ referrer: 'https://github.com/' }), 'site');
  assert.equal(o({ referrer: 'https://digital.example/' }), 'site', 'ig no meio de um nome não é Instagram');
  assert.equal(o({ referrer: 'https://suap.ifrn.edu.br/o/authorize/' }), 'direto', 'a volta do SUAP não é uma origem');
  assert.equal(o({ referrer: 'https://supaco.vercel.app/faltas' }), 'direto');
  assert.equal(o({ instalado: true, ua: 'Instagram' }), 'app');
});
test('reconhece por onde chegou, sem guardar o nome do convite', () => {
  assert.deepEqual(['/', '/retrospectiva', '/retrospectiva/', '/r/2026-foguete-Ana', '/faltas', '/disciplinas/123', '/inicio', '/constructor'].map(portaDe), ['inicio', 'retrospectiva', 'retrospectiva', 'convite', 'faltas', 'outra', 'outra', 'outra']);
});
test('soma o caminho só no período pedido', () => {
  const l = (ha, origem, passo, vezes, porta = 'retrospectiva') => ({ ha, origem, porta, passo, vezes });
  const linhas = [l(0, 'instagram', 'chegou', 10), l(0, 'instagram', 'tocou', 6), l(0, 'instagram', 'suap', 5), l(0, 'instagram', 'senha', 2), l(0, 'instagram', 'entrou', 4), l(0, 'whatsapp', 'chegou', 3, 'convite'), l(0, 'direto', 'ja-dentro', 7), l(3, 'busca', 'chegou', 100, 'inicio')];
  const f = resumirFunil(linhas, 1);
  assert.deepEqual([f.chegou, f.tocou, f.entrou, f.assistiu, f.dentro], [13, 6, 4, 0, 7]);
  assert.deepEqual(f.origens.map((x) => [x.id, x.n, x.ativos]), [['instagram', 10, 4], ['whatsapp', 3, 0]]);
  assert.equal(resumirFunil(linhas, 7).chegou, 113);
});
test('a retenção só conta quem já teve tempo de voltar', () => {
  const agora = Date.parse('2026-12-23T18:00:00-03:00'), ha = (d) => new Date(agora - d * 86_400_000).toISOString();
  assert.equal(idadeDe('2026-12-23T02:30:00Z', agora), 1, '23h30 de ontem em Natal já é hoje em UTC');
  const p = (idade, dias) => ({ criada_em: ha(idade), dias });
  const r = retencao([p(0, [0]), p(1, [1]), p(2, [2, 1]), p(3, [3]), p(8, [8, 3]), p(20, [20, 8]), p(90, [0])], agora);
  assert.deepEqual(r.amanha, { n: 1, de: 4, taxa: 0.25 });
  assert.deepEqual(r.semana, { n: 1, de: 2, taxa: 0.5 });
  assert.deepEqual(r.segunda, { n: 1, de: 1, taxa: 1 });
  assert.deepEqual(r.semanas.map((s) => [s.ha, s.n, s.voltas]), [[0, 4, [4]], [1, 1, [1, 0].map((_, k) => (k ? 0 : 1))], [2, 1, [1, 1, 0]]]);
  assert.equal(retencao([], agora).amanha.taxa, null);
});
