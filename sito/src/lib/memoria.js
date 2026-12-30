// La copia locale: serve a mostrare la Sala subito, prima che Supabase risponda.
let db;
const apri = () => db ??= new Promise((si, no) => {
  const r = indexedDB.open('sala', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('cose');
  r.onsuccess = () => si(r.result);
  r.onerror = () => no(r.error);
});
const usa = async (modo, f) => {
  try {
    const s = (await apri()).transaction('cose', modo).objectStore('cose');
    return await new Promise((si, no) => { const r = f(s); r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); });
  } catch { return undefined; }   // finestra privata o disco pieno: la Sala va lo stesso, solo senza copia
};
export const leggi = (k) => usa('readonly', (s) => s.get(k));
export const scrivi = (k, v) => usa('readwrite', (s) => s.put(v, k));
export const cancella = (k) => usa('readwrite', (s) => s.delete(k));
export const svuota = () => usa('readwrite', (s) => s.clear());

const PROGETTO = 'sala:progetto';
export const progetto = {
  leggi() { try { return JSON.parse(localStorage.getItem(PROGETTO)); } catch { return null; } },
  scrivi(p) { p ? localStorage.setItem(PROGETTO, JSON.stringify(p)) : localStorage.removeItem(PROGETTO); }
};
// Un nome diverso per ogni scheda: serve a guardare in un posto solo per volta.
export const dispositivo = () => {
  let d = sessionStorage.getItem('sala:scheda');
  if (!d) sessionStorage.setItem('sala:scheda', d = crypto.randomUUID());
  return d;
};
