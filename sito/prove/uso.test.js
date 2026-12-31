// Quanto si guarda ogni tema nella Sala, con video inventati.
import test from 'node:test'; import assert from 'node:assert/strict';
import { uso } from '../src/lib/uso.js';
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
