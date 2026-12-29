// Tiene sul computer le pagine della Sala (non i dati): si apre più in fretta, e senza internet può dirlo lei.
const NOME = 'sala';
const dentro = (testo) => [...new Set(testo.match(/app\/[\w.-]+/g) || [])];

async function nuovaPagina() {
  const r = await fetch('./', { cache: 'no-cache' });
  if (!r.ok) throw new Error('pagina');
  const testo = await r.clone().text(), c = await caches.open(NOME), prima = await c.match('./');
  if (!prima || await prima.text() !== testo) {   // versione nuova: via i file di quella vecchia
    for (const k of await c.keys()) await c.delete(k);
    await c.addAll(dentro(testo));
    await c.put('./', r.clone());
  }
  return r;
}
async function pagina() {
  const c = await caches.open(NOME), salvata = await c.match('./'), nuova = nuovaPagina();
  if (!salvata) return nuova;
  return Promise.race([nuova.catch(() => salvata), new Promise((si) => setTimeout(si, 1500, salvata))]);
}
// I file in app/ cambiano nome a ogni versione: quello che c'è è sempre giusto.
async function file(q) {
  const c = await caches.open(NOME), salvato = await c.match(q);
  if (salvato) return salvato;
  const r = await fetch(q);
  if (r.ok) c.put(q, r.clone());
  return r;
}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(nuovaPagina().catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const casa = self.registration.scope, u = e.request.url.split(/[?#]/)[0];
  if (e.request.method !== 'GET' || !u.startsWith(casa)) return;
  const dove = u.slice(casa.length);
  if (dove.startsWith('app/')) e.respondWith(file(e.request));
  else if (dove === '' || dove === 'index.html') e.respondWith(pagina());
});
