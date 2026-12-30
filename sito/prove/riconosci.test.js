// Il riconoscimento dei temi senza il modello: le somiglianze sono finte, quindi contano solo parole, nomi e categoria.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { percentuali, testi } from '../src/lib/riconosci.js';
import misure from '../src/lib/misure.js';
import nomi from '../src/lib/nomi.js';
import { readFileSync } from 'node:fs';
const vettori = JSON.parse(readFileSync(new URL('../src/lib/vettori.json', import.meta.url)));

const TEMI = Object.keys(misure.media), piatte = { video: TEMI.map((t) => misure.media[t]) };
const primo = (v) => { const q = percentuali({ descrizione: '', titoli: [], ...v }, TEMI, piatte), i = q.indexOf(Math.max(...q)); return { tema: TEMI[i], q: q[i], somma: q.reduce((a, b) => a + b) }; };

test('le percentuali sono intere e sommano a cento', () => {
  for (const titolo of ['', 'Minecraft', 'Как это работает', 'Una pizza da Trump']) assert.equal(primo({ titolo }).somma, 100);
});
test('un nome noto nel titolo basta a capire il tema, senza accenti né maiuscole', () => {
  const da = (titolo) => { const q = percentuali({ titolo, descrizione: '', titoli: [titolo] }, TEMI, piatte); return TEMI[q.indexOf(Math.max(...q))]; };
  assert.equal(da('MINECRAFT ma ogni ora è più difficile'), 'videogiochi'); assert.equal(da('La migliore pizza di Napoli'), 'cucina'); assert.equal(da('iPhone 17, due mesi dopo'), 'computer-e-smartphone');
});
test('contano parole intere: "gta" non sta dentro "fagtato"', () => assert.notEqual(primo({ titolo: 'fagtato' }).q, primo({ titolo: 'gta' }).q));
test('le parole chiave e la categoria aiutano quando il titolo non dice niente', () => {
  const muto = primo({ titolo: 'Non ci credevo nemmeno io' }), detto = primo({ titolo: 'Non ci credevo nemmeno io', categoria: 2, parole_chiave: ['ferrari', 'supercar'] });
  assert.ok(muto.q < 5); assert.equal(detto.tema, 'auto-e-moto'); assert.ok(detto.q >= 20);   // da soli, senza il modello
});
test('una categoria larga non decide da sola', () => assert.ok(primo({ titolo: 'Ecco la risposta', categoria: 27 }).q < 30));
test('categoria sconosciuta o vuota: non cambia niente', () => assert.deepEqual([0, null, undefined, 99].map((categoria) => primo({ titolo: 'Ciao', categoria }).q), Array(4).fill(primo({ titolo: 'Ciao' }).q)));
test('al modello non arrivano link, contatti, nome del canale e parole vuote', () => {
  const t = testi({ titolo: 'Il ponte', descrizione: 'Come sta su\nhttps://x.it\nscrivimi a@b.it', parole_chiave: ['shorts', 'Canale Mio', 'canalemio', 'ponte', 'camera phone', 'acciaio'], nome: 'Canale Mio', titoli: ['A', 'B', 'C', 'D', 'E', 'F'] });
  assert.deepEqual(t, { video: 'Il ponte. ponte, acciaio. Come sta su', parole: 'ponte, acciaio', canale: 'A. B. C. D. E' });
  assert.deepEqual(testi({ titolo: 'Solo titolo', descrizione: null, parole_chiave: null }), { video: 'Solo titolo. ', parole: '', canale: '' });
});
test('ogni nome sta sotto un tema che esiste, scritto come lo si cerca', () => {
  for (const [t, l] of Object.entries(nomi)) { assert.ok(t in misure.media, t); assert.equal(new Set(l).size, l.length, t); for (const n of l) assert.match(n, /^[a-z0-9]+( [a-z0-9]+)*$/, n); }
  for (const t of TEMI) assert.ok(t in misure.mediaTitoli && t in misure.mediaParole, t);
});
test('ogni tema delle tabelle ha il suo vettore e le sue medie', () => {
  const sql = readFileSync(new URL('../../supabase/parti/2-temi.sql', import.meta.url), 'utf8'), temi = [...sql.matchAll(/^\s*\('([a-z0-9-]+)', '/gm)].map((m) => m[1]).sort();
  assert.equal(temi.length, 66); assert.deepEqual(Object.keys(vettori.temi).sort(), temi); assert.deepEqual([...TEMI].sort(), temi);
  for (const x of [vettori.centro, ...Object.values(vettori.temi)]) assert.ok(x.length === 384 && x.every(Number.isFinite));
});
