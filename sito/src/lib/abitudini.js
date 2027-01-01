// Che cosa dice la cronologia di YouTube. Funzioni pure: niente rete, si provano da sole con "npm run prova".
// Un video aperto: { id, canale, fa, giorno, minuto, tema, dura }. "fa": quanti giorni prima dell'ultimo del file; giorno: 0 è lunedì; tema vuoto: non si sa di cosa parla.
// Google dice quali video si sono aperti e quando, non quanto se ne è visto: si contano i video, mai i minuti.
import { GIORNI } from './orari.js';
import { maiuscola } from './testi.js';

export const ANNO = 364, MESI3 = 91, MESE = 30, PERIODI = [[MESE, '30 giorni'], [MESI3, '3 mesi'], [ANNO, '12 mesi']];
export const ENTRA = 0.03, SOTTO = 0.01;          // dal 3% dei video di 12 mesi un tema entra da solo tra gli interessi; sotto l'1% non si mostra
export const VALE = { molto: 2, normale: 1, automatico: 1, poco: 0.5 };   // gli altri ripiani, "altri" e "rimossi", non contano
export const RIPIANI = ['molto', 'normale', 'poco', 'automatico', 'altri', 'rimossi'];
const GIORNO = 864e5, somma = (l, f) => l.reduce((a, x) => a + f(x), 0);

// ─── Quando ───
// Giorno e minuto di ogni video sull'ora della Sala. I giorni si contano dall'ultimo del file, non da oggi.
export function prepara(aperti, fuso) {
  const ore = new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), scarti = new Map();
  // Quanto manca all'ora di Greenwich si chiede una volta per ogni ora: su migliaia di video fa la differenza.
  const scarto = (t) => { const k = Math.floor(t / 9e5); let s = scarti.get(k); if (s === undefined) { const p = Object.fromEntries(ore.formatToParts(k * 9e5).map((x) => [x.type, x.value])); s = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - k * 9e5; scarti.set(k, s); } return s; };
  const l = aperti.map((v) => ({ ...v, qui: v.t + scarto(v.t) })).sort((a, b) => a.t - b.t), fine = Math.floor((l.at(-1)?.qui || 0) / GIORNO), visti = new Set();
  return l.map((v) => { const g = Math.floor(v.qui / GIORNO); return { ...v, fa: fine - g, giorno: (g + 3) % 7, minuto: Math.floor(v.qui % GIORNO / 6e4) }; })
    .filter((v) => { const k = v.id + v.fa; return v.fa < ANNO && !visti.has(k) && visti.add(k); });   // riaperto lo stesso giorno: è sempre quello
}
export const storia = (video) => video.reduce((m, v) => Math.max(m, v.fa), -1) + 1;   // quanti giorni copre davvero il file
export const primoPeriodo = (giorni) => giorni <= MESE ? MESE : giorni <= MESI3 ? MESI3 : ANNO;
export const siPuo = (periodo, giorni) => periodo === MESE || giorni > (periodo === ANNO ? MESI3 : MESE);
export const poco = (video) => video.length < 50 || storia(video) < 14;

export function mappa(l) { const q = GIORNI.map(() => Array(24).fill(0)); for (const v of l) q[v.giorno][Math.floor(v.minuto / 60)]++; return q; }

