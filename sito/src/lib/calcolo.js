// Dai testi alle percentuali. Gira in un processo a parte, così la pagina non si blocca.
// Il modello è gratuito e pubblico: si scarica una volta e resta nel browser. I testi non escono da qui.
import { MODELLO } from './modello.js';
import { percentuali, testi } from './riconosci.js';
const TJS = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0';
const VERSIONE = '761b726dd34fb83930e26aab4e9ac3899aa1fa78';
let modello, temi, nomi;
const canali = new Map();

const vettori = async (testi) => (await modello(testi.map((t) => 'query: ' + t), { pooling: 'mean', normalize: true })).tolist();
const scalare = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

async function prepara(elenco) {
  const { pipeline } = await import(/* @vite-ignore */ TJS);
  modello = await pipeline('feature-extraction', 'Xenova/multilingual-e5-small', { dtype: 'q8', device: 'wasm', revision: VERSIONE,
    progress_callback: (p) => p.status === 'progress' && p.file?.endsWith('.onnx') && postMessage({ scarico: Math.round(p.progress) }) });
  nomi = elenco.map((t) => t.id);
  temi = await vettori(elenco.map((t) => t.descrizione));
}

async function valuta(v) {
  const t = testi(v), uno = async (x) => x && (await vettori([x]))[0], a = await uno(t.video), p = await uno(t.parole);
  if (t.canale && !canali.has(t.canale)) canali.set(t.canale, await uno(t.canale));   // più video dello stesso canale: si calcola una volta
  const simile = (x) => x && temi.map((y) => scalare(x, y)), cento = percentuali(v, nomi, { video: simile(a), parole: simile(p), canale: simile(canali.get(t.canale)) });
  return { id: v.id, modello: MODELLO, temi: Object.fromEntries(nomi.map((n, i) => [n, cento[i]]).filter((x) => x[1])),
    impronta: '\\x' + a.map((x) => (Math.max(-127, Math.min(127, Math.round(x * 400))) & 255).toString(16).padStart(2, '0')).join('') };
}

onmessage = async ({ data: m }) => {
  try { postMessage(m.temi ? (await prepara(m.temi), { pronto: true }) : { fatto: await valuta(m.video) }); }
  catch (x) { postMessage({ errore: String(x?.message || x) }); }
};
