import test from 'node:test';
import assert from 'node:assert/strict';
import { segnale, routine, voglia, casa, impronta, temaDi, aMeta } from '../src/lib/gusto.js';
import { impara, scegli } from '../src/lib/scelta.js';
import { mettiInFila } from '../src/lib/testi.js';

const MIN = 60, INT = [{ tema: 'ai', peso: 'automatico' }, { tema: 'storia', peso: 'automatico' }], IMP = { consigli_al_giorno: 5, consigli_per_canale: 2, consigli_canali: 10, consigli_in_tema: 'normale' };
let n = 0;
const v = (d = {}) => ({ id: 'v' + n++, canale: 'c' + n, durata: 15 * MIN, temi: { ai: 80, storia: 20 }, entrato: '2026-12-20T10:00:00Z', ...d });
const fin = (d = {}) => ({ ...v(d), forza: 1, giorni: 1, ...d }), tanti = (q, d) => Array.from({ length: q }, () => fin(d));
const giorni = (t) => (Date.now() - new Date(t)) / 864e5, fa = (g) => new Date(Date.now() - g * 864e5).toISOString();
const G = (s = [], imp) => routine(s, imp, impara(INT, s)), punti = (x, g) => voglia(x, g, 0.8).punti;
// Impronte di prova: base è una direzione, altra un'altra lontana.
const esa = (seme) => '\\x' + Array.from({ length: 384 }, (_, i) => (Math.round(100 * Math.sin((i + 1) * seme)) & 255).toString(16).padStart(2, '0')).join('');