// Sei cose che la mappa dice a parole. "ultimo": in che giorno della settimana finisce il file; giorni: quanti ne copre il periodo.
export function fatti(l, giorni, ultimo, nomi = null) {
  if (!l.length) return [];
  const q = mappa(l); let picco = [0, 0, 0];
  q.forEach((r, g) => r.forEach((n, h) => { if (n > picco[0]) picco = [n, g, h]; }));
  const ore = Array.from({ length: 24 }, (_, h) => somma(q, (r) => r[h])); let meta = [0, 24];
  for (let a = 0; a < 24; a++) for (let b = a + 1, n = 0; b <= 24; b++) { n += ore[b - 1]; if (n >= l.length / 2) { if (b - a < meta[1] - meta[0]) meta = [a, b]; break; } }
  const quanti = [0, 0]; for (let f = 0; f < giorni; f++) quanti[(ultimo - f % 7 + 7) % 7 > 4 ? 1 : 0]++;
  const festa = l.filter((v) => v.giorno > 4).length / quanti[1], altri = l.filter((v) => v.giorno < 5).length / quanti[0], d = festa / altri - 1;
  const file = []; l.forEach((v, i) => { if (i && v.t - l[i - 1].t < 36e5) file[file.length - 1]++; else file.push(1); });   // di fila: il prossimo si apre entro un'ora
  const lunghe = file.filter((n) => n > 1).sort((a, b) => a - b), su10 = Math.round(10 * lunghe.length / file.length);
  const ultimi = new Map(); for (const v of l) ultimi.set(v.fa, Math.max(ultimi.get(v.fa) || 0, v.minuto));
  const u = [...ultimi.values()].sort((a, b) => a - b), tardi = Math.round(u[u.length >> 1] / 15) * 15 % 1440, h = picco[2];
  const temi = nomi && perTema(l.filter((v) => Math.floor(v.minuto / 60) === h)).slice(0, 2).map(([t]) => nomi(t));
  return [['Il momento più pieno', maiuscola(GIORNI[picco[1]]) + ', dalle ' + h + ' alle ' + (h + 1)],
    ['Metà dei video li apri', 'tra le ' + meta[0] + ' e le ' + meta[1]],
    ['L’ultimo del giorno, di solito', 'verso le ' + Math.floor(tardi / 60) + ':' + String(tardi % 60).padStart(2, '0')],
    ['Nel fine settimana', !isFinite(d) ? 'è quando guardi' : Math.abs(d) < 0.1 ? 'come negli altri giorni' : Math.round(Math.abs(d) * 100) + '% di video in ' + (d > 0 ? 'più' : 'meno') + ' al giorno'],
    ['Dopo averne aperto uno', su10 >= 5 ? su10 + ' volte su 10 ne apri altri, di solito ' + lunghe[lunghe.length >> 1] + ' di fila' : 'di solito ti fermi: ne apri altri ' + (su10 === 1 ? '1 volta' : su10 + ' volte') + ' su 10'],
    ['Tra le ' + h + ' e le ' + (h + 1) + ' guardi soprattutto', !nomi ? 'Sto ancora riconoscendo i temi' : temi.length ? temi.join(', ') : 'temi incerti']];
}

// ─── Di cosa parlano ───
// Che parte dei video ha ogni tema, dal più presente. Quello che manca per arrivare a 1 sono i video di tema incerto.
export function perTema(l) {
  const m = new Map(); for (const v of l) if (v.tema) m.set(v.tema, (m.get(v.tema) || 0) + 1);
  return [...m].map(([t, n]) => [t, n / l.length]).sort((a, b) => b[1] - a[1]);
}
// Sui 12 mesi: i temi troppo piccoli per dire qualcosa, e quanto pesano gli altri senza contare quelli.
export function pesiTemi(anno) {
  const piccoli = new Set(perTema(anno).filter(([, q]) => q < SOTTO).map(([t]) => t));
  return { piccoli, quota: new Map(perTema(anno.filter((v) => !piccoli.has(v.tema)))) };
}
// Da dove partono i ripiani: gli interessi della Sala stanno dove sono, gli altri temi entrano da soli se sono abbastanza.
// Uno rimosso e salvato non c'è più, nemmeno se si guarda ancora: si ritrova in «Aggiungi un tema».
export function daSala(quota, interessi) {
  const r = Object.fromEntries([...quota].map(([t, q]) => [t, q >= ENTRA ? 'automatico' : 'altri']));
  for (const i of interessi) if (i.stato === 'rimosso') delete r[i.tema]; else if (i.stato !== 'rifiutato') r[i.tema] = i.peso;
  return r;
}
export const dentro = (ripiano) => ripiano in VALE;

// Quante settimane servono perché un canale sia un'abitudine: di solito una su cinque. Se chi guarda poco non arriva a dieci canali la soglia scende, ma mai sotto due settimane.
const quante = (v) => new Set(v.map((x) => Math.floor(x.fa / 7))).size, settimane = (giorni) => Math.ceil(Math.min(giorni, ANNO) / 7), perCanale = (l) => Map.groupBy(l.filter((v) => v.canale), (v) => v.canale);
const recente = (v) => v.some((x) => x.fa <= MESI3);   // non aperto da tre mesi: non si propone
const sogliaDi = (suoi, sett) => Math.max(2, Math.min(Math.round(sett / 5), [...suoi.values()].filter(recente).map(quante).sort((a, b) => b - a)[9] ?? 2));
const serve = (soglia, peso) => peso ? Math.max(2, Math.round(soglia / peso)) : soglia;

// I canali che contano per i temi, scelti prima di sapere di cosa parlano: chi è stato aperto una tantum resta fuori e non si riconosce nemmeno.
// Il ripiano non si sa ancora, quindi vale la soglia più bassa, quella di Molto, in uno qualsiasi dei periodi: così nessun canale che poi si potrebbe proporre va perso.
export function abituali(l, giorni) {
  const si = new Set();
  for (const [p] of PERIODI) if (siPuo(p, giorni)) {
    const suoi = perCanale(l.filter((v) => v.fa < p)), soglia = serve(sogliaDi(suoi, settimane(Math.min(p, giorni))), VALE.molto);
    for (const [id, v] of suoi) if (quante(v) >= soglia && recente(v)) si.add(id);
  }
  // Chi guarda quasi solo video sparsi non ha abitudini da cui partire: per lui contano tutti.
  return l.filter((v) => si.has(v.canale)).length >= l.length / 2 ? si : new Set(perCanale(l).keys());
}

