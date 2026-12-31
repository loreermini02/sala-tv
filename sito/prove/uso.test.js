// Quanto si guarda ogni tema nella Sala, con video inventati.
import test from 'node:test'; import assert from 'node:assert/strict';
import { fuoriPosto, uso } from '../src/lib/uso.js';
const ora = Date.parse('2026-12-31T12:00:00Z'), fa = (g) => new Date(ora - g * 864e5).toISOString();
test('contano i finiti degli ultimi 30 giorni, un tema per video', () => {
  const video = [], visioni = {}, metti = (id, temi, x, d = {}) => { video.push({ id, temi, ...d }); if (x) visioni[id] = { visto: null, guardati: 600, ...x }; };
  for (let i = 0; i < 15; i++) metti('s' + i, { storia: 70, arte: 20 }, { visto: fa(i) });
  for (let i = 0; i < 4; i++) metti('c' + i, { calcio: 45, storia: 40 }, { visto: fa(29) });
  metti('incerto', { storia: 20, arte: 20 }, { visto: fa(2) }); metti('ignoto', null, null);
  metti('vecchio', { arte: 90 }, { visto: fa(31) }); metti('meta', { arte: 90 }, { visto: null }); metti('corto', { arte: 90 }, { visto: fa(1) }, { formato: 'short' });
  const u = uso(video, visioni, ora);
  assert.deepEqual([u.finiti, u.basta, u.minuti], [20, true, 200]); assert.deepEqual(u.quote, [['storia', .75], ['calcio', .2]]);
  assert.equal(uso(video.slice(0, 19), visioni, ora).basta, false); assert.deepEqual(uso([], {}, ora).quote, []);
});
test('arrivati, a metà e Suggeriti si contano una volta sola', () => {
  const v = (id, d) => ({ id, temi: { ai: 80 }, entrato: fa(3), ...d }), u = uso([v('a'), v('b'), v('c', { entrato: fa(50) }), v('d', { entrato: fa(50) })], { b: { punto: 300, visto: null }, c: { visto: fa(1), guardati: 60 } }, ora, [{ video: 'a', tema: 'ai' }, { video: 'z', tema: 'ai' }, { video: 'z', tema: 'ai' }]);
  assert.deepEqual(u.per.get('ai'), { finiti: 1, minuti: 1, arrivati: 4, meta: 1 });
});
test('il ripiano che non rispecchia quello che si guarda', () => {
  const u = (o, tutti = 40, arrivati = 20) => ({ finiti: tutti, basta: tutti >= 20, per: new Map(Object.entries(o).map(([t, n]) => [t, { finiti: n, arrivati, meta: 0 }])) });
  const R = { ai: 'molto', storia: 'normale', arte: 'normale', spazio: 'poco', chimica: 'automatico', fisica: 'rimossi' }, chi = (x) => [...fuoriPosto(R, x)].map(([t, c]) => [t, c.piu]);   // ai 36%, storia e arte 18%, spazio 9%
  assert.deepEqual(chi(u({ ai: 14, storia: 7, arte: 7, spazio: 3 })), []);                       // come previsto
  assert.deepEqual(chi(u({ ai: 2, storia: 18, arte: 7, spazio: 3 })), [['ai', false], ['storia', true]]);
  assert.deepEqual(chi(u({ ai: 14, storia: 7, arte: 5, spazio: 3, chimica: 20, fisica: 9 })), []);   // Auto e Rimossi non si toccano
  assert.deepEqual(chi(u({ ai: 14, storia: 7, arte: 7, spazio: 8 })), [['spazio', true]]);       // Poco, ma se ne guarda tanto
  assert.deepEqual(chi(u({ ai: 0, storia: 10 }, 19)), []);                                       // troppo pochi video in tutto
  assert.deepEqual(chi(u({ ai: 8, storia: 4, arte: 1, spazio: 1 }, 16 + 4)), [['arte', false]].filter(() => 20 * 2 / 11 >= 3));
  assert.equal(fuoriPosto(R, u({ ai: 1, storia: 7, arte: 7 }, 40, 5)).get('ai').pochi, true);    // ne guarda poco perché ne arrivano pochi
  assert.equal(fuoriPosto(R, u({ ai: 1, storia: 7, arte: 7 })).get('ai').pochi, false);
});
test('un interesse che non c’è più', () => {
  const video = Array.from({ length: 22 }, (_, i) => ({ id: 's' + i, temi: { storia: 80 }, entrato: fa(3) })), visioni = Object.fromEntries(video.map((v) => [v.id, { visto: fa(2), guardati: 60 }])), R = { storia: 'normale', palestra: 'automatico' };
  const di = (n, quando, da = 70, visto = {}) => fuoriPosto(R, uso([...video, ...Array.from({ length: n }, (_, i) => ({ id: 'p' + i, temi: { palestra: 80 }, entrato: fa(quando) }))], { ...visioni, ...visto }, ora), {}, { palestra: da, storia: 70 }).get('palestra')?.via;
  assert.equal(di(8, 40), true); assert.equal(di(7, 40), undefined);                 // ne servono abbastanza
  assert.equal(di(20, 3), undefined); assert.equal(di(20, 80), undefined);           // appena arrivati, o troppo vecchi
  assert.equal(di(8, 40, 20), undefined);                                            // scelto da poco
  assert.equal(di(8, 40, 70, { p1: { visto: fa(45), guardati: 60 } }), undefined);   // uno l'ha finito
  assert.equal(uso([], {}, ora, [{ video: 'a', tema: 'ai', giorno: fa(20) }, { video: 'b', tema: 'ai', giorno: fa(1) }]).lungo.get('ai').arrivati, 1);
});
