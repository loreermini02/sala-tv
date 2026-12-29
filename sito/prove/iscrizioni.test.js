import test from 'node:test';
import assert from 'node:assert/strict';
import { leggiIscrizioni } from '../src/lib/iscrizioni.js';
import { stessaOra, cittaDi } from '../src/lib/fusi.js';
const A = 'UC' + 'a'.repeat(22), B = 'UC' + 'b'.repeat(22);
test('legge il file di Google, in qualunque lingua', () => {
  assert.deepEqual(leggiIscrizioni(`\uFEFFID canale,URL canale,Titolo canale\r\n${A},http://www.youtube.com/channel/${A},"Uno, due e ""tre"""\r\n${B},http://www.youtube.com/channel/${B},Bi\r\n${A},x,Doppio\r\n`), [{ id: A, nome: 'Uno, due e "tre"' }, { id: B, nome: 'Bi' }]);
  assert.deepEqual(leggiIscrizioni('Channel Id;Channel Title\n' + B + ';Bi'), [{ id: B, nome: 'Bi' }]); assert.deepEqual(leggiIscrizioni('<html>niente</html>'), []); assert.deepEqual(leggiIscrizioni(A + ',,'), [{ id: A, nome: 'Canale senza nome' }]);
});
test('due fusi con la stessa ora non chiedono niente', () => { const t = Date.UTC(2026, 11, 30, 12); assert.equal(stessaOra('Europe/Rome', 'Europe/Paris', t), true); assert.equal(stessaOra('Europe/Rome', 'America/New_York', t), false); assert.equal(cittaDi('America/Port-au-Prince'), 'Port-au-Prince'); });