// Un canale segue i ripiani: ogni suo tema vale la sua parte per il peso del ripiano. Chi torna più spesso va più su.
// Quanti video per volta, dal più vecchio al più recente: mese per mese se il periodo è lungo, altrimenti settimana per settimana.
export function tratti(v, giorni) {
  const n = giorni > 120 ? Math.min(12, Math.ceil(giorni / 30.5)) : Math.max(1, Math.ceil(giorni / 7)), l = Array(n).fill(0);
  for (const x of v) l[n - 1 - Math.min(n - 1, Math.floor(x.fa * n / giorni))]++;
  return l;
}
const SPESSO = [[.85, 'Ogni settimana'], [.6, 'Quasi ogni settimana'], [.4, 'Una settimana sì e una no'], [.2, 'Una o due volte al mese'], [0, 'Meno di una volta al mese']];
export const spesso = (settimane, su) => SPESSO.find(([q]) => settimane / su >= q)[1];
// Quello che conta di più dice anche quante settimane servono: su Molto la metà, su Poco il doppio. pronti: i temi si sanno già.
export function canali(l, giorni, ripiani, pronti = true) {
  const sett = settimane(giorni), suoi = perCanale(l), soglia = sogliaDi(suoi, sett);
  return [...suoi].map(([id, v]) => {
    const s = quante(v), temi = pronti ? perTema(v).filter(([, q]) => q >= 0.1).slice(0, 3) : []; let voto = 0, max = 0, peso = 0;
    for (const [t, q] of temi) { const vale = VALE[ripiani[t]] || 0, k = q * vale; voto += k; if (k > max) { max = k; peso = vale; } }
    const abituale = s >= serve(soglia, peso) && recente(v);
    return { id, video: v.length, settimane: s, su: sett, tratti: tratti(v, Math.min(giorni, ANNO)), temi, voto: voto * (0.5 + 0.5 * s / sett), abituale, si: abituale && (!pronti || voto > 0), nonso: abituale && pronti && !temi.length };
  }).sort((a, b) => b.voto - a.voto || b.settimane - a.settimane || b.video - a.video);
}

// Quanti video suggeriti a settimana porta un ripiano a ognuno dei suoi temi. "posti": quelli di una settimana divisi per i pesi dei temi coi Suggeriti accesi.
export const posti = (alGiorno, pesi) => alGiorno * 7 / (somma(pesi, (r) => VALE[r] || 0) || 1);
export function aSettimana(ripiano, uno) {
  const n = (x) => Math.round(x) < 1 ? 'meno di 1' : Math.round(x), x = VALE[ripiano] * uno;
  return ripiano === 'automatico' ? 'Da ' + n(uno / 2) + ' a ' + n(2 * uno) + ' video suggeriti a settimana per tema' : (x < 0.5 ? 'Meno di 1' : 'Fino a ' + Math.round(x)) + ' video ' + (Math.round(x) < 2 ? 'suggerito' : 'suggeriti') + ' a settimana per tema';
}

// ─── I video vicini ───
// Un video incerto guarda i dieci più simili tra quelli sicuri: se sono d'accordo su un tema a cui aveva già pensato, è quello.
// Provato su 3.400 video pubblici: gli incerti si dimezzano. Senza questa prudenza metà dei temi trovati sarebbe sbagliata.
const VICINI = 10, SICURO = 50, ACCORDO = 40, SUOI = 5;
export const INCERTO = 30;
export const primo = (temi) => { let t = '', q = 0; for (const k in temi) if (temi[k] > q) { t = k; q = temi[k]; } return q >= INCERTO ? t : ''; };
export function daiVicini(v, sicuri) {
  const su = [];
  for (const s of sicuri) {
    let q = 0; for (let i = 0; i < v.impronta.length; i++) q += v.impronta[i] * s.impronta[i];
    if (su.length < VICINI) { su.push([q, s]); su.sort((a, b) => a[0] - b[0]); } else if (q > su[0][0]) { su[0] = [q, s]; su.sort((a, b) => a[0] - b[0]); }
  }
  if (!su.length) return '';
  const max = su.at(-1)[0], voti = {}; let tot = 0;
  for (const [q, s] of su) { const w = Math.exp((q - max) / 0.05); tot += w; for (const t in s.temi) voti[t] = (voti[t] || 0) + w * s.temi[t]; }
  const suoi = Object.entries(v.temi).sort((a, b) => b[1] - a[1]).slice(0, SUOI).map(([t]) => [t, (voti[t] || 0) / tot]).sort((a, b) => b[1] - a[1])[0];
  return suoi?.[1] >= ACCORDO ? suoi[0] : '';
}
export const sicuro = (temi) => Math.max(0, ...Object.values(temi)) >= SICURO;
