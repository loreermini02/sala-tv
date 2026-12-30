import test from 'node:test';
import assert from 'node:assert/strict';
import { impara, daProporre, daCambiare, affinita, scegli } from '../src/lib/scelta.js';
import { videoDa, durata, minuto, iscritti, conSottotitoli } from '../src/lib/testi.js';

const INT = [{ tema: 'ai', peso: 'automatico' }, { tema: 'storia', peso: 'automatico' }], IMP = { consigli_al_giorno: 5, consigli_per_canale: 2, consigli_canali: 10, consigli_in_tema: 'normale' };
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
test('non più canali diversi di quanti se ne vogliono', () => {
  const tanti = Array.from({ length: 20 }, (_, i) => v('v' + i, 'c' + i % 10, { ai: 80 })), s = scegli(tanti, INT, { ...IMP, consigli_canali: 2 });
  assert.equal(s.length, 4); assert.equal(new Set(s.map((x) => tanti.find((y) => y.id === x.video).canale)).size, 2);
});
test('a parità di tema si alternano gli interessi', () => {
  const s = scegli([v('a', '1', { ai: 80 }), v('b', '2', { ai: 80 }), v('c', '3', { storia: 75 })], INT, { ...IMP, consigli_al_giorno: 2 });
  assert.deepEqual(s.map((x) => x.tema).sort(), ['ai', 'storia']);
});
test('impara da ciò che si guarda, senza far sparire un interesse', () => {
  const visti = Array.from({ length: 30 }, () => ({ temi: { ai: 90 }, forza: 1, giorni: 1 })), [ai, storia] = impara(INT, visti);
  assert.ok(ai.forza > 1.7 && storia.forza >= 0.5 && storia.forza < 0.6);
  const [a, b] = impara(INT, []); assert.equal(a.forza, 1); assert.equal(b.forza, 1);
});
test('un peso scelto a mano resta quello, gli altri continuano a imparare', () => {
  const tre = [{ tema: 'ai', peso: 'poco' }, { tema: 'storia', peso: 'automatico' }, { tema: 'cucina', peso: 'molto' }], visti = Array.from({ length: 20 }, () => ({ temi: { storia: 90 }, forza: 1, giorni: 1 }));
  assert.deepEqual(impara(tre, []).map((i) => i.forza), [0.5, 1, 2]);
  const [ai, storia, cucina] = impara(tre, visti); assert.equal(ai.forza, 0.5); assert.equal(cucina.forza, 2); assert.equal(storia.forza, 2);
});
test('chi guarda proprio quello che i pesi dicono non sposta niente', () => {
  const s = (tema, n) => Array.from({ length: n }, () => ({ temi: { [tema]: 100 }, forza: 1, giorni: 3 }));
  const [, storia] = impara([{ tema: 'ai', peso: 'molto' }, { tema: 'storia', peso: 'automatico' }], [...s('ai', 20), ...s('storia', 10)]);
  assert.ok(Math.abs(storia.forza - 1) < 0.01);
});
const P = [['ai', 'molto'], ['economia', 'normale'], ['cucina', 'poco']].map(([tema, peso]) => ({ tema, peso })), temi = ['ai', 'economia', 'cucina'];
const giorno = (quanti, prima = [], int = P) => { const d = Object.keys(int).flatMap((k) => Array.from({ length: 20 }, (_, i) => v(int[k].tema + i, int[k].tema + i, { [int[k].tema]: 50 + i }))); return scegli(d, impara(int, []), { ...IMP, consigli_al_giorno: quanti, consigli_canali: 20 }, [], prima); };
const conta = (l, t = temi) => t.map((x) => l.filter((y) => y.tema === x).length);
test('i posti si dividono in proporzione ai pesi', () => {
  assert.deepEqual(conta(giorno(10)), [6, 3, 1]); assert.deepEqual(conta(giorno(20)), [11, 6, 3]);
});
test('con pochi posti anche chi pesa poco ha il suo turno', () => {
  const otto = [['a', 'molto'], ['b', 'molto'], ['c', 'normale'], ['d', 'normale'], ['e', 'normale'], ['f', 'normale'], ['g', 'poco'], ['h', 'poco']].map(([tema, peso]) => ({ tema, peso }));
  let giorni = [], tutti = [];
  for (let g = 0; g < 36; g++) { const oggi = giorno(5, giorni.slice(-7).flat(), otto); assert.equal(oggi.length, 5); giorni.push(oggi); tutti.push(...oggi); }
  const c = conta(tutti, [...'abcdefgh']);   // 180 posti: il giusto è 40, 40, 20, 20, 20, 20, 10, 10
  [40, 40, 20, 20, 20, 20, 10, 10].forEach((n, k) => assert.ok(Math.abs(c[k] - n) <= 3, c.join(' ')));
});
test('un interesse appena acceso non si prende tutta la giornata', () => {
  assert.ok(conta(giorno(5, Array.from({ length: 35 }, (_, i) => ({ tema: i % 3 ? 'ai' : 'cucina' }))))[1] <= 3);
});
test('i posti senza video adatti vanno agli altri, mai fuori tema', () => {
  const s = scegli([...Array.from({ length: 9 }, (_, i) => v('e' + i, 'e' + i, { economia: 80 })), v('a', 'a', { ai: 80 }), v('z', 'z', { calcio: 99 })], impara(P, []), IMP);
  assert.deepEqual(conta(s), [1, 4, 0]);
});
test('propone di cambiare un peso solo se la tendenza è chiara', () => {
  const s = (tema, n, giorni = 5) => Array.from({ length: n }, () => ({ temi: { [tema]: 90 }, forza: 1, giorni })), da = (g) => P.map((i) => ({ ...i, daGiorni: g })), otto = { ai: { quanti: 40, finiti: 0 }, economia: { quanti: 20, finiti: 4 }, cucina: { quanti: 10, finiti: 8 } };
  assert.equal(daCambiare(da(30), [...s('ai', 12), ...s('economia', 6), ...s('cucina', 3)], otto), null);   // come previsto
  const su = daCambiare(da(30), [...s('ai', 8), ...s('economia', 14), ...s('cucina', 2)], otto); assert.deepEqual([su.tema, su.da, su.a, su.piu, su.finiti], ['economia', 'normale', 'molto', true, 14]);
  assert.equal(daCambiare(da(30), [...s('ai', 8), ...s('economia', 4), ...s('cucina', 8)], otto), null);   // chi ha messo Poco ha già deciso: non gli si propone di alzarlo
  const giu = daCambiare(da(30), [...s('ai', 1), ...s('economia', 8), ...s('cucina', 4)], { ...otto, ai: { quanti: 40, finiti: 1 } }); assert.deepEqual([giu.tema, giu.da, giu.piu, giu.proposti, giu.finiti], ['ai', 'molto', false, 40, 1]);
  assert.equal(daCambiare(da(10), [...s('ai', 1), ...s('economia', 8), ...s('cucina', 4)], otto), null);   // scelto da poco
  assert.equal(daCambiare(da(30), s('cucina', 9), otto), null);                                            // troppo pochi video
  assert.equal(daCambiare(da(30), s('cucina', 40, 25), otto), null);                                       // roba vecchia
  assert.equal(daCambiare(da(30).map((i) => ({ ...i, peso: 'automatico' })), s('cucina', 40), otto), null); // su Automatico ci pensa da sola
  assert.notEqual(daCambiare(da(30), [...s('economia', 8), ...s('cucina', 4)], {})?.tema, 'ai');                // non l'ha guardata perché non c'era niente da proporre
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

test('sottotitoli solo nei video in lingua straniera, e solo se accesi', () => {
  const su = { sottotitoli: true, sottotitoli_lingua: 'it' }, giu = { ...su, sottotitoli: false };
  assert.deepEqual(['it', 'en', 'altra', null, undefined, ''].map((l) => conSottotitoli(l, su)), [false, true, true, false, false, false]);
  assert.deepEqual(['it', 'en', null].map((l) => conSottotitoli(l, giu)), [false, false, false]);
  assert.equal(conSottotitoli('it', { ...su, sottotitoli_lingua: 'en' }), true);
});
