// Conti della pagina Statistiche. Funzioni pure: partono dai pezzi guardati, uno per ogni volta che un video è andato avanti senza fermarsi.
// pezzo: { video, giorno: 'AAAA-MM-GG', da, a (minuti da mezzanotte; a può superare 1440), m (minuti in riproduzione), punto (secondo raggiunto), via }
// dati: Map(video, { titolo, canale, nome, tema, durata }); tema e durata possono mancare
import { GIORNI, fasceTxt, giornoDi, limiteDi, ore, piuGiorni, settimana } from './orari.js';
import { sessioni } from './sessioni.js';
export const PERIODI = [[7, '7 giorni'], [30, '30 giorni'], [364, '12 mesi']], SUBITO = 10, POCHI = 8;
export const VIE = [['canale', 'Canali che segui'], ['suggeriti', 'Suggeriti'], ['ricerca', 'Ricerca'], ['playlist', 'Playlist']];
export const LUNGHEZZE = [['Fino a 10 min', 0, 600], ['10-20 min', 600, 1200], ['20-40 min', 1200, 2400], ['Oltre 40 min', 2400, Infinity]];
const somma = (l, f) => l.reduce((n, x) => n + f(x), 0), lungo = (p) => p.m;
const gruppi = (l, k) => { const m = new Map(); for (const x of l) { const c = k(x); m.has(c) ? m.get(c).push(x) : m.set(c, [x]); } return m; };
export const diSessione = (pezzi, titolo, pausa) => sessioni([...pezzi].sort((x, y) => x.da - y.da).map((p) => [p.da, p.a, titolo(p), p.m]), pausa, 0);

// Da un istante in secondi a [giorno, minuti da mezzanotte]. L'orologio è lento e i pezzi sono tanti: si chiede una volta per ogni quarto d'ora, perché i fusi si spostano di quarti d'ora.
export function oreLocali(orologio) {
  const memoria = new Map();
  return (s) => { const q = Math.floor(s / 900); let x = memoria.get(q); if (!x) memoria.set(q, x = orologio(q * 9e5)); return [x[0], x[1] + (s - q * 900) / 60]; };
}
// Le regole che valevano un giorno, dalla storia di tutte: [{ id, dal, regola }], regola vuota se da quel giorno non c'è più.
export function versioni(storia) {
  const di = gruppi([...storia].sort((a, b) => (a.dal < b.dal ? -1 : 1)), (x) => x.id), memoria = new Map();
  return (g) => { if (!memoria.has(g)) memoria.set(g, [...di.values()].map((l) => l.findLast((x) => x.dal <= g)?.regola).filter(Boolean)); return memoria.get(g); };
}

export function conti(pezzi, dati, fine, giorni, soglia, pausa) {
  const inizio = piuGiorni(fine, 1 - giorni), l = pezzi.filter((p) => p.giorno >= inizio && p.giorno <= fine), minuti = somma(l, lungo), perGiorno = gruppi(l, (p) => p.giorno);
  // Ogni video conta una volta: vale il punto più avanti raggiunto nel periodo.
  const video = [...gruppi(l, (p) => p.video)].map(([id, x]) => {
    const d = dati.get(id), q = d.durata ? Math.min(100, Math.max(...x.map((p) => p.punto)) * 100 / d.durata) : null;
    return { id, ...d, minuti: somma(x, lungo), q, via: x[0].via, esito: q === null ? '' : q >= soglia ? 'finito' : q < SUBITO ? 'subito' : 'meta' };
  });
  const finiti = (x) => x.filter((v) => v.esito === 'finito').length, riga = (nome, x, id = nome) => ({ id, nome, minuti: somma(x, (v) => v.minuti), video: x.length, finiti: finiti(x) });
  const classifica = (k, nome) => [...gruppi(video, k)].map(([id, x]) => riga(nome(x[0], id), x, id)).sort((a, b) => b.minuti - a.minuti);
  const ses = [...perGiorno.values()].flatMap((x) => diSessione(x, (p) => p.video, pausa));
  const ore = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const p of l) for (let m = p.da; m < p.a;) { const h = Math.floor(m / 60), stop = Math.min(p.a, (h + 1) * 60); ore[(settimana(p.giorno) + (h > 23 ? 1 : 0)) % 7][h % 24] += (stop - m) * p.m / (p.a - p.da); m = stop; }
  const lasciati = video.filter((v) => v.esito && v.esito !== 'finito').map((v) => v.q).sort((a, b) => a - b), dove = Array(10).fill(0); for (const q of lasciati) dove[Math.min(9, Math.floor(q / 10))]++;
  return {
    inizio, fine, giorni, minuti, perGiorno: new Map([...perGiorno].map(([g, x]) => [g, somma(x, lungo)])), video: video.length, finiti: finiti(video), meta: video.filter((v) => v.esito === 'meta').length, subito: video.filter((v) => v.esito === 'subito').length,
    sessioni: ses.length, media: ses.length ? somma(ses, (s) => s.minuti) / ses.length : 0, massima: Math.max(0, ...ses.map((s) => s.minuti)), attivi: perGiorno.size, ore, dove, meta50: lasciati[Math.floor(lasciati.length / 2)] ?? null,
    temi: classifica((v) => v.tema || '', (v) => v.tema || ''), canali: classifica((v) => v.canale, (v) => v.nome),
    vie: VIE.map(([k, n]) => riga(n, video.filter((v) => v.via === k), k)), lunghezze: LUNGHEZZE.map(([n, a, b]) => riga(n, video.filter((v) => v.durata >= a && v.durata < b)))
  };
}
// Le due ore di fila in cui si guarda di più, e il giorno della settimana più pieno.
export function punte(ore) {
  const h = Array(24).fill(0), tot = somma(ore.flat(), (x) => x); if (!tot) return null;
  ore.forEach((r) => r.forEach((n, i) => { h[i] += n; }));
  let da = 0; for (let i = 0; i < 24; i++) if (h[i] + h[(i + 1) % 24] >= h[da] + h[(da + 1) % 24]) da = i;
  const gg = ore.map((r) => somma(r, (x) => x));
  return { da, a: (da + 2) % 24, parte: (h[da] + h[(da + 1) % 24]) / tot, giorno: gg.indexOf(Math.max(...gg)) };
}

