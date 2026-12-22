import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siglaDaMateria } from '../src/lib/sigla.ts';

test('a sigla da matéria é a que o aluno usa', () => {
  assert.equal(siglaDaMateria('Estrutura de Dados Lineares'), 'EDL');
  assert.equal(siglaDaMateria('Análise e Projeto Orientado a Objetos'), 'APOO');
  assert.equal(siglaDaMateria('Física'), 'Física');
  assert.equal(siglaDaMateria('Matemática'), 'Mat.');
  assert.equal(siglaDaMateria('Cálculo II'), 'Cál. II');
  assert.equal(siglaDaMateria('Língua Portuguesa 3'), 'LP 3');
  assert.equal(siglaDaMateria(''), '');
});
