// Di cosa parla un video: mette insieme come il modello vede i suoi testi, le parole, i nomi noti e la categoria di YouTube. Funzioni pure.
// Misurato su 148 canali pubblici mai usati per scegliere niente: su 100 video il tema è giusto in 88, sbagliato in 9, incerto in 3. Sfide, vlog e reaction restano i più difficili: 57 su 100.
import misure from './misure.js';
import nomi from './nomi.js';

const piano = (t) => ' ' + t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ') + ' ';
const stretto = (t) => piano(t).replaceAll(' ', '');
const pronti = (o) => Object.fromEntries(Object.entries(o).map(([k, l]) => [k, l.map(piano)]));
const PAROLE = pronti(misure.parole), FORMATI = pronti(misure.formati), NOMI = pronti(nomi);
// Quanto essere cauti: diviso così, quando la Sala dice 60% il tema è giusto circa 60 volte su 100 o più. Senza, direbbe 90% anche quando tira a indovinare.
const CAUTELA = 1.6;
const trova = (testo, l = []) => l.reduce((s, p) => s + testo.split(p).length - 1, 0);

// Le categorie di YouTube, con il loro numero. Alcune dicono il tema, altre solo il campo: Istruzione può essere fisica o storia.
const DICE = { 2: ['auto-e-moto', 'motociclismo', 'formula-1'], 10: ['musica'], 15: ['biologia-e-animali'], 19: ['viaggi'], 20: ['videogiochi'], 23: ['comicita'] };
const CAMPO = {
  1: ['cinema', 'serie-tv-e-anime'],
  17: ['calcio', 'fantacalcio', 'basket', 'tennis', 'ciclismo', 'formula-1', 'motociclismo', 'sport-da-combattimento', 'montagna-e-sport-invernali', 'corsa', 'palestra'],
  25: ['politica', 'attualita', 'geopolitica', 'cronaca-nera', 'diritto', 'economia'],
  26: ['moda-e-bellezza', 'cucina', 'fai-da-te', 'architettura-e-casa', 'palestra', 'alimentazione'],
  27: ['scienza', 'matematica', 'fisica', 'chimica', 'biologia-e-animali', 'spazio', 'medicina', 'psicologia', 'ambiente', 'ingegneria', 'storia', 'filosofia', 'religione-e-mitologia', 'studio-e-scuola', 'lingue', 'economia', 'finanza-personale', 'geopolitica', 'lavoro-e-carriera', 'programmazione'],
  28: ['ai', 'programmazione', 'tecnologia', 'start-up', 'stampa-3d', 'robotica', 'sicurezza-informatica', 'computer-e-smartphone', 'elettronica', 'scienza', 'matematica', 'fisica', 'chimica', 'biologia-e-animali', 'spazio', 'medicina', 'ambiente', 'ingegneria'],
};

// Link e contatti non dicono di cosa parla un video. Tra le parole chiave, nemmeno il nome del canale e quelle che si mettono per farsi trovare.
const righe = (d) => (d || '').split('\n').filter((r) => !r.includes('http') && !r.includes('@')).join(' ').slice(0, 600);
const VUOTE = new Set(['video', 'videos', 'sharing', 'cameraphone', 'videophone', 'free', 'upload', 'shorts', 'short', 'youtube', 'youtubeshorts', 'viral', 'viralvideo', 'viralshorts', 'trending', 'fyp', 'foryou', 'subscribe']);
function utili(parole, canale) {
  const n = stretto(canale || '');
  return (parole || []).filter((p) => { const s = stretto(p); return s && !VUOTE.has(s) && !(s.length > 3 && n.includes(s)) && !(n.length > 3 && s.includes(n)); });
}
// I testi che il modello deve leggere: il video intero, le sole parole chiave, gli altri titoli del canale. Vuoto: non c'è.
export function testi(v) {
  const parole = utili(v.parole_chiave, v.nome).join(', ').slice(0, 200);
  return { video: v.titolo + '. ' + (parole && parole + '. ') + righe(v.descrizione), parole, canale: (v.titoli || []).slice(0, 5).join('. ') };
}

// Interi che sommano esattamente a 100: gli avanzi vanno a chi ha il resto più grande.
const aCento = (q) => {
  const v = q.map((x) => x * 100), base = v.map(Math.floor), manca = 100 - base.reduce((a, b) => a + b, 0);
  v.map((x, i) => [x - base[i], i]).sort((a, b) => b[0] - a[0]).slice(0, manca).forEach(([, i]) => base[i]++);
  return base;
};

// simili: per ogni testo, quanto somiglia a ogni tema, nell'ordine di "temi". Un testo che non c'è resta vuoto.
export function percentuali(v, temi, simili) {
  const titolo = piano(v.titolo), testo = titolo + piano(righe(v.descrizione)), chiavi = piano(utili(v.parole_chiave, v.nome).join(' ')), titoli = (v.titoli || []).slice(0, 5).map(piano), canale = titoli.join('');
  const punti = temi.map((t, i) => {
    let p = (simili.video[i] - misure.media[t]) / misure.scarto;
    if (simili.canale) p += (simili.canale[i] - misure.mediaTitoli[t]) / misure.scartoTitoli;
    if (simili.parole) p += 0.8 * (simili.parole[i] - misure.mediaParole[t]) / misure.scartoParole;
    // Un formato si vede dal titolo e da come sono fatti gli altri video del canale; senza indizi parte un po' indietro.
    const f = FORMATI[t];
    if (f) p += 4 * Math.min(1, trova(titolo, f)) + 8 * Math.min(1, trova(canale, f) / 3) - 0.75;
    else p += Math.min(3, trova(testo, PAROLE[t])) / 3 + Math.min(3, trova(chiavi, PAROLE[t])) / 3;
    const n = NOMI[t] || [], quanti = titoli.filter((x) => trova(x, n)).length / (titoli.length || 1);
    p = 1.5 * p + 2 * Math.min(1, trova(titolo, n)) + 2 * Math.min(3, trova(chiavi, n)) / 3 + Math.min(3, trova(testo, n) - trova(titolo, n)) / 3 + 2 * Math.min(1, 2 * quanti);
    return p + (DICE[v.categoria]?.includes(t) ? 4 : CAMPO[v.categoria]?.includes(t) ? 1.5 : 0);
  });
  const max = Math.max(...punti), e = punti.map((x) => Math.exp((x - max) / CAUTELA)), tot = e.reduce((x, y) => x + y, 0);
  return aCento(e.map((x) => x / tot));
}