// Come va ogni regola, qualunque combinazione abbia: orario, limite, Time Extra (a limite finito), permesso (fuori orario).
// minuti: Map(regola + giorno, minuti contati in quel limite), come li segna la Sala: Time Extra e permessi non ci sono.
// richieste: { regola, giorno, tipo: 'extra' | 'permesso', minuti }.
// regoleDi(giorno): le regole che valevano quel giorno. Una regola cambiata conta ogni giorno com'era allora, una eliminata fino a quando c'era, una nuova da quando c'è.
export const conFasce = (d) => !d.tutto, conPermessi = (d) => conFasce(d) && !!d.conPerm, conExtra = (d) => limiteDi(d) < Infinity && !!d.conExtra;
const vale = (r, i) => r.generale || r.attiva && r.giorni[i].attivo;
const volto = (r) => JSON.stringify([r.attiva, r.canali, r.temi, r.giorni, r.eccezioni]);
export function limiti(minuti, regoleDi, richieste, inizio, giorni) {
  const fine = piuGiorni(inizio, giorni - 1), date = Array.from({ length: giorni }, (_, i) => piuGiorni(inizio, i)), tutte = new Map();
  for (const g of date) for (const r of regoleDi(g)) tutte.set(r.id, r);
  return [...tutte].map(([id, regola]) => {
    const o = { id, regola, dal: '', al: '', cambi: [], giorni: 0, conLimite: 0, usato: 0, pieni: 0, attivi: 0, extraSi: false, permessoSi: false, finiti: [], caselle: [] }; let prima = null;
    for (const g of date) {
      const r = regoleDi(g).find((x) => x.id === id); if (!r) { o.caselle.push({ g, m: 0, stato: 'fuori', assente: true }); continue; }
      const cambiata = !!prima && r !== prima && volto(r) !== volto(prima); if (cambiata) o.cambi.push({ g, prima, poi: r });
      prima = r; o.dal ||= g; o.al = g;
      const d = giornoDi(r, g), lim = limiteDi(d); if (d.pausa || !vale(r, settimana(g))) { o.caselle.push({ g, m: 0, stato: 'fuori', cambiata }); continue; }
      const usati = minuti.get(id + g) || 0, m = usati > lim - .1 ? lim : usati, chieste = richieste.filter((e) => e.regola === id && e.giorno === g);
      o.caselle.push({ g, m, cambiata, stato: m >= lim ? 'finito' : m || chieste.length ? 'guardato' : 'niente', extra: chieste.filter((e) => e.tipo === 'extra').length, permessi: chieste.filter((e) => e.tipo === 'permesso').length });
      o.giorni++; o.usato += m; if (m || chieste.length) o.attivi++; if (conExtra(d)) o.extraSi = true; if (conPermessi(d)) o.permessoSi = true;
      if (lim < Infinity) { o.conLimite++; if (m >= lim) { o.pieni++; o.finiti.push(g); } }
    }
    const di = (tipo) => { const l = richieste.filter((e) => e.regola === id && e.tipo === tipo && e.giorno >= inizio && e.giorno <= fine); return { volte: l.length, minuti: somma(l, (e) => e.minuti) }; };
    return { ...o, media: o.giorni ? o.usato / o.giorni : 0, extra: di('extra'), permesso: di('permesso') };
  });
}
const fasce = (d) => d.fasce.map((f) => fasceTxt([f]).replace(/(.*)-(.*)/, 'dalle $1 alle $2')).join(' e '), pezzo = (d, k, tetto = '') => (d[k + 'Tipo'] === 'video' ? d[k + 'Video'] + ' video' + tetto : ore(d[k + 'Min'])) + (d[k + 'Volte'] > 1 ? ', fino a ' + d[k + 'Volte'] + ' volte' : ', una volta') + ' al giorno, ' + (k === 'ex' ? 'a limite finito' : 'fuori orario');
// Com'è andata una regola rispetto al periodo prima. o: questo periodo, p: quello prima, t: i due insieme, che cominciano in `da` e finiscono in `a`.
// Ogni voce è la differenza, 'cambiata' se quella parte della regola nel frattempo è cambiata, null se non si può confrontare.
export function andamento(o, p, t, da, a, permessi) {
  if (!p?.giorni || !o.giorni || t.dal !== da || t.al !== a) return null;
  const diverse = new Set(t.cambi.flatMap((x) => differenze(x.prima, x.poi, permessi).map(([k]) => k))), altra = diverse.has(ALTRO) || diverse.has('Stato');
  // I conti dei giorni si confrontano solo se i giorni in cui la regola valeva sono quasi gli stessi.
  const simili = (x, y) => Math.abs(x - y) <= Math.max(x, y) * .15, voce = (cambia, ok, d) => (altra || cambia.some((k) => diverse.has(k)) ? 'cambiata' : ok ? d : null), pari = simili(o.giorni, p.giorni);
  return { media: voce([], true, Math.round(o.media) - Math.round(p.media)), attivi: voce([], pari, o.attivi - p.attivi), pieni: voce(['Limite'], p.conLimite && simili(o.conLimite, p.conLimite), o.pieni - p.pieni),
    extra: voce(['Limite', 'Time Extra'], pari, o.extra.volte - p.extra.volte), permesso: voce(['Orario', permessi], pari, o.permesso.volte - p.permesso.volte) };
}
// Un giorno della regola per intero, anche quello che non prevede: [nome, valore, non c'è].
export function perIntero(d, permessi) {
  if (d.pausa) return [['Pausa', 'nessun video per tutto il giorno']];
  const tutto = (k) => pezzo(d, k, d[k + 'Tetto'] ? ' (al massimo ' + ore(d[k + 'Tetto']) + ')' : '') + (d[k + 'Volte'] > 1 && d[k + 'Attesa'] ? ', con ' + ore(d[k + 'Attesa']) + ' di attesa tra l’uno e l’altro' : '');
  return [['Limite', limiteDi(d) < Infinity ? 'massimo ' + ore(limiteDi(d)) + ' al giorno' : 'nessuno', limiteDi(d) === Infinity], ['Orario', conFasce(d) ? 'solo ' + fasce(d) : 'tutto il giorno', !conFasce(d)],
    ['Time Extra', conExtra(d) ? tutto('ex') : 'non previsti', !conExtra(d)], [permessi, conPermessi(d) ? tutto('pe') : 'non previsti', !conPermessi(d)]];
}
const ALTRO = 'Canali, temi o eccezioni';
// Che cosa è cambiato tra due versioni: [nome, prima, poi].
export function differenze(a, b, permessi) {
  const A = new Map(spiega(a, permessi)), B = new Map(spiega(b, permessi)), l = [...new Set([...A.keys(), ...B.keys()])].filter((k) => A.get(k) !== B.get(k)).map((k) => [k, A.get(k) || 'non c’era', B.get(k) || 'non c’è più']);
  return l.length ? l : [[ALTRO, '', '']];
}
// Che regola è: una riga per ogni cosa che prevede, [nome, valore]. Il caso più frequente prima, poi i giorni diversi.
export function spiega(r, permessi) {
  if (!r.attiva && !r.generale) return [['Stato', 'In pausa']];
  const gg = [0, 1, 2, 3, 4, 5, 6].filter((i) => !r.giorni[i].pausa && (r.generale || r.giorni[i].attivo)), nomi = (x) => x.map((i) => GIORNI[i]).join(', ').replace(/, ([^,]*)$/, ' e $1');
  // f: il valore di un giorno, vuoto se quel giorno non lo prevede.
  const riga = (nome, f, senza, diversi) => {
    const l = [...gruppi(gg, (i) => f(r.giorni[i]))].sort((a, b) => b[1].length - a[1].length); if (!l.some(([v]) => v)) return [];
    return [[nome, l.length === 1 ? l[0][0] : l.length === 2 && l[1][1].length < 3 ? (l[0][0] || senza) + ', ' + (l[1][0] || senza).replace(/^massimo | al giorno$/g, '') + ' ' + nomi(l[1][1]) : diversi]];
  };
  const l = [...riga('Limite', (d) => (limiteDi(d) < Infinity ? 'massimo ' + ore(limiteDi(d)) + ' al giorno' : ''), 'nessuno', 'diverso a seconda del giorno'), ...riga('Orario', (d) => (conFasce(d) ? 'solo ' + fasce(d) : ''), 'tutto il giorno', 'diverso a seconda del giorno'),
    ...riga('Time Extra', (d) => (conExtra(d) ? pezzo(d, 'ex') : ''), 'nessuno', 'diversi a seconda del giorno'), ...riga(permessi, (d) => (conPermessi(d) ? pezzo(d, 'pe') : ''), 'nessuno', 'diversi a seconda del giorno')];
  return [...(l.length ? l : [['Limite', 'nessuno, guardi quando e quanto vuoi']]), ...(gg.length < 7 && gg.length ? [['Giorni', 'solo ' + nomi(gg)]] : [])];
}
