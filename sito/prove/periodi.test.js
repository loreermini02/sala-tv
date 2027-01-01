// La Cronologia divisa per giorno, settimana e mese.
import test from 'node:test'; import assert from 'node:assert/strict';
import { estremi, giornoDi, primi, raggruppa } from '../src/lib/periodi.js';
const oggi = '2027-01-01', nomi = (per, ...g) => raggruppa(g.map((d) => ({ d })), per, oggi, (v) => v.d).map((x) => x.nome + ':' + x.video.length);   // venerdì
test('il giorno è quello del fuso della Sala', () => {
  const t = Date.parse('2026-12-31T23:30:00Z'); assert.equal(giornoDi(t, 'Europe/Rome'), '2027-01-01'); assert.equal(giornoDi(t, 'America/New_York'), '2026-12-31');
});
test('per giorno', () => assert.deepEqual(nomi('giorno', oggi, '2026-12-31', '2026-12-30', '2026-12-30', '2026-03-02'), ['Oggi:1', 'Ieri:1', 'Mercoledì 30 dicembre:2', 'Lunedì 2 marzo 2026:1']));
test('per settimana, da lunedì a domenica, anche a cavallo di due mesi', () => assert.deepEqual(nomi('settimana', oggi, '2026-12-28', '2026-12-27', '2026-12-20', '2026-12-10', '2026-12-01', '2025-12-03'),
  ['Questa settimana:2', 'Settimana scorsa:1', 'Dal 14 al 20 dicembre:1', 'Dal 7 al 13 dicembre:1', 'Dal 30 novembre al 6 dicembre:1', 'Dall’1 al 7 dicembre 2025:1']));
test('per mese, con l’anno', () => assert.deepEqual(nomi('mese', oggi, '2026-12-31', '2026-12-01', '2025-12-31'), ['Gennaio 2027:1', 'Dicembre 2026:2', 'Dicembre 2025:1']));
test('il periodo comprende oggi, e due date al contrario valgono lo stesso', () => {
  assert.deepEqual(estremi(7, '', '', oggi), ['2026-12-26', oggi]); assert.equal(estremi(0, '', '', oggi), null);
  assert.deepEqual(estremi('date', '2026-12-20', '2026-12-10', oggi), ['2026-12-10', '2026-12-20']);
});
test('i primi video, col totale di ogni gruppo', () => {
  const l = primi([{ id: 'a', video: [1, 2, 3] }, { id: 'b', video: [4, 5, 6] }, { id: 'c', video: [7] }], 4);
  assert.deepEqual(l.map((g) => [g.id, g.quanti, g.video]), [['a', 3, [1, 2, 3]], ['b', 3, [4]]]);
});
