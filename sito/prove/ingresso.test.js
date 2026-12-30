import test from 'node:test';
import assert from 'node:assert/strict';
import { passa, chiEntra } from '../src/lib/ingresso.js';

const R = (verso, valore, quota = 40) => ({ campo: 'interesse', verso, valore, quota }), INT = [{ tema: 'ai', forza: 2 }, { tema: 'storia', forza: 1 }];
let n = 0;
const v = (ora, temi, d = {}) => ({ id: 'v' + n++, pubblicato: '2026-12-' + ora + ':00Z', temi, fuori: 'attesa', ...d });
const entra = (d) => chiEntra({ c: { quanti: 1, ogni: 'giorno' }, interessi: INT, fuso: 'Europe/Rome', ...d });

test('include e non include: contano i temi scelti, tutti insieme', () => {
  assert.equal(passa(R('si', 'cucina'), { cucina: 60, viaggi: 40 }), true); assert.equal(passa(R('si', 'cucina'), { cucina: 30, viaggi: 70 }), false);
  assert.equal(passa(R('si', 'cucina,viaggi'), { cucina: 35, viaggi: 35, ai: 30 }), true); assert.equal(passa(R('no', 'cucina'), { cucina: 60, viaggi: 40 }), false);
  assert.equal(passa(R('no', 'cucina'), { cucina: 30, viaggi: 70 }), true); assert.equal(passa(R('si', 'cucina', 70), { cucina: 60, viaggi: 40 }), false);
});
test('se la Sala non sa di cosa parla, o la regola è vuota, il video entra', () => {
  assert.equal(passa(R('si', 'cucina'), { ai: 29, storia: 28, viaggi: 28, arte: 15 }), true); assert.equal(passa(R('si', 'cucina'), null), true); assert.equal(passa(R('si', ''), { ai: 100 }), true);
});
test('senza un massimo entra chi passa la regola, e gli altri dicono perché', () => {
  const a = v('30T08:00', { ai: 100 }), b = v('30T09:00', { storia: 100 });
  assert.deepEqual([...entra({ c: { quanti: 0 }, attesa: [a, b], regole: [R('si', 'ai')] })].sort(), [[a.id, null], [b.id, 'interesse']].sort());
});
test('con un massimo entra il più vicino agli interessi, non il primo uscito', () => {
  const a = v('30T08:00', { calcio: 100 }), b = v('30T18:00', { ai: 100 }), c = v('29T18:00', { calcio: 100 }), e = entra({ attesa: [a, b, c] });
  assert.equal(e.get(b.id), null); assert.equal(e.get(a.id), 'limite'); assert.equal(e.get(c.id), null);   // il giorno prima è un altro posto
});
test('il video della sera prende il posto di quello del mattino, se è più adatto', () => {
  const m = v('30T08:00', { storia: 100 }), s = v('30T18:00', { ai: 100 }), e = entra({ attesa: [s], dentro: [m] });
  assert.equal(e.get(s.id), null); assert.equal(e.get(m.id), 'superato');
  assert.equal(entra({ attesa: [s], dentro: [{ ...m, fermo: true }] }).get(s.id), 'limite');   // già aperto, o in una playlist
  const peggio = v('30T18:00', { calcio: 100 }), f = entra({ attesa: [peggio], dentro: [m] }); assert.equal(f.get(peggio.id), 'limite'); assert.equal(f.has(m.id), false);
  assert.equal(entra({ attesa: [v('30T18:00', { storia: 100 })], dentro: [m] }).has(m.id), false);   // a pari merito resta chi c'era
});
test('mentre si sfoglia nessuno sparisce: chi prenderebbe il posto di un altro aspetta', () => {
  const m = v('30T08:00', { storia: 100 }), s = v('30T18:00', { ai: 100 }), e = entra({ attesa: [s], dentro: [m], scambi: false }); assert.equal(e.size, 0);
  assert.equal(entra({ attesa: [s], dentro: [], scambi: false }).get(s.id), null);   // un posto libero si prende subito
});
test('abbassando il massimo non se ne va nessuno: al più ci si scambia il posto', () => {
  const dentro = Array.from({ length: 5 }, (_, i) => v('2' + (1 + i) + 'T08:00', { storia: 100 })), s = v('26T18:00', { ai: 100 });
  const e = entra({ c: { quanti: 2, ogni: 'mese' }, attesa: [s], dentro }); assert.equal(e.get(s.id), null); assert.equal([...e.values()].filter((x) => x === 'superato').length, 1);
});
test('la settimana comincia di lunedì e il giorno è quello di chi guarda', () => {
  const lun = v('28T08:00', { ai: 100 }), dom = v('27T08:00', { ai: 90, calcio: 10 }), e = entra({ c: { quanti: 1, ogni: 'settimana' }, attesa: [lun, dom] }); assert.equal(e.get(lun.id), null); assert.equal(e.get(dom.id), null);
  const notte = v('28T23:30', { ai: 100 }), g = v('29T10:00', { storia: 100 }), f = entra({ attesa: [notte, g] }); assert.equal(f.get(g.id), 'limite');   // le 23:30 di Londra a Roma sono già domani
});
test('senza interessi accesi vale come prima: entra il primo uscito', () => {
  const a = v('30T08:00', { calcio: 100 }), b = v('30T18:00', { ai: 100 }), e = entra({ attesa: [b, a], interessi: [] }); assert.equal(e.get(a.id), null); assert.equal(e.get(b.id), 'limite');
});
test('di un canale appena seguito entrano gli ultimi 5 che passano, senza guardare il massimo', () => {
  const l = Array.from({ length: 12 }, (_, i) => v((10 + i) + 'T08:00', i === 9 || i === 0 ? { calcio: 100 } : { ai: 100 }, { fuori: 'primi' })), e = entra({ attesa: l, regole: [R('no', 'calcio')] });
  assert.deepEqual(l.map((x) => e.get(x.id)), ['vecchio', 'vecchio', 'vecchio', 'vecchio', 'vecchio', 'vecchio', null, null, null, 'interesse', null, null]);
});
