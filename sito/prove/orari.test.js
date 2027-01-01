import test from 'node:test';
import assert from 'node:assert/strict';
import { intera, temaDi, FESTIVI, feste, eccezioneIl, pezzi, regolePer, settimana, piuGiorni, fasceTxt, limiteTxt, giorniTxt, conArt } from '../src/lib/orari.js';
import { conti, tempo, avvisoDi, momenti, extraFinito } from '../src/lib/conti.js';
import { controllo, doppie, insieme, sovrapposte } from '../src/lib/compatibili.js';

const OGGI = '2026-12-28';   // un lunedì
const g = (fasce, limite, d) => ({ attivo: true, tutto: !fasce, fasce: fasce || [[1260, 1320]], conLimite: !!limite, limite: limite || 60, ...d });
const sette = (x) => Array.from({ length: 7 }, (_, i) => typeof x === 'function' ? x(i) : x);
const regola = (id, canali, giorni, d = {}) => intera({ id, generale: id === 'gen', nome: id, colore: 1 }, { canali, giorni, ...d });
const sera = [[1260, 1320]], gen = regola('gen', [], sette(g([[780, 840], [1260, 1320]], 60)));
const ora = (h, m = 0) => h * 60 + m, a = (adesso, regole = [gen], d = {}) => conti({ ora: regole, prima: regole, oggi: OGGI, adesso, ...d });

