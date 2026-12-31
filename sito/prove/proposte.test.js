// Gli orari proposti dalla routine, con abitudini inventate.
import test from 'node:test'; import assert from 'node:assert/strict';
import { aSettimana, detto, lasciati, orari } from '../src/lib/proposte.js';

const giorno = (d) => ({ attivo: true, pausa: false, tutto: true, fasce: [[1260, 1380]], conLimite: false, limite: 60, ...d }), regola = (d = {}, x = {}) => ({ id: 'g', generale: true, attiva: true, canali: [], giorni: Array.from({ length: 7 }, () => giorno(d)), ...x });
// 8 settimane: ogni sera un video alle 20, due alle 22 e uno alle 23; la domenica altri tre nel pomeriggio.
const video = Array.from({ length: 56 }, (_, fa) => { const g = (6 - fa % 7 + 7) % 7; return [1200, 1320, 1340, 1385, ...(g === 6 ? [900, 930, 960] : [])].map((minuto) => ({ canale: minuto === 1200 ? 'b' : 'a', fa, giorno: g, minuto, dura: 10 })); }).flat();

test('tre idee, ognuna toglie qualcosa', () => {
  const l = orari(video, 56, regola()), di = Object.fromEntries(l.map((x) => [x.id, x]));
  assert.deepEqual(l.map((x) => x.id), ['prima', 'ore', 'pausa']);
  assert.equal(di.prima.titolo, 'Ti fermi alle 22'); assert.deepEqual(di.prima.giorni[0].fasce, [[360, 1320]]); assert.equal(di.prima.dopo, 10);
  assert.equal(di.ore.titolo, 'Solo dalle 20:00 alle 23:00'); assert.equal(di.ore.dopo, 21);
  assert.equal(di.pausa.titolo, 'La domenica niente video'); assert.equal(di.pausa.dopo, 24); assert.deepEqual(di.pausa.giorni.map((g) => g.pausa), [false, false, false, false, false, false, true]);
});
test('stringono soltanto, e chi non cambia niente non si propone', () => {
  const l = orari(video, 56, regola({ tutto: false, fasce: [[1290, 1410]] }));
  assert.deepEqual(l.find((x) => x.id === 'prima').giorni[0].fasce, [[1290, 1320]]);
  assert.ok(!l.some((x) => x.id === 'ore' && x.giorni.some((g) => g.tutto || g.fasce.some((f) => f[0] < 1290))));
  assert.deepEqual(orari(video, 56, regola({ pausa: true })), []);
});
test('con pochi video non si propone niente', () => { assert.deepEqual(orari(video.slice(0, 20), 56, regola()), []); assert.deepEqual(orari(video, 10, regola()), []); });
test('i canali con una regola loro non contano, il limite sì', () => {
  const altra = { id: 'x', generale: false, attiva: true, canali: ['b'], giorni: regola().giorni };
  assert.equal(aSettimana(lasciati(video, regola(), [altra]), 56), 24);
  assert.equal(lasciati(video, regola({ conLimite: true, limite: 20 })).filter((v) => v.resta).length, 112);
  assert.equal(detto(.2), 'meno di 1'); assert.equal(detto(0), '0');
});
