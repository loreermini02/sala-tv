import test from 'node:test';
import assert from 'node:assert/strict';
import { aGruppi, aParole, posto } from '../src/lib/gruppi.js';

const r = (id, gruppo, lega, tra) => ({ id, gruppo, lega, tra }), d = (x) => x.id;
test('le regole di prima, senza gruppo, stanno tutte insieme e valgono tutte', () => {
  const { gruppi } = aGruppi([{ id: 'a' }, { id: 'b' }]); assert.equal(gruppi.length, 1); assert.equal(gruppi[0].lega, 'e'); assert.equal(aParole([{ id: 'a' }, { id: 'b' }], d), 'a, b');
});
test('un gruppo nuovo si unisce al contrario di come si uniscono le regole dentro', () => {
  assert.deepEqual(posto([], 0), { gruppo: 1, lega: 'e', tra: 'o' });
  assert.deepEqual(posto([r('a', 1, 'e', 'o'), r('b', 1, 'e', 'o')], 0), { gruppo: 2, lega: 'e', tra: 'o' });
  assert.deepEqual(posto([r('a', 1, 'o', 'o'), r('b', 1, 'o', 'o')], 0), { gruppo: 2, lega: 'o', tra: 'e' });
  assert.deepEqual(posto([r('a', 1, 'o', 'e'), r('b', 3, 'e', 'e')], 1), { gruppo: 1, lega: 'o', tra: 'e' });
});
test('a parole si capisce che cosa sta insieme', () => {
  assert.equal(aParole([r('c', 2, 'e', 'o'), r('a', 1, 'e', 'o'), r('b', 1, 'e', 'o')], d), 'a e b, oppure c');
  assert.equal(aParole([r('a', 1, 'o', 'e'), r('b', 1, 'o', 'e'), r('c', 2, 'e', 'e')], d), '(a oppure b) e c');
  assert.equal(aParole([r('a', 1, 'o', 'o'), r('b', 1, 'o', 'o')], d), 'a oppure b'); assert.equal(aParole([r('', 1, 'e', 'o'), r('c', 2, 'e', 'o')], d), 'c'); assert.equal(aParole([], d), '');
});
