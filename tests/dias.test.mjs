import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../src/domain/dias.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { diasCanonicos, sonDiasCanonicos } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);

test('ordena y deduplica la selección conservando los acentos', () => {
  assert.deepEqual(diasCanonicos(['sábado', 'lunes', 'miércoles', 'lunes']),
    ['lunes', 'miércoles', 'sábado']);
});

test('rechaza formatos heredados y días inválidos en la frontera de lectura', () => {
  for (const value of ['["lunes"]', '{lunes}', null, ['festivo'], ['miercoles'],
    ['lunes', 'lunes'], ['martes', 'lunes'], [null], [['lunes']]]) {
    assert.equal(sonDiasCanonicos(value), false, JSON.stringify(value));
  }
  assert.throws(() => diasCanonicos(['festivo']));
});

test('acepta asignaciones vacías y días acentuados canónicos', () => {
  assert.equal(sonDiasCanonicos([]), true);
  assert.equal(sonDiasCanonicos(['miércoles', 'sábado']), true);
  assert.equal(sonDiasCanonicos(Array(1)), false);
});
