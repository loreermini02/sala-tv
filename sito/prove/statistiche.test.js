import test from 'node:test'; import assert from 'node:assert/strict';
import { andamento, conti, diSessione, differenze, limiti, oreLocali, punte, spiega, versioni } from '../src/lib/statistiche.js';
import { intera, piuGiorni } from '../src/lib/orari.js';
const dati = new Map([['a', { titolo: 'A', canale: 'C', nome: 'Canale', tema: 'storia', durata: 600 }], ['b', { titolo: 'B', canale: 'D', nome: 'Altro', tema: null, durata: 1200 }], ['x', { titolo: '?', canale: '', nome: '?', tema: null, durata: null }]]);
const p = (video, giorno, da, m, punto, via = 'canale', largo = m) => ({ video, giorno, da, a: da + largo, m, punto, via });
const PEZZI = [p('a', '2026-12-28', 600, 5, 300), p('a', '2026-12-29', 600, 5, 590), p('b', '2026-12-29', 608, 10, 60, 'suggeriti', 20), p('x', '2026-12-29', 1435, 10, 600, null)];
const regola = (id, g, d = {}) => intera({ id, nome: id, generale: id === 'gen' }, { attiva: true, canali: ['C'], giorni: Array(7).fill(g), ...d });

test('un video conta una volta, col punto più avanti', () => {
  const c = conti(PEZZI, dati, '2026-12-29', 7, 95, 5);
  assert.deepEqual([c.minuti, c.video, c.finiti, c.subito, c.meta, c.attivi], [30, 3, 1, 1, 0, 2]);
  assert.deepEqual(c.vie.map((v) => v.minuti), [10, 10, 0, 0]); assert.equal(c.temi.find((t) => t.id === '').minuti, 20);
  assert.equal(c.perGiorno.get('2026-12-29'), 25); assert.equal(c.canali[0].minuti, 10);
});
test('la mappa delle ore passa la mezzanotte e conta solo la riproduzione', () => {
  const o = conti(PEZZI, dati, '2026-12-29', 7, 95, 5).ore;
  assert.equal(o[1][23], 5); assert.equal(o[2][0], 5); assert.equal(o[1][10], 15); assert.equal(punte(o).da, 10); assert.equal(punte(Array(7).fill(Array(24).fill(0))), null);
});
test('sessioni: pause fino a 5 minuti, minuti in riproduzione', () => {
  const s = diSessione(PEZZI.filter((x) => x.giorno === '2026-12-29'), (x) => x.video, 5);
  assert.deepEqual(s.map((x) => [x.da, x.a, x.minuti]), [[600, 628, 15], [1435, 1445, 10]]);
});
test('ore locali, anche nei fusi di mezz’ora', () => {
  let n = 0; const f = oreLocali((ms) => { n++; const d = new Date(ms + 5.5 * 36e5); return [d.toISOString().slice(0, 10), d.getUTCHours() * 60 + d.getUTCMinutes()]; }), t = Date.UTC(2026, 11, 28, 18, 31, 30) / 1000;
  assert.deepEqual(f(t), ['2026-12-29', 1.5]); f(t + 60); assert.equal(n, 1);
});
test('ogni giorno la regola che valeva allora', () => {
  const A = regola('r', { conLimite: true, limite: 30 }), B = regola('r', { conLimite: true, limite: 60 }), di = versioni([{ id: 'r', dal: '2026-12-27', regola: B }, { id: 'r', dal: '2026-12-24', regola: A }, { id: 'r', dal: '2026-12-29', regola: null }, { id: 'n', dal: '2026-12-28', regola: regola('n', {}) }]);
  assert.deepEqual(di('2026-12-23'), []); assert.equal(di('2026-12-26')[0], A); assert.equal(di('2026-12-27')[0], B); assert.deepEqual(di('2026-12-30').map((r) => r.id), ['n']);
  const minuti = new Map([['r2026-12-26', 29.95], ['r2026-12-27', 40], ['r2026-12-28', 70]]), [o, n] = limiti(minuti, di, [{ regola: 'r', giorno: '2026-12-26', tipo: 'extra', minuti: 9 }], '2026-12-24', 7);
  assert.deepEqual([o.dal, o.al, o.giorni, o.pieni, o.attivi, o.cambi.length, o.cambi[0].g], ['2026-12-24', '2026-12-28', 5, 2, 3, 1, '2026-12-27']);
  assert.deepEqual(o.extra, { volte: 1, minuti: 9 }); assert.deepEqual(o.caselle.map((x) => x.stato), ['niente', 'niente', 'finito', 'guardato', 'finito', 'fuori', 'fuori']); assert.equal(n.giorni, 3);
  assert.deepEqual(differenze(A, B, 'Permessi'), [['Limite', 'massimo 30 min al giorno', 'massimo 1 h al giorno']]);
});
test('si confronta solo la stessa regola nei due periodi', () => {
  const di = versioni([{ id: 'r', dal: '2026-12-01', regola: regola('r', { conLimite: true, limite: 30 }) }]), minuti = new Map([['r2026-12-10', 30], ['r2026-12-16', 30], ['r2026-12-17', 30]]), l = (da, n) => limiti(minuti, di, [], da, n)[0];
  const v = andamento(l('2026-12-15', 7), l('2026-12-08', 7), l('2026-12-08', 14), '2026-12-08', '2026-12-21', 'Permessi'); assert.deepEqual([v.attivi, v.pieni, v.extra], [1, 1, 0]);
  assert.equal(andamento(l('2026-12-02', 7), l('2026-11-25', 7), l('2026-11-25', 14), '2026-11-25', piuGiorni('2026-11-25', 13), 'Permessi'), null);
});
test('una regola si spiega con quello che prevede', () => {
  assert.deepEqual(spiega(regola('r', {}), 'Permessi'), [['Limite', 'nessuno, guardi quando e quanto vuoi']]);
  assert.deepEqual(spiega(regola('r', { tutto: false, fasce: [[1260, 1380]], conPerm: true, peMin: 10, peVolte: 2 }), 'Permessi'), [['Orario', 'solo dalle 21:00 alle 23:00'], ['Permessi', '10 min, fino a 2 volte al giorno, fuori orario']]);
});
