// Dai testi alle percentuali. Gira in un processo a parte, così la pagina non si blocca.
// Il modello è gratuito e pubblico: si scarica una volta e resta nel browser. I testi non escono da qui.
import misure from './misure.js';
import { MODELLO } from './modello.js';
const TJS = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0';
const VERSIONE = '761b726dd34fb83930e26aab4e9ac3899aa1fa78';
let modello, temi, nomi;
const canali = new Map();

const piano = (t) => ' ' + t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ') + ' ';
const conta = (testo, parola) => testo.split(piano(parola)).length - 1;
// Link e contatti non dicono di cosa parla un video.
const righe = (d) => d.split('\n').filter((r) => !r.includes('http') && !r.includes('@')).join(' ').slice(0, 600);
const vettori = async (testi) => (await modello(testi.map((t) => 'query: ' + t), { pooling: 'mean', normalize: true })).tolist();
const scalare = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

// Interi che sommano esattamente a 100: gli avanzi vanno a chi ha il resto più grande.
const aCento = (q) => {
  const v = q.map((x) => x * 100), base = v.map(Math.floor), manca = 100 - base.reduce((a, b) => a + b, 0);
  v.map((x, i) => [x - base[i], i]).sort((a, b) => b[0] - a[0]).slice(0, manca).forEach(([, i]) => base[i]++);
  return base;
};

async function prepara(elenco) {
  const { pipeline } = await import(/* @vite-ignore */ TJS);
  modello = await pipeline('feature-extraction', 'Xenova/multilingual-e5-small', { dtype: 'q8', device: 'wasm', revision: VERSIONE,
    progress_callback: (p) => p.status === 'progress' && p.file?.endsWith('.onnx') && postMessage({ scarico: Math.round(p.progress) }) });
  nomi = elenco.map((t) => t.id);
  temi = await vettori(elenco.map((t) => t.descrizione));
}

async function valuta(v) {
  const testo = piano(v.titolo + ' ' + righe(v.descrizione)), titolo = piano(v.titolo), titoli = (v.titoli || []).slice(0, 5);
  const [a] = await vettori([v.titolo + '. ' + righe(v.descrizione)]), di = titoli.join('. ');
  if (di && !canali.has(di)) canali.set(di, (await vettori([di]))[0]);   // più video dello stesso canale: si calcola una volta
  const b = canali.get(di);
  const piani = piano(di), trova = (testo, l) => l.reduce((s, p) => s + conta(testo, p), 0);
  const punti = nomi.map((n, i) => {
    const f = misure.formati[n];   // un formato si vede dal titolo e da come sono fatti gli altri video del canale; senza indizi parte un po' indietro
    const parole = f ? 2 * Math.min(1, trova(titolo, f)) + 4 * Math.min(1, trova(piani, f) / 3) - 0.5 : Math.min(3, trova(testo, misure.parole[n] || [])) / 3;
    const suo = (scalare(a, temi[i]) - misure.media[n]) / misure.scarto + parole;
    return 1.5 * (suo + (b ? (scalare(b, temi[i]) - misure.mediaTitoli[n]) / misure.scartoTitoli : 0));
  });
  const max = Math.max(...punti), e = punti.map((x) => Math.exp(x - max)), tot = e.reduce((x, y) => x + y, 0);
  const cento = aCento(e.map((x) => x / tot));
  return { id: v.id, modello: MODELLO, temi: Object.fromEntries(nomi.map((n, i) => [n, cento[i]]).filter((x) => x[1])),
    impronta: '\\x' + a.map((x) => (Math.max(-127, Math.min(127, Math.round(x * 400))) & 255).toString(16).padStart(2, '0')).join('') };
}

onmessage = async ({ data: m }) => {
  try { postMessage(m.temi ? (await prepara(m.temi), { pronto: true }) : { fatto: await valuta(m.video) }); }
  catch (x) { postMessage({ errore: String(x?.message || x) }); }
};
