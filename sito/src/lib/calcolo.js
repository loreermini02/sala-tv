// Dai testi alle percentuali. Gira in un processo a parte, così la pagina non si blocca.
// Il modello è gratuito e pubblico: si scarica una volta e resta nel browser. I testi non escono da qui.
import { MODELLO } from './modello.js';
import { percentuali, testi } from './riconosci.js';
import vettori from './vettori.json';
const TJS = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0';
const NOME = 'hotchpotch/bekko-embedding-v1-a25m', VERSIONE = '44f0b8af0f487acd0ccf1a7cb7ae7a29a6dfc09c';
const { centro } = vettori;
let modello, temi, nomi;
const noti = new Map();   // le parole chiave e i titoli di un canale tornano uguali in molti suoi video: si calcolano una volta

const scalare = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
// Come il modello vede un testo, tolto ciò che tutti i testi hanno in comune: resta di cosa parla.
async function vettore(testo) {
  const [x] = (await modello([testo], { pooling: 'mean', normalize: true })).tolist(), y = x.map((a, i) => a - centro[i]), n = Math.sqrt(scalare(y, y)) || 1;
  return y.map((a) => a / n);
}

// Di ogni tema il suo vettore, imparato da video di esempio: sta in vettori.json. Un tema che lì non c'è non si può riconoscere.
async function prepara(elenco) {
  const { pipeline } = await import(/* @vite-ignore */ TJS);
  modello = await pipeline('feature-extraction', NOME, { dtype: 'fp32', device: 'wasm', revision: VERSIONE,
    progress_callback: (p) => p.status === 'progress' && p.file?.endsWith('.onnx') && postMessage({ scarico: Math.round(p.progress) }) });
  nomi = elenco.filter((t) => vettori.temi[t]);
  temi = nomi.map((t) => vettori.temi[t]);
  pulisci().catch(() => {});
}
// Il modello di prima resterebbe nel browser per sempre, e pesa.
async function pulisci() {
  if (!await caches.has('transformers-cache')) return;
  const c = await caches.open('transformers-cache');
  for (const r of await c.keys()) if (r.url.includes('/Xenova/multilingual-e5-small/')) await c.delete(r);
}

async function valuta(v) {
  const t = testi(v), a = await vettore(t.video);
  const noto = async (x) => { if (x && !noti.has(x)) { if (noti.size > 3000) noti.clear(); noti.set(x, await vettore(x)); } return noti.get(x); }, p = await noto(t.parole), c = await noto(t.canale);
  const simile = (x) => x && temi.map((y) => scalare(x, y)), cento = percentuali(v, nomi, { video: simile(a), parole: simile(p), canale: simile(c) });
  return { id: v.id, modello: MODELLO, temi: Object.fromEntries(nomi.map((n, i) => [n, cento[i]]).filter((x) => x[1])),
    impronta: '\\x' + a.map((x) => (Math.max(-127, Math.min(127, Math.round(x * 400))) & 255).toString(16).padStart(2, '0')).join('') };
}

onmessage = async ({ data: m }) => {
  try { postMessage(m.temi ? (await prepara(m.temi), { pronto: true }) : { fatto: await valuta(m.video) }); }
  catch (x) { postMessage({ errore: String(x?.message || x) }); }
};
