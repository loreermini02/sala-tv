// Quanto si guarda ogni tema nella Sala, e dove non torna con i ripiani. Funzioni pure: niente rete, si provano da sole con "npm run prova".
// Si contano i video finiti, un tema per video come nella cronologia di YouTube: così le due parti si possono confrontare. YouTube però dice solo quali si sono aperti.
import { VALE, primo } from './abitudini.js';
import { aMeta } from './gusto.js';
export const FINITI = 20, DA = 30;                 // video finiti in tanti giorni perché una percentuale dica qualcosa: con 20 ognuno vale 5 punti
export const LUNGO = 60, PRESTO = 7;               // per dire che un interesse non c'è più: due mesi, senza contare quello che è arrivato da pochi giorni e aspetta ancora
// proposti: i Suggeriti degli stessi giorni, { video, tema, giorno }. lungo: di ogni tema, quanti ne sono arrivati e quanti finiti in due mesi.
export function uso(video, visioni, adesso, proposti = []) {
  const per = new Map(), lungo = new Map(), piu = (t, k) => { const o = lungo.get(t) || lungo.set(t, { arrivati: 0, finiti: 0 }).get(t); o[k]++; }, eta = (d) => (adesso - new Date(d)) / 864e5, aspettato = (d) => eta(d) >= PRESTO && eta(d) <= LUNGO, entrati = new Set(), di = (t) => per.get(t) || per.set(t, { finiti: 0, minuti: 0, arrivati: 0, meta: 0 }).get(t), fa = (d) => eta(d) <= DA; let finiti = 0, minuti = 0;
  for (const v of video) {
    if (v.formato === 'short') continue;
    const x = visioni[v.id], t = primo(v.temi || {}), visto = x?.visto && fa(x.visto);
    if (visto) { finiti++; minuti += (x.guardati || 0) / 60; }
    if (!t) continue;
    if (x?.visto && eta(x.visto) <= LUNGO) piu(t, 'finiti'); if (aspettato(v.entrato)) piu(t, 'arrivati');
    if (visto) { di(t).finiti++; di(t).minuti += (x.guardati || 0) / 60; }
    if (visto || fa(v.entrato)) { di(t).arrivati++; entrati.add(v.id); if (aMeta(x)) di(t).meta++; }
  }
  for (const p of proposti) if (!entrati.has(p.video)) { entrati.add(p.video); di(p.tema).arrivati++; if (aspettato(p.giorno)) piu(p.tema, 'arrivati'); }
  return { finiti, minuti: Math.round(minuti), basta: finiti >= FINITI, quote: [...per].filter(([, o]) => o.finiti).map(([t, o]) => [t, o.finiti / finiti]).sort((a, b) => b[1] - a[1]), per, lungo };
}

// Di un canale, quanti video si sono finiti nella Sala negli ultimi 30 giorni.
export const finitiDi = (canale, video, visioni, adesso) => video.filter((v) => v.canale === canale && v.formato !== 'short' && visioni[v.id]?.visto && (adesso - new Date(visioni[v.id].visto)) / 864e5 <= DA).length;

// ─── Dove il ripiano non rispecchia quello che si guarda ───
// Molto e Normale se se ne guarda poco, Normale e Poco se se ne guarda tanto: l'invito è a metterlo in Auto. Chi è già su Auto si adatta da solo.
// Se in due mesi non se n'è finito nessuno, anche su Auto, forse l'interesse non c'è più: l'invito è a toglierlo. Per questo serve sapere da quanto è nella Sala (daGiorni).
// Si dice solo se la differenza non può essere un caso: almeno il doppio o la metà del previsto, e abbastanza video.
export const ATTESA = 21;                          // giorni prima di chiederlo in Home; il segno sul tema c'è subito
const TANTO = 1.75, POCO = .5, ALMENO = 4, ATTESI = 3, IGNORATI = 8;
// Quanto si vorrebbe di ogni tema, dai ripiani. forze: quanto pesa adesso chi sta su Auto, perché lì il peso segue l'uso.
export function parteVoluta(ripiani, forze = {}) {
  const l = Object.entries(ripiani).filter(([, r]) => r in VALE).map(([t, r]) => [t, r === 'automatico' ? forze[t] ?? VALE[r] : VALE[r]]), tot = l.reduce((a, [, q]) => a + q, 0);
  return new Map(l.map(([t, q]) => [t, q / tot]));
}
export function fuoriPosto(ripiani, u, forze, daGiorni = {}) {
  const esce = new Map(); if (!u.basta) return esce;
  for (const [t, q] of parteVoluta(ripiani, forze)) {
    const r = ripiani[t], o = u.per.get(t) || { finiti: 0, arrivati: 0, meta: 0 }, attesi = q * u.finiti, volte = o.finiti / attesi, piu = volte >= TANTO;
    const l = u.lungo?.get(t);
    if (daGiorni[t] >= LUNGO && l && !l.finiti && l.arrivati >= IGNORATI) { esce.set(t, { via: true, ripiano: r, finiti: 0, tutti: u.finiti, arrivati: l.arrivati, quanto: 9 }); continue; }
    if (piu ? (r !== 'normale' && r !== 'poco') || o.finiti < ALMENO : (r !== 'molto' && r !== 'normale') || volte > POCO || attesi < ATTESI) continue;
    // pochi: ne guarda poco perché ne sono arrivati pochi, non perché non gli interessa.
    esce.set(t, { piu, ripiano: r, finiti: o.finiti, tutti: u.finiti, attesi: Math.round(attesi), arrivati: o.arrivati, meta: o.meta, pochi: !piu && o.arrivati < attesi, quanto: Math.abs(Math.log(volte || .01)) });
  }
  return esce;
}