test('una regola vuota non ha né orari né limiti', () => {
  const k = a(ora(3), [intera({ id: 'gen', generale: true }, { giorni: sette({}) })]);
  assert.equal(k.generale.vede('x'), true); assert.equal(k.generale.tetto, Infinity); assert.equal(k.generale.puoi, Infinity); assert.deepEqual(tempo(k.generale, k.adesso).pezzi, []);
});
test('fuori orario è fermo, e dice quando riapre', () => {
  const k = a(ora(16, 30)); assert.equal(k.generale.chiusa, true); assert.equal(k.riapre(k.generale).riapre, 'Riapre alle 21:00');
  assert.equal(a(ora(22)).riapre(a(ora(22)).generale).riapre, 'Riapre domani alle 13:00');
  assert.equal(a(ora(21)).generale.vede('x'), true); assert.equal(a(ora(22)).generale.vede('x'), false);
});
test('finisce prima il limite o la fascia', () => {
  assert.equal(a(ora(21, 20), [gen], { usati: { gen: 22 * 60 } }).generale.puoi, 38);
  assert.equal(a(ora(21, 50), [gen], { usati: { gen: 22 * 60 } }).generale.puoi, 10);
  const k = a(ora(21, 20), [gen], { usati: { gen: 3600 } }); assert.equal(k.generale.chiusa, true); assert.equal(k.riapre(k.generale).riapre, 'Riapre domani alle 13:00');
});
test('una fascia può passare la mezzanotte', () => {
  const notte = regola('gen', [], sette((i) => g(i === 6 ? [[1380, 1500]] : sera)));   // domenica 23-1
  assert.deepEqual(pezzi([notte], null, OGGI), [[0, 60], [1260, 1320]]); assert.equal(a(ora(0, 30), [notte]).generale.vede('x'), true);
  const dom = conti({ ora: [notte], prima: [notte], oggi: '2026-12-27', adesso: ora(23, 30) }); assert.equal(dom.generale.prosegue, true); assert.equal(dom.generale.puoi, Infinity);
});
test('stringere vale subito, allargare da domani', () => {
  const stretta = regola('gen', [], sette(g(sera, 30))), larga = regola('gen', [], sette(g(null, null)));
  const con = (o, p) => conti({ ora: [o], prima: [p], oggi: OGGI, adesso: ora(21, 10) });
  assert.equal(con(stretta, gen).generale.tetto, 30); assert.equal(con(stretta, gen).daDomani(stretta), false);
  const k = con(larga, gen); assert.equal(k.generale.tetto, 60); assert.deepEqual(k.generale.fasce, [[780, 840], [1260, 1320]]); assert.equal(k.daDomani(larga), true);
});
test('ogni canale segue la sua regola, con minuti suoi', () => {
  const studio = regola('studio', ['A'], sette(g(null, null))), svago = regola('svago', ['B'], sette(g([[1200, 1350]], 30)));
  const k = a(ora(16), [studio, svago, gen], { usati: { svago: 600 } });
  assert.equal(k.diVideo('A', 'x').vede('x'), true); assert.equal(k.diVideo('B', 'x').vede('x'), false); assert.equal(k.riapre(k.diVideo('B', 'x')).breve, 'Dalle 20:00'); assert.equal(k.diVideo('C', 'x').id, 'gen');
  assert.equal(a(ora(20, 10), [studio, svago, gen], { usati: { svago: 600, gen: 3600 } }).diVideo('B').resta, 20);
  assert.deepEqual(k.righe.map((x) => x.r.id), ['studio', 'svago', 'gen']); assert.equal(k.altreAperte, true);
});
test('un canale in due regole lo stesso giorno: vale quella aperta', () => {
  const m = regola('mattina', ['A'], sette(g([[600, 660]], 20))), s = regola('sera', ['A'], sette(g([[1200, 1260]], 40))), l = [m, s, gen];
  assert.equal(a(ora(10, 10), l).diVideo('A').id, 'mattina'); assert.equal(a(ora(20, 10), l).diVideo('A').id, 'sera'); assert.equal(a(ora(15), l).riapre(a(ora(15), l).diVideo('A')).riapre, 'Riapre alle 20:00');
});
test('una regola in pausa lascia i canali a quella generale; il giorno che non copre anche', () => {
  const r = (d) => regola('svago', ['B'], sette((i) => g(null, null, { attivo: i > 0 })), d);
  assert.equal(regolePer([r(), gen], 'B', OGGI)[0].id, 'gen'); assert.equal(regolePer([r(), gen], 'B', piuGiorni(OGGI, 1))[0].id, 'svago'); assert.equal(regolePer([r({ attiva: false }), gen], 'B', piuGiorni(OGGI, 1))[0].id, 'gen');
});
test('una regola nuova più larga aspetta domani, più stretta vale subito', () => {
  const nuova = (giorno) => regola('n', ['A'], sette(giorno)), spenta = (r) => ({ ...r, attiva: false });
  const larga = nuova(g(null, null)), k = conti({ ora: [larga, gen], prima: [spenta(larga), gen], oggi: OGGI, adesso: ora(16) });
  assert.equal(k.diVideo('A').vede('x'), false); assert.equal(k.daDomani(larga), true);
  const mai = nuova(g(null, null, { pausa: true })), k2 = conti({ ora: [mai, gen], prima: [spenta(mai), gen], oggi: OGGI, adesso: ora(21, 10) });
  assert.equal(k2.diVideo('A').vede('x'), false); assert.equal(k2.diVideo('B').vede('x'), true);
});
test('eccezioni e feste', () => {
  const ferie = { id: 'f', nome: 'Ferie', dal: '2026-12-24', al: '2027-01-05', attiva: true, ...g(null, 90) }, r = regola('gen', [], sette(g(sera, 60)), { eccezioni: [ferie, FESTIVI] });
  assert.equal(eccezioneIl(r, OGGI).nome, 'Ferie'); assert.equal(a(ora(9), [r]).generale.tetto, 90); assert.equal(eccezioneIl(r, '2026-12-08').feste, true); assert.equal(eccezioneIl(r, '2026-12-25').nome, 'Ferie');
  assert.equal(eccezioneIl(regola('gen', [], sette({}), { eccezioni: [{ ...ferie, gg: [5, 6] }] }), OGGI), undefined);
  const anno = { ...ferie, ogniAnno: true }; assert.equal(eccezioneIl(regola('gen', [], sette({}), { eccezioni: [anno] }), '2030-01-02').nome, 'Ferie');
  assert.ok(feste(2027).some((f) => f[0] === '2027-03-28' && f[1] === 'Pasqua'));
});
test('Time Extra a minuti: tante volte, con attesa', () => {
  const r = regola('gen', [], sette(g([[1260, 1439]], 60, { conExtra: true, exMin: 15, exVolte: 2, exAttesa: 60 }))), k = (e, h = ora(22, 10)) => a(h, [r], { usati: { gen: 3600 }, extra: { gen: { extra: { usati: 0, visti: [], secondi: 0, inCorso: false, finitoA: null, ...e } } } }).generale;
  assert.equal(k({}).ex.pronto, true); assert.equal(k({}).chiusa, true);
  const su = k({ usati: 1, inCorso: true, secondi: 300 }); assert.equal(su.ex.resta, 10); assert.equal(su.vede('x'), true); assert.equal(su.puoi, 10);
  assert.equal(k({ usati: 1, inCorso: true, secondi: 900 }).vede('x'), false);
  assert.equal(k({ usati: 1, finitoA: ora(22, 5) }).ex.pronto, false); assert.equal(k({ usati: 1, finitoA: ora(22, 5) }, ora(23, 5)).ex.pronto, true); assert.equal(k({ usati: 2, finitoA: ora(22, 5) }, ora(23, 50)).ex.pronto, false);
  assert.equal(a(ora(21, 10), [r]).generale.ex.pronto, false);   // prima della fine non c'è
});
test('permesso a video: quelli già iniziati si riaprono', () => {
  const r = regola('gen', [], sette(g(sera, 60, { conPerm: true, peTipo: 'video', peVideo: 1, peTetto: 20 }))), k = a(ora(22, 10), [r], { extra: { gen: { permesso: { usati: 1, visti: ['uno'], secondi: 60, inCorso: true, finitoA: null } } } }).generale;
  assert.equal(k.vede('uno'), true); assert.equal(k.vede('due'), false); assert.deepEqual(tempo(k, ora(22, 10)).pezzi.map((p) => p.grande), ['1 di 1', '19 min']);
});
test('avvisi: a 15 minuti, poi ogni 5, poi alla fine', () => {
  const A = { attivi: true, prima: 15, ogni: 5, fascia: true, limite: true }, m = (h, u = 0) => { const k = a(h, [gen], { usati: { gen: u * 60 } }); return avvisoDi(k.generale, A, h); };
  assert.deepEqual(momenti(A), [15, 10, 5]); assert.equal(m(ora(21, 20)).m, null); assert.equal(m(ora(21, 45)).m, 15); assert.equal(m(ora(21, 52)).m, 10); assert.equal(m(ora(21, 10), 56).m, 5); assert.equal(m(ora(21, 10), 56).perLimite, true); assert.equal(m(ora(22)).m, 0);
});
test('tempo rimasto', () => {
  const k = a(ora(21, 20), [gen], { usati: { gen: 22 * 60 } }); assert.deepEqual(tempo(k.generale, k.adesso).pezzi.map((p) => [p.grande, p.sotto]), [['38 min', 'rimasti oggi'], ['22:00', 'fine fascia']]);
  const chiusa = a(ora(16)); assert.deepEqual(tempo(chiusa.generale, ora(16), 1260).pezzi.map((p) => p.grande), ['1 h', '21:00']);
});
const nR = (r) => r.nome, nC = (c) => c;
test('le regole incompatibili non si salvano, e si dice perché', () => {
  const svago = regola('Svago', ['A', 'B'], sette(g([[1200, 1350]], 30))), nuova = regola('Weekend', ['A', 'C'], sette((i) => g(sera, 60, { attivo: i > 4 })));
  const no = controllo(nuova, [svago, gen], OGGI, nR, nC); assert.match(no.txt, /^A è già in «Svago» alla stessa ora: sabato e domenica, per esempio sabato 21:00-22:00/); assert.equal(no.rimedio, 'Togli A da «Svago» e salva');
  const dopo = insieme([svago, gen], nuova, no.togli, OGGI); assert.deepEqual(dopo.map((r) => r.canali), [['A', 'C'], ['B'], []]); assert.equal(controllo(nuova, dopo.slice(1), OGGI, nR, nC), null);
  assert.equal(controllo({ ...nuova, canali: ['C'] }, [svago, gen], OGGI, nR, nC), null); assert.equal(controllo({ ...nuova, canali: [] }, [gen], OGGI, nR, nC).txt, 'Scegli almeno un canale.'); assert.equal(controllo({ ...nuova, nome: ' ' }, [gen], OGGI, nR, nC).txt, 'Dai un nome alla regola.');
  assert.equal(doppie(g([[600, 700], [690, 720]])), '10:00-11:40 e 11:30-12:00 si sovrappongono');
  assert.equal(sovrapposte(regola('x', ['A'], sette(g([[1380, 1500]]))), regola('y', ['A'], sette(g([[30, 90]]))), OGGI).f[0], 30);   // la notte prima
});
test('eccezioni con date in comune, passate, o copiate dove non possono stare', () => {
  const e = (id, dal, al, d) => ({ id, nome: id, dal, al, attiva: true, ...g(sera, 30), ...d }), con = (...eccezioni) => ({ ...gen, eccezioni });
  assert.match(controllo(con(e('uno', '2027-01-10', '2027-01-20'), e('due', '2027-01-20', '2027-01-25')), [gen], OGGI, nR, nC).txt, /come il 20 gennaio/);
  assert.match(controllo(con(e('uno', '2026-11-10', '2026-11-20')), [gen], OGGI, nR, nC).txt, /già passate/); assert.equal(controllo(con(e('uno', '2026-11-10', '2026-11-20', { ogniAnno: true })), [gen], OGGI, nR, nC), null);
  const altra = regola('Svago', ['A'], sette(g(sera, 30)), { eccezioni: [e('sua', '2027-01-15', '2027-01-15')] });
  assert.match(controllo(con(e('uno', '2027-01-10', '2027-01-20', { anche: true })), [altra, gen], OGGI, nR, nC).txt, /in «Svago» c’è già «sua»/);
  const l = insieme([regola('Svago', ['A'], sette(g(sera, 30))), gen], con(e('uno', '2027-01-10', '2027-01-20', { anche: true })), [], OGGI); assert.equal(l[0].eccezioni.length, 1); assert.equal(l[1].eccezioni[0].anche, undefined);
});
test('come si scrive', () => {
  assert.equal(settimana(OGGI), 0); assert.equal(fasceTxt([[1260, 1440]]), '21:00-24:00'); assert.equal(limiteTxt(g(sera, 90)), ', 1 h 30 min'); assert.equal(giorniTxt([0, 1, 2, 3, 4]), 'dal lunedì al venerdì'); assert.equal(giorniTxt([5, 6]), 'sabato e domenica'); assert.equal(conArt('da', '2027-01-08'), 'dall’8 gennaio');
});
test('una regola nata oggi dice cosa vale davvero fino a mezzanotte', () => {
  const larga = regola('n', ['A'], sette(g(null, null))), k = conti({ ora: [larga, gen], prima: [{ ...larga, attiva: false }, gen], oggi: OGGI, adesso: ora(16) }), x = k.oggiDi(larga);
  assert.deepEqual(x.fasce, [[780, 840], [1260, 1320]]); assert.equal(x.tetto, 60); assert.equal(x.anche, 'Tutti gli altri canali'); assert.equal(k.oggiDi(gen).anche, '');
});
test('un Time Extra finito si chiude da solo', () => {
  const e = { secondi: 0, video: [], fine: null }, visto = (v) => v === 'a', M = { minuti: 15, video: Infinity }, V = { minuti: Infinity, video: 1 };
  assert.equal(extraFinito({ ...e, secondi: 899, video: ['a'] }, M, visto), false); assert.equal(extraFinito({ ...e, secondi: 900 }, M, visto), true); assert.equal(extraFinito({ ...e, secondi: 900, fine: 'x' }, M, visto), false);
  assert.equal(extraFinito({ ...e, video: ['b'] }, V, visto), false); assert.equal(extraFinito({ ...e, video: ['a'] }, V, visto, 'a'), false); assert.equal(extraFinito({ ...e, video: ['a'] }, V, visto), true); assert.equal(extraFinito(e, null, visto), false);
});
test('da nessun limite a un limite con permesso: vale tutto subito', () => {
  const libera = regola('gen', [], sette({})), nuova = regola('gen', [], sette(g(sera, 60, { conPerm: true, peMin: 15, peVolte: 3, peAttesa: 60 }))), k = conti({ ora: [nuova], prima: [libera], oggi: OGGI, adesso: ora(22, 5) });
  assert.equal(k.generale.ex.pronto, true); assert.equal(k.daDomani(nuova), false);
  const prima = regola('gen', [], sette(g(sera, 60))), k2 = conti({ ora: [nuova], prima: [prima], oggi: OGGI, adesso: ora(22, 5) }); assert.equal(k2.generale.ex.pronto, false); assert.equal(k2.daDomani(nuova), true);
});

