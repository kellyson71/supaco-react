import test from 'node:test';
import assert from 'node:assert/strict';
import { BATIDA, compassos } from '../src/lib/ritmo.ts';

const perto = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} ≠ ${b}`);

test('a chamada e a leitura final nunca perdem tempo, inclusive após pular ou voltar', () => {
  for (const desde of [0, 3.17, 9.6, 153.58, 318.25]) {
    for (const chamada of [1.5, 2.2, 2.4, 5.85, 10.1]) {
      for (const leitura of [3.8, 8, 14.55, 38.2]) {
        const cena = compassos(desde, { chamada, total: chamada + leitura });
        assert.ok(cena.chamada >= chamada - 1e-7);
        assert.ok(cena.total - cena.chamada >= leitura - 1e-7);
        const pulso = (desde + cena.chamada) / BATIDA;
        perto(pulso, Math.round(pulso));
        const compasso = cena.fim / (4 * BATIDA);
        perto(compasso, Math.round(compasso));
      }
    }
  }
});

test('não acrescenta um compasso por arredondamento a cada story', () => {
  let desde = 0;
  for (let i = 1; i <= 100; i++) {
    desde = compassos(desde, { chamada: 2.4, total: 9.6 }).fim;
    perto(desde, i * 9.6);
  }
});
