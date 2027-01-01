// L'analisi della cronologia, con abitudini inventate.
import test from 'node:test'; import assert from 'node:assert/strict';
import { abituali, aSettimana, canali, daiVicini, daSala, fatti, mappa, perTema, pesiTemi, poco, posti, prepara, primo, primoPeriodo, siPuo, storia, spesso, tratti } from '../src/lib/abitudini.js';

const alle = (iso, id = iso, d = {}) => ({ id, t: Date.parse(iso), canale: 'a', ...d });
// n video di un tema, uno ogni "ogni" giorni partendo da "da"
const serie = (n, tema, canale = tema, ogni = 1, da = 0) => Array.from({ length: n }, (_, i) => ({ id: canale + tema + i, canale, tema, fa: da + i * ogni, giorno: (i * ogni) % 7, minuto: 1260, t: -i * 864e5 }));

test('giorno e ora sono quelli della Sala, contati dalla fine del file', () => {
  const l = prepara([alle('2026-12-30T23:30:00Z'), alle('2026-12-30T10:00:00Z'), alle('2026-07-01T22:15:00Z'), alle('2025-12-01T10:00:00Z')], 'Europe/Rome');
  assert.deepEqual(l.map((v) => [v.fa, v.giorno, v.minuto]), [[182, 3, 15], [1, 2, 660], [0, 3, 30]]);   // d'estate due ore, d'inverno una; oltre 12 mesi niente
  assert.equal(storia(l), 183);
});
test('riaperto lo stesso giorno conta una volta', () => assert.equal(prepara([alle('2026-12-30T10:00:00Z', 'x'), alle('2026-12-30T18:00:00Z', 'x'), alle('2026-12-29T18:00:00Z', 'x')], 'Europe/Rome').length, 2));
test('i periodi più lunghi del file non si scelgono', () => {
  assert.deepEqual([20, 60, 200].map(primoPeriodo), [30, 91, 364]);
  assert.deepEqual([[30, 5], [91, 30], [91, 31], [364, 91], [364, 92]].map(([p, g]) => siPuo(p, g)), [true, false, true, false, true]);
  assert.ok(poco(serie(20, 'x'))); assert.ok(!poco(serie(60, 'x')));
});
test('i sei fatti', () => {
  const l = Array.from({ length: 28 }, (_, f) => [0, 40].map((m) => ({ id: f + '-' + m, canale: 'a', tema: 'storia', fa: 27 - f, giorno: (f + 3) % 7, minuto: 1265 + m, t: f * 864e5 + (1265 + m) * 6e4 }))).flat();
  const x = Object.fromEntries(fatti(l, 28, 2, (t) => t.toUpperCase()));
  assert.equal(x['Metà dei video li apri'], 'tra le 21 e le 22'); assert.equal(x['L’ultimo del giorno, di solito'], 'verso le 21:45'); assert.equal(x['Nel fine settimana'], 'come negli altri giorni');
  assert.equal(x['Dopo averne aperto uno'], '10 volte su 10 ne apri altri, di solito 2 di fila'); assert.equal(x['Tra le 21 e le 22 guardi soprattutto'], 'STORIA');
  assert.equal(mappa(l)[3][21], 8); assert.deepEqual(fatti([], 28, 2), []);
});
test('i temi: 3% entra, tra 1 e 3 aspetta, sotto l’1% non si vede e non conta', () => {
  const l = [...serie(150, 'storia'), ...serie(6, 'calcio'), ...serie(4, 'cucina'), ...serie(1, 'scacchi'), ...serie(39, '')], { piccoli, quota } = pesiTemi(l);
  assert.deepEqual([...piccoli], ['scacchi']); assert.equal(quota.get('calcio'), 6 / 199);
  assert.deepEqual(daSala(quota, []), { storia: 'automatico', calcio: 'automatico', cucina: 'altri' });
  assert.deepEqual(daSala(quota, [{ tema: 'cucina', stato: 'spento', peso: 'molto' }, { tema: 'storia', stato: 'rimosso', peso: 'poco' }, { tema: 'arte', stato: 'acceso', peso: 'normale' }, { tema: 'calcio', stato: 'rifiutato', peso: 'automatico' }]),
    { calcio: 'automatico', cucina: 'molto', arte: 'normale' });
  assert.equal(perTema(l)[0][1], 150 / 200);
});
test('i canali seguono i ripiani, e gli sporadici restano fuori', () => {
  const l = [...serie(20, 'storia', 'A', 14), ...serie(40, 'calcio', 'B', 7), ...serie(6, 'cucina', 'C', 40), ...serie(30, 'arte', 'D', 5, 100), ...serie(30, '', 'E', 7), ...Array.from({ length: 9 }, (_, k) => serie(50, 'calcio', 'X' + k, 7)).flat()];
  const di = (r) => Object.fromEntries(canali(l, 364, r).map((c) => [c.id, c]));
  let x = di({ storia: 'automatico', calcio: 'automatico', cucina: 'automatico', arte: 'molto' });
  assert.ok(x.A.si && x.B.si); assert.ok(!x.C.si, 'sei settimane su 52'); assert.ok(!x.D.si, 'non aperto da più di tre mesi'); assert.ok(x.E.nonso && !x.E.si);
  assert.ok(di({ cucina: 'molto' }).C.si, 'su Molto ne bastano cinque'); assert.ok(!di({ storia: 'altri' }).A.si); assert.ok(!di({ calcio: 'rimossi' }).B.si);
  assert.equal(canali(l, 364, { storia: 'molto', calcio: 'poco' })[0].id, 'A');
  assert.ok(canali(l, 364, {}, false).find((c) => c.id === 'E').si, 'finché i temi non si sanno stanno tutti insieme');
});
test('i canali aperti una tantum si scartano prima di sapere di cosa parlano', () => {
  const tanti = Array.from({ length: 12 }, (_, i) => serie(20, 'storia', 'S' + i, 7)).flat(), l = [...tanti, ...serie(5, 'calcio', 'mezzo', 7), ...serie(1, 'calcio', 'una'), ...serie(20, 'calcio', 'vecchio', 7, 120)], si = abituali(l, 364);
  assert.deepEqual(['S0', 'mezzo', 'una', 'vecchio'].map((c) => si.has(c)), [true, true, false, false]);
  for (const p of [30, 91, 364]) for (const r of ['molto', 'normale', 'poco']) for (const c of canali(l.filter((v) => v.fa < p), p, { storia: r, calcio: r })) if (c.abituale) assert.ok(si.has(c.id), 'chi si può proporre resta sempre: ' + c.id + ' ' + p + ' ' + r);
});
test('chi guarda solo canali sparsi li tiene tutti', () => assert.equal(abituali(Array.from({ length: 30 }, (_, i) => serie(1, 'storia', 'X' + i)).flat(), 364).size, 30));
test('chi guarda poco vede lo stesso qualche canale', () => assert.deepEqual(canali([...serie(3, 'storia', 'A', 20), ...serie(1, 'storia', 'B')], 364, { storia: 'automatico' }).map((c) => c.si), [true, false]));
test('i video suggeriti a settimana, in parole', () => {
  const uno = posti(5, ['molto', 'normale', 'automatico', 'poco']);
  assert.equal(aSettimana('molto', uno), 'Fino a 16 video suggeriti a settimana per tema'); assert.equal(aSettimana('automatico', uno), 'Da 4 a 16 video suggeriti a settimana per tema');
  assert.equal(aSettimana('poco', posti(1, Array(20).fill('molto'))), 'Meno di 1 video suggerito a settimana per tema');
});
test('un video incerto prende il tema dei vicini solo se sono d’accordo e ci aveva già pensato', () => {
  const v = (x, y) => Float32Array.from([x, y]), sicuri = [...Array.from({ length: 12 }, () => ({ impronta: v(1, 0), temi: { storia: 90, arte: 10 } })), ...Array.from({ length: 12 }, () => ({ impronta: v(0, 1), temi: { calcio: 100 } }))];
  assert.equal(daiVicini({ impronta: v(0.9, 0.1), temi: { arte: 25, storia: 20, calcio: 15 } }, sicuri), 'storia');
  assert.equal(daiVicini({ impronta: v(0.1, 0.9), temi: { arte: 25, storia: 20 } }, sicuri), '');
  assert.equal(daiVicini({ impronta: v(1, 0), temi: { arte: 25 } }, []), '');
  assert.equal(primo({ storia: 29, arte: 20 }), ''); assert.equal(primo({ storia: 31, arte: 20 }), 'storia');
});

test('quanti video per volta: mesi sull’anno, settimane sui periodi corti', () => {
  assert.deepEqual(tratti([{ fa: 0 }, { fa: 3 }, { fa: 364 }], 365), [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]);
  assert.deepEqual(tratti([{ fa: 0 }, { fa: 29 }], 30), [1, 0, 0, 0, 1]);
  assert.equal(tratti([{ fa: 0.5 }], 1).length, 1);
  assert.equal(spesso(52, 52), 'Ogni settimana'); assert.equal(spesso(26, 52), 'Una settimana sì e una no'); assert.equal(spesso(2, 52), 'Meno di una volta al mese');
});
