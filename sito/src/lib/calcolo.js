// Dai testi alle percentuali. Gira in un processo a parte, così la pagina non si blocca.
// Il modello è gratuito e pubblico: si scarica una volta e resta nel browser. I testi non escono da qui.
import { MODELLO } from './modello.js';
import { percentuali, testi } from './riconosci.js';
import vettori from './vettori.json';
const TJS = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0';
const NOME = 'hotchpotch/bekko-embedding-v1-a25m', VERSIONE = '44f0b8af0f487acd0ccf1a7cb7ae7a29a6dfc09c';
const { centro } = vettori;
const LENTA = 60;   // millisecondi a testo: oltre, il processore con più calcoli insieme fa prima
let modello, temi, nomi, gruppo;
const noti = new Map();   // le parole chiave e i titoli di un canale tornano uguali in molti suoi video: si calcolano una volta

const scalare = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
// Come il modello vede dei testi, tolto ciò che tutti i testi hanno in comune: resta di cosa parlano.
// Sulla scheda grafica conviene leggerne tanti insieme, lunghi più o meno uguali; sul processore uno per volta.
async function leggi(elenco) {
  const fila = elenco.toSorted((a, b) => a.length - b.length), r = new Map();
  for (let i = 0; i < fila.length; i += gruppo) {
    const g = fila.slice(i, i + gruppo), l = (await modello(g, { pooling: 'mean', normalize: true })).tolist();
    g.forEach((t, k) => { const y = l[k].map((a, h) => a - centro[h]), n = Math.sqrt(scalare(y, y)) || 1; r.set(t, y.map((a) => a / n)); });
  }
  return r;
}

const dopo = (ms) => new Promise((_, no) => setTimeout(no, ms, new Error('troppo lenta')));
// La scheda grafica va usata solo se vede un testo di prova come il processore, e in fretta. La prima lettura prepara i programmi e non conta.
async function funziona() {
  const { testo, vettore } = vettori.prova, uguali = async () => { const l = (await modello(Array(8).fill(testo), { pooling: 'mean', normalize: true })).tolist(); return l.every((x) => scalare(x, vettore) > 0.999); };
  if (!await Promise.race([uguali(), dopo(30e3)])) return false;
  const t = performance.now(), bene = await Promise.race([uguali(), dopo(8 * LENTA)]), ms = Math.round((performance.now() - t) / 8);
  console.info('Temi: la scheda grafica ci mette ' + ms + ' ms a testo');
  return bene && ms <= LENTA;
}

// Di ogni tema il suo vettore, imparato da video di esempio: sta in vettori.json. Un tema che lì non c'è non si può riconoscere.
async function prepara(elenco, scheda) {
  if (scheda && !await navigator.gpu?.requestAdapter()) return false;
  const { pipeline } = await import(/* @vite-ignore */ TJS);
  modello = await pipeline('feature-extraction', NOME, { dtype: 'fp32', device: scheda ? 'webgpu' : 'wasm', revision: VERSIONE,
    progress_callback: (p) => p.status === 'progress' && p.file?.endsWith('.onnx') && postMessage({ scarico: Math.round(p.progress) }) });
  pulisci().catch(() => {});
  nomi = elenco.filter((t) => vettori.temi[t]);
  temi = nomi.map((t) => vettori.temi[t]);
  gruppo = scheda ? 16 : 1;
  return !scheda || funziona();
}
// Il modello di prima resterebbe nel browser per sempre, e pesa.
async function pulisci() {
  if (!await caches.has('transformers-cache')) return;
  const c = await caches.open('transformers-cache');
  for (const r of await c.keys()) if (r.url.includes('/Xenova/multilingual-e5-small/')) await c.delete(r);
}

async function valuta(lista) {
  const t = lista.map(testi), canali = t.flatMap((x) => [x.parole, x.canale]).filter(Boolean);
  if (noti.size > 3000) noti.clear();
  const nuovi = await leggi([...new Set([...t.map((x) => x.video), ...canali])].filter((x) => !noti.has(x)));
  for (const x of canali) if (nuovi.has(x)) noti.set(x, nuovi.get(x));
  const vede = (x) => x && (nuovi.get(x) || noti.get(x)), simile = (x) => x && temi.map((y) => scalare(x, y));
  return lista.map((v, i) => {
    const a = vede(t[i].video), cento = percentuali(v, nomi, { video: simile(a), parole: simile(vede(t[i].parole)), canale: simile(vede(t[i].canale)) });
    return { id: v.id, modello: MODELLO, temi: Object.fromEntries(nomi.map((n, k) => [n, cento[k]]).filter((x) => x[1])),
      impronta: '\\x' + a.map((x) => (Math.max(-127, Math.min(127, Math.round(x * 400))) & 255).toString(16).padStart(2, '0')).join('') };
  });
}

onmessage = async ({ data: m }) => {
  try { postMessage({ fatto: m.temi ? await prepara(m.temi, m.scheda) : await valuta(m.video) }); }
  catch (x) { postMessage({ errore: String(x?.message || x) }); }
};
