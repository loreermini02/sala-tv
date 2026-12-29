import test from 'node:test';
import assert from 'node:assert/strict';
import { impara, daProporre, affinita, scegli } from '../src/lib/scelta.js';
import { videoDa, durata, minuto, iscritti } from '../src/lib/testi.js';

const INT = [{ tema: 'ai', peso: 'automatico' }, { tema: 'storia', peso: 'automatico' }], IMP = { consigli_al_giorno: 5, consigli_per_canale: 2, consigli_in_tema: 'normale' };
const v = (id, canale, temi) => ({ id, canale, temi });

test('fuori tema non entra mai, nemmeno se la lista resta vuota', () => {
  assert.deepEqual(scegli([v('a', 'x', { calcio: 90, ai: 10 })], impara(INT, []), IMP), []);
});
test('due temi scelti si sommano per passare la soglia', () => {
  assert.equal(affinita({ ai: 20, storia: 18 }, INT).somma, 38);
  assert.deepEqual(scegli([v('a', 'x', { ai: 20, storia: 18 })], INT, IMP), [{ video: 'a', tema: 'ai' }]);
});
test('non più di due video per canale e non più di cinque al giorno', () => {
  const tanti = Array.from({ length: 20 }, (_, i) => v('v' + i, 'c' + (i % 4), { ai: 80 }));
  const s = scegli(tanti, INT, IMP), di = (c) => s.filter((x) => tanti.find((y) => y.id === x.video).canale === c).length;
  assert.equal(s.length, 5); for (const c of ['c0', 'c1', 'c2', 'c3']) assert.ok(di(c) <= 2);
  assert.equal(scegli(tanti, INT, IMP, [{ canale: 'c0', tema: 'ai' }, { canale: 'c0', tema: 'ai' }]).length, 3);
});
test('a parità di tema si alternano gli interessi', () => {
  const s = scegli([v('a', '1', { ai: 80 }), v('b', '2', { ai: 80 }), v('c', '3', { storia: 75 })], INT, { ...IMP, consigli_al_giorno: 2 });
  assert.deepEqual(s.map((x) => x.tema).sort(), ['ai', 'storia']);
});
test('impara da ciò che si guarda, senza far sparire un interesse', () => {
  const visti = Array.from({ length: 30 }, () => ({ temi: { ai: 90 }, forza: 1, giorni: 1 })), [ai, storia] = impara(INT, visti);
  assert.ok(ai.forza > 1.9 && storia.forza >= 0.5 && storia.forza < 0.6);
  const [a, b] = impara(INT, []); assert.equal(a.forza, 1); assert.equal(b.forza, 1);
  assert.equal(impara([{ tema: 'ai', peso: 'molto' }], visti)[0].forza, 2);
});
test('«Non mi interessa» abbassa il tema e i segnali vecchi pesano meno', () => {
  const no = (giorni) => impara(INT, Array.from({ length: 10 }, () => ({ temi: { ai: 90 }, forza: -1, giorni })))[0].forza;
  assert.ok(no(0) < 0.6 && no(60) > no(0));
});
test('un tema non scelto si propone dopo tre video finiti di recente', () => {
  const s = (n, giorni = 2) => Array.from({ length: n }, () => ({ temi: { spazio: 70 }, forza: 1, giorni }));
  assert.equal(daProporre(s(2), new Set()), null);
  assert.deepEqual(daProporre(s(3), new Set()), { tema: 'spazio', video: 3 });
  assert.equal(daProporre(s(3), new Set(['spazio'])), null);
  assert.equal(daProporre(s(3, 40), new Set()), null);
});
test('link, durate, iscritti', () => {
  for (const l of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ?t=5', 'https://www.youtube.com/watch?list=x&v=dQw4w9WgXcQ', 'https://youtube.com/live/dQw4w9WgXcQ', 'dQw4w9WgXcQ']) assert.equal(videoDa(l), 'dQw4w9WgXcQ');
  assert.equal(videoDa('https://www.youtube.com/@canale'), null);
  assert.equal(minuto(3723), '1:02:03'); assert.equal(durata(45), '45 s'); assert.equal(durata(600), '10 min');
  assert.equal(iscritti(1), '1 iscritto'); assert.equal(iscritti(null), 'Iscritti nascosti');
});
test('durate vicine all’ora non diventano 60 min', () => { assert.equal(durata(3590), '1 h'); assert.equal(durata(7190), '2 h'); });
