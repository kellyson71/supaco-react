import assert from 'node:assert/strict';
import { test } from 'node:test';
const { medirBarra, mudouABarra } = await import('../src/lib/navegador.ts');
// Medidas tiradas do Chrome de verdade: 87 px acima da página sem a barra, 121 com ela
const j = (topo, k = 1, largura = 1180) => ({ outerWidth: largura, outerHeight: 720, innerWidth: Math.round(largura / k), innerHeight: Math.round((720 - topo) / k) });

test('Barra de favoritos: escondida ou à vista no Chrome, com ou sem zoom', () => {
  for (const k of [1, 1.25, 0.8]) assert.deepEqual([medirBarra(j(87, k), 'chrome'), medirBarra(j(121, k), 'chrome')], ['escondida', 'visivel'], `zoom ${k}`);
});
test('Barra de favoritos: sem certeza, não afirma nada', () => {
  assert.equal(medirBarra(j(87), 'firefox'), 'incerta');
  assert.equal(medirBarra({ ...j(87), innerWidth: 700 }, 'chrome'), 'incerta', 'painel aberto ao lado');
  assert.equal(medirBarra(j(300), 'chrome'), 'incerta');
});
test('Barra de favoritos: o atalho é percebido em qualquer navegador; mudar o tamanho da janela, não', () => {
  assert.equal(mudouABarra(j(87), j(121)), 'visivel');
  assert.equal(mudouABarra(j(121), j(87)), 'escondida');
  assert.equal(mudouABarra(j(87), { ...j(87), outerHeight: 600, innerHeight: 513 }), null);
});