test('senza video finiti la scelta è quella di sempre: conta solo il tema', () => {
  const c = Array.from({ length: 30 }, (_, i) => v({ temi: { ai: 40 + i, storia: 10, cucina: 50 - i }, durata: (i + 1) * 5 * MIN }));
  const senza = scegli(c, impara(INT, []), IMP), con = scegli(c, impara(INT, []), IMP, [], [], G());
  assert.deepEqual(con.map((x) => x.video), senza.map((x) => x.video)); assert.ok(con.every((x) => x.perche === null));
});
test('chi finisce video da 10-20 minuti vede scendere quello di due ore', () => {
  const g = G([10, 12, 14, 15, 16, 18, 20, 13].map((m) => fin({ durata: m * MIN })));
  const corto = voglia(v({ durata: 14 * MIN }), g, 0.6), lungo = voglia(v({ durata: 120 * MIN }), g, 0.95);
  assert.ok(corto.punti > lungo.punti + 0.05); assert.equal(corto.perche.durata, true); assert.equal(lungo.perche, null);
});
test('con uno o due video finiti la durata sposta poco, e non è un perché', () => {
  const g = G([fin()]), x = voglia(v(), g, 0.6); assert.ok(x.punti - punti(v({ durata: 120 * MIN }), g) < 0.12); assert.equal(x.perche, null);
});
test('sale chi somiglia agli ultimi finiti, scende chi somiglia ai lasciati a metà', () => {
  const imp = new Map(), con = (seme, d) => { const x = fin(d); imp.set(x.id, impronta(esa(seme))); return x; };
  const g = G([con(1.3), con(1.3), con(2.9, { forza: -0.5 }), con(2.9, { forza: -0.5 })], imp), a = con(1.3), b = con(2.9), c = con(0.7);
  assert.ok(punti(a, g) > punti(c, g) + 0.1); assert.ok(punti(b, g) < punti(c, g) - 0.1);
  assert.ok(imp.has(voglia(a, g, 0.8).perche.simile)); assert.equal(voglia(b, g, 0.8).perche, null);
  const altroTema = con(1.3, { temi: { cucina: 60, ai: 40 } }); assert.equal(voglia(altroTema, g, 0.8).perche, null);   // parole uguali, temi diversi: non lo si chiama simile
});
test('sale il canale che si finisce spesso, scende quello che si lascia a metà', () => {
  const g = G([...tanti(3, { canale: 'si' }), fin({ canale: 'no', forza: -0.5 }), fin({ canale: 'no', forza: -0.5 })]);
  assert.ok(punti(v({ canale: 'si' }), g) > punti(v({ canale: 'x' }), g)); assert.ok(punti(v({ canale: 'no' }), g) < punti(v({ canale: 'x' }), g));
  assert.equal(voglia(v({ canale: 'si' }), g, 0.8).perche.canale, true);
});
test('la routine: dopo dieci giorni un video finito vale la metà', () => {
  const recente = G([...tanti(6, { temi: { storia: 100 }, giorni: 1 }), ...tanti(6, { temi: { ai: 100 }, giorni: 30 })]);
  assert.ok(temaDi({ temi: { storia: 100 } }, recente) > 2 * temaDi({ temi: { ai: 100 } }, recente));
  const [ai, storia] = impara(INT, [...tanti(6, { temi: { storia: 100 }, giorni: 1 }), ...tanti(6, { temi: { ai: 100 }, giorni: 30 })]); assert.ok(storia.forza > 1.3 && ai.forza < 0.7);
});
test('la routine non fa entrare niente fuori tema e non tocca i posti decisi dai pesi', () => {
  const g = G(tanti(20, { temi: { calcio: 100 }, canale: 'k' }));
  assert.deepEqual(scegli([v({ canale: 'k', temi: { calcio: 90, ai: 10 } })], impara(INT, []), IMP, [], [], g), []);
  const P = [{ tema: 'ai', peso: 'molto', forza: 2 }, { tema: 'storia', peso: 'poco', forza: 0.5 }], c = [...Array.from({ length: 20 }, () => v({ temi: { ai: 90, storia: 10 }, durata: 120 * MIN })), ...Array.from({ length: 20 }, () => v({ temi: { storia: 90, ai: 10 } }))];
  const s = scegli(c, P, { ...IMP, consigli_al_giorno: 10 }, [], [], routine(tanti(20, { temi: { storia: 100 } }), new Map(), P));
  assert.equal(s.filter((x) => x.tema === 'ai').length, 8);
});
test('lasciato a metà solo dopo 14 giorni, e non se si era fermato perché era finito il tempo', () => {
  const x = { punto: 300, guardati: 300, visto: null }, w = v();
  assert.ok(segnale(w, { ...x, ultima: fa(13) }, giorni).forza > 0);
  const s = segnale(w, { ...x, ultima: fa(16) }, giorni); assert.equal(s.forza, -0.5); assert.ok(Math.abs(s.giorni - 2) < 0.01);   // conta da quando è diventato "lasciato"
  assert.ok(segnale(w, { ...x, ultima: fa(16), fermato: fa(16) }, giorni).forza > 0);
  assert.equal(segnale(w, { ...x, ultima: fa(16), fermato: fa(20) }, giorni).forza, -0.5);   // fermato dal tempo una volta, poi ripreso e lasciato
  assert.ok(segnale(w, { punto: 800, guardati: 800, visto: null, ultima: fa(16) }, giorni).forza > 0.5);   // visto quasi tutto
  assert.ok(segnale(w, { punto: 8, guardati: 8, visto: null, ultima: fa(16) }, giorni).forza >= 0);          // aperto per sbaglio
  assert.equal(aMeta({ punto: 300, visto: fa(1) }), false);
});
const home = (g, d = {}) => ({ ...g, fuso: 'Europe/Rome', oggi: '2026-12-30', aperture: ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-30'], visioni: {}, ...d });
test('Home: un video ignorato scende, contando solo i giorni in cui si è aperta la Sala', () => {
  const p = home(G()), nuovo = casa(v({ entrato: '2026-12-30T08:00:00Z' }), p), vecchio = casa(v({ entrato: '2026-12-20T10:00:00Z' }), p);
  assert.ok(Math.abs(vecchio / nuovo - 0.5) < 1e-9);   // quattro giorni aperta: la metà, anche se ne sono passati dieci
  assert.equal(casa(v({ entrato: '2026-12-26T10:00:00Z' }), p), nuovo);   // arrivato mentre si era via
});
test('Home: scende solo quel video, e aprirlo gli ridà il suo posto', () => {
  const g = G(), a = v({ canale: 'k' }), b = v({ canale: 'k', entrato: '2026-12-30T08:00:00Z' }), p = home(g);
  assert.ok(casa(a, p) < casa(b, p)); assert.equal(casa(a, home(g, { visioni: { [a.id]: { ultima: '2026-12-30T07:00:00Z' } } })), casa(b, p));
});
test('Home: prima ciò che si guarda in questo periodo, ma un video aggiunto a mano parte da sopra tutti', () => {
  const oggi = '2026-12-30T08:00:00Z', p = home(G(tanti(8, { temi: { storia: 100 } })));
  const storia = casa(v({ entrato: oggi, temi: { storia: 90, ai: 10 } }), p), calcio = casa(v({ entrato: oggi, temi: { calcio: 100 } }), p), mio = casa(v({ entrato: oggi, origine: 'singolo', temi: { calcio: 100 } }), p);
  assert.ok(mio > storia && storia > calcio && calcio > 0); assert.ok(casa(v({ entrato: oggi, temi: null }), p) > 0);
});
const OGGI = '2026-12-30T08:00:00Z', con = (temi) => v({ entrato: OGGI, temi });
const pesi = (a, b, s = []) => { const i = [{ tema: 'ai', peso: a }, { tema: 'storia', peso: b }]; return home(routine(s, new Map(), impara(i, s))); };
test('Home: la scelta vince sull’abitudine', () => {
  const p = pesi('molto', 'poco', tanti(30, { temi: { storia: 100 }, canale: 'k' }));
  assert.ok(casa(con({ ai: 100 }), p) > 2 * casa(v({ entrato: OGGI, temi: { storia: 100 }, canale: 'k' }), p));   // Poco non sale perché lo si guarda spesso
  const q = pesi('molto', 'automatico', tanti(30, { temi: { storia: 100 }, canale: 'k' }));
  assert.ok(casa(con({ ai: 100 }), q) > casa(v({ entrato: OGGI, temi: { storia: 100 }, canale: 'k' }), q));   // Molto non scende perché lo si guarda poco
  const r = pesi('automatico', 'poco', tanti(30, { temi: { storia: 100 } })); assert.ok(casa(con({ ai: 100 }), r) > casa(con({ storia: 100 }), r));
});
test('Home: tra temi di pari peso, e su Automatico, decide la routine', () => {
  for (const peso of ['molto', 'normale', 'poco', 'automatico']) { const p = pesi(peso, peso, tanti(10, { temi: { storia: 100 } })); assert.ok(casa(con({ storia: 100 }), p) > casa(con({ ai: 100 }), p), peso); }
});
test('Home: un tema scelto da poco viene prima di uno mai scelto, a parità di uso', () => {
  const p = home(G()); assert.ok(casa(con({ ai: 100 }), p) > casa(con({ calcio: 100 }), p)); assert.ok(casa(con({ calcio: 100 }), p) > 0);
});
test('canali cercati: nome uguale, poi chi comincia così, poi gli altri; in ogni gruppo dal più seguito', () => {
  const c = ['Il Post Podcast', 'Geopop Extra', 'geopop', 'Geo & Pop', 'Geopop Shorts', 'Altro'].map((nome) => ({ nome })).concat({ nome: 'Diverso', indirizzo: '@geopop' });
  assert.deepEqual(mettiInFila(c, 'GeoPop').map((x) => x.nome), ['geopop', 'Geo & Pop', 'Diverso', 'Geopop Extra', 'Geopop Shorts', 'Il Post Podcast', 'Altro']);
  assert.deepEqual(mettiInFila([{ nome: 'Caffè Italia' }, { nome: 'Caffe' }], 'caffè').map((x) => x.nome), ['Caffe', 'Caffè Italia']);
});