// ─── Time Extra e permesso ───
const NIENTE = { usati: 0, visti: [], secondi: 0, inCorso: false, finitoA: null };
test('Time Extra e permesso non si scambiano', () => {
  const r = regola('gen', [], sette(g(sera, 30, { conExtra: true, conPerm: true, peVolte: 1 }))), k = (h, u, extra = {}) => a(h, [r], { usati: { gen: u * 60 }, extra: { gen: extra } }).generale;
  assert.equal(k(ora(18), 0).ex.tipo, 'permesso'); assert.equal(k(ora(18), 0).ex.pronto, true); assert.equal(k(ora(18), 30).ex.pronto, true);   // fuori orario, anche a limite finito
  assert.equal(k(ora(21, 30), 30).ex.tipo, 'extra'); assert.equal(k(ora(21, 30), 30).ex.pronto, true); assert.equal(k(ora(21, 30), 10).ex.tipo, null);
  assert.equal(k(ora(18), 30, { extra: { ...NIENTE, usati: 3 } }).ex.pronto, true); assert.equal(k(ora(21, 30), 30, { permesso: { ...NIENTE, usati: 1 } }).ex.pronto, true); assert.equal(k(ora(18), 0, { permesso: { ...NIENTE, usati: 1 } }).ex.pronto, false);
  const su = k(ora(21, 55), 30, { extra: { ...NIENTE, usati: 1, inCorso: true } }); assert.equal(su.puoi, 5);   // il Time Extra finisce con la fascia
  assert.equal(k(ora(22, 1), 30, { extra: { ...NIENTE, usati: 1, inCorso: true } }).vede('x'), false);
  const solo = (d) => a(ora(18), [regola('gen', [], sette(g(sera, 30, d)))]).generale.ex.conf; assert.equal(solo({ conExtra: true }), null); assert.equal(solo({ conPerm: true, pausa: true }), null);
});
test('le regole di prima: il Time Extra va dove ha senso', () => {
  const con = regola('gen', [], sette(g(sera, 60, { conExtra: true, exMin: 20 }))).giorni[0], senza = regola('gen', [], sette(g(sera, null, { conExtra: true, exMin: 20, exVolte: 2 }))).giorni[0];
  assert.deepEqual([con.conExtra, con.conPerm], [true, false]); assert.deepEqual([senza.conExtra, senza.conPerm, senza.peMin, senza.peVolte], [false, true, 20, 2]);
});
// ─── Regole per tema ───
const tema = (id, temi, giorni, d = {}) => intera({ id, generale: false, nome: id, colore: 2 }, { temi, giorni, ...d });
test('un tema incerto non conta', () => { assert.equal(temaDi({ temi: { calcio: 62, basket: 38 } }), 'calcio'); assert.equal(temaDi({ temi: { calcio: 29, basket: 21 } }), null); assert.equal(temaDi({}), null); });
test('canale e tema: devono permetterlo tutte e due', () => {
  const calcio = tema('calcio', ['calcio'], sette(g(null, 30))), svago = regola('svago', ['A'], sette(g([[1080, 1200]], 60))), l = [calcio, svago, gen], k = (h, usati = {}) => a(h, l, { usati });
  assert.deepEqual(k(ora(18, 10)).diCanale('A', 'calcio').map((c) => c.id), ['svago', 'calcio']); assert.deepEqual(k(ora(18, 10)).diCanale('B', 'calcio').map((c) => c.id), ['gen', 'calcio']); assert.deepEqual(k(ora(18, 10)).diCanale('A').map((c) => c.id), ['svago']);
  assert.equal(k(ora(18, 10)).diVideo('A', 'x', 'calcio').puoi, 30); assert.equal(k(ora(18, 10), { svago: 3000 }).diVideo('A', 'x', 'calcio').puoi, 10);
  const finito = k(ora(18, 10), { calcio: 1800 }), c = finito.diVideo('A', 'x', 'calcio'); assert.equal(c.id, 'calcio'); assert.equal(c.vede('x'), false); assert.equal(finito.diVideo('A', 'x').vede('x'), true);
  assert.equal(finito.riapre(c).riapre, 'Riapre domani alle 18:00');   // domani a mezzanotte il tema riapre, ma il canale solo alle 18
  assert.equal(k(ora(16)).riapre(k(ora(16)).diVideo('A', 'x', 'calcio')).riapre, 'Riapre alle 18:00');
  assert.equal(finito.altreAperte, true); assert.equal(a(ora(16), [calcio, gen]).altreAperte, false);   // da sola una regola per tema non apre niente
  assert.equal(a(ora(16), [calcio, gen]).nome(gen), 'Tutti i canali');
});
test('una regola per tema nuova vale subito, in pausa da domani', () => {
  const nuova = tema('calcio', ['calcio'], sette(g(null, 30))), spenta = { ...nuova, attiva: false }, k = (o, p) => conti({ ora: [o, gen], prima: [p, gen], oggi: OGGI, adesso: ora(21, 10), usati: { calcio: 1800 } });
  assert.equal(k(nuova, spenta).diVideo('B', 'x', 'calcio').vede('x'), false); assert.equal(k(nuova, spenta).daDomani(nuova), false);
  assert.equal(k(spenta, nuova).diVideo('B', 'x', 'calcio').vede('x'), false); assert.equal(k(spenta, nuova).daDomani(spenta), true);
});
test('una regola per tema non si scontra con niente', () => {
  const calcio = tema('calcio', ['calcio'], sette(g(null, 30))), l = [tema('sport', ['calcio', 'tennis'], sette(g(null, 60))), regola('svago', ['A'], sette(g(null, 60))), gen], no = (r) => controllo(r, l, OGGI, nR, nC)?.txt;
  assert.equal(no(calcio), undefined); assert.equal(no({ ...calcio, temi: [] }), 'Scegli almeno un tema.'); assert.match(no(tema('calcio', ['calcio'], sette(g(null, null)))), /non cambia niente/);
});
