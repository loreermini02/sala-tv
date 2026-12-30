// Il file di Google, con cronologie inventate.
import test from 'node:test'; import assert from 'node:assert/strict'; import { deflateRawSync } from 'node:zlib';
import { leggiTakeout, soloIscrizioni } from '../src/lib/takeout.js';

const UC = (n) => 'UC' + String(n).padStart(22, 'a'), ID = (n) => 'v' + String(n).padStart(10, '0');
const riga = (n, d = {}) => ({ header: 'YouTube', title: 'Hai guardato ' + ['Alba', 'Mare', 'Neve'][n % 3] + ' ' + n + (n % 2 ? ' di prova' : ' vera'), titleUrl: 'https://www.youtube.com/watch?v=' + ID(n), subtitles: [{ name: 'Canale ' + n % 3, url: 'https://www.youtube.com/channel/' + UC(n % 3) }], time: new Date(Date.UTC(2026, 10, 1 + n, 20)).toISOString(), products: ['YouTube'], ...d });
const CRONO = JSON.stringify([...Array.from({ length: 8 }, (_, n) => riga(n)), riga(90, { details: [{ name: 'Da Programmi pubblicitari Google' }] }), riga(91, { header: 'YouTube Music', titleUrl: 'https://music.youtube.com/watch?v=' + ID(91) }),
  { header: 'YouTube', title: 'Hai visualizzato un post', titleUrl: 'https://www.youtube.com/post/abc', time: '2026-11-03T10:00:00Z' }, riga(92, { subtitles: undefined, title: 'Hai guardato https://www.youtube.com/watch?v=' + ID(92) })]);
const CSV = 'ID canale,URL canale,Titolo canale\n' + UC(1) + ',http://www.youtube.com/channel/' + UC(1) + ',Canale 1\n';
const CERCATE = JSON.stringify([{ header: 'YouTube', title: 'Hai cercato segreto', titleUrl: 'https://www.youtube.com/results?search_query=segreto', time: '2026-11-03T10:00:00Z' }]);
// Uno zip vero, scritto a mano: metà file compressi, metà no.
function zip(nome, file, peso) {
  const pezzi = [], indice = []; let dove = 0;
  Object.entries(file).forEach(([n, testo], k) => {
    const nb = Buffer.from(n), dati = Buffer.from(testo), dentro = k % 2 ? dati : deflateRawSync(dati), t = Buffer.alloc(30), c = Buffer.alloc(46);
    t.writeUInt32LE(0x04034b50); t.writeUInt16LE(k % 2 ? 0 : 8, 8); t.writeUInt16LE(nb.length, 26); t.writeUInt16LE(4, 28);
    c.writeUInt32LE(0x02014b50); c.writeUInt16LE(k % 2 ? 0 : 8, 10); c.writeUInt32LE(dentro.length, 20); c.writeUInt32LE(dati.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(dove, 42);
    pezzi.push(t, nb, Buffer.alloc(4), dentro); indice.push(c, nb); dove += 34 + nb.length + dentro.length;
  });
  const i = Buffer.concat(indice), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(Object.keys(file).length, 10); e.writeUInt32LE(i.length, 12); e.writeUInt32LE(dove, 16);
  const f = new File([...pezzi, i, e], nome); if (peso) Object.defineProperty(f, 'size', { value: peso }); return f;
}
const D = 'Takeout/YouTube e YouTube Music/';
const guaio = (file, quale) => assert.rejects(leggiTakeout(file), (e) => e.guaio === quale);

test('lo zip intero: video, pubblicità, musica e iscrizioni', async () => {
  const r = await leggiTakeout([zip('takeout-1-001.zip', { 'Takeout/archive_browser.html': '<p>https://www.youtube.com/watch', [D + 'cronologia/cronologia ricerche.json']: CERCATE, [D + 'canali/canale.csv']: 'ID canale,Paese\n' + UC(9) + ',IT\n', [D + 'iscrizioni/iscrizioni.csv']: CSV, [D + 'cronologia/cronologia visualizzazioni.json']: CRONO })]);
  assert.equal(r.video.length, 9); assert.equal(r.pubblicita.length, 1); assert.equal(r.musica.length, 1);
  assert.deepEqual(r.iscritti, [{ id: UC(1), nome: 'Canale 1' }]);
  assert.deepEqual({ ...r.video[0], t: 0 }, { id: ID(0), t: 0, titolo: 'Alba 0 vera', canale: UC(0), nome: 'Canale 0' });
  assert.equal(r.video.at(-1).titolo, '');   // il video non c'è più: resta solo quando è stato aperto
  assert.ok(r.video.every((v, i, l) => !i || l[i - 1].t <= v.t));
});
test('il solo file .json, la cartella aperta e più parti insieme', async () => {
  assert.equal((await leggiTakeout([new File([CRONO], 'watch-history.json')])).video.length, 9);
  assert.equal((await leggiTakeout([new File([CERCATE], 'boh.json'), new File([CRONO], '視聴履歴.json')])).video.length, 9);
  assert.equal((await leggiTakeout([zip('t-001.zip', { [D + 'video/a.txt']: 'x' }), zip('t-002.zip', { [D + 'history/watch-history.json']: CRONO })])).video.length, 9);
});
test('le ricerche non si aprono', async () => {
  const f = new File([CERCATE], 'search-history.json'); let letto = false; f.stream = () => { letto = true; return new Blob([CERCATE]).stream(); };
  await guaio([f], 'senza'); assert.equal(letto, false);
});
test('un titolo tradotto in fondo si pulisce lo stesso', async () => {
  const l = Array.from({ length: 6 }, (_, n) => riga(n, { title: ['Alba', 'Mare blu', 'Neve', 'Vento forte', 'Sole', 'Pioggia'][n] + ' angesehen' }));
  assert.deepEqual((await leggiTakeout([new File([JSON.stringify(l)], 'Wiedergabeverlauf.json')])).video.map((v) => v.titolo), ['Alba', 'Mare blu', 'Neve', 'Vento forte', 'Sole', 'Pioggia']);
});
test('i guai si dicono uno per uno', async () => {
  await guaio([new File(['<div class="content-cell">Hai guardato <a href="https://www.youtube.com/watch?v=x">'], 'cronologia.html')], 'html');
  await guaio([zip('t-001.zip', { [D + 'cronologia/cronologia visualizzazioni.html']: '<div class="content-cell">' })], 'html');
  await guaio([zip('t-001.zip', { [D + 'iscrizioni/iscrizioni.csv']: CSV })], 'senza');
  await guaio([zip('t-002.zip', { [D + 'video/a.txt']: 'x' })], 'pezzi');
  await guaio([new File(['[]'], 'cronologia visualizzazioni.json')], 'vuota');
  await guaio([new File([JSON.stringify([riga(1, { details: [{ name: 'x' }] })])], 'watch-history.json')], 'vuota');
  await guaio([new File(['non è uno zip'], 'x.zip')], 'rotto');
  await guaio([new File([CRONO.slice(0, -9)], 'watch-history.json')], 'rotto');
});
test('solo le iscrizioni, dallo zip o dal file', async () => {
  assert.equal((await soloIscrizioni([zip('t.zip', { [D + 'iscrizioni/iscrizioni.csv']: CSV, [D + 'canali/canale.csv']: UC(9) })])).length, 1);
  assert.equal((await soloIscrizioni([new File([UC(4) + '\n' + UC(5) + '\n'], 'elenco.csv')])).length, 2);
  assert.equal((await soloIscrizioni([zip('t.zip', { [D + 'canali/canale.csv']: UC(9) })])).length, 0);
});
