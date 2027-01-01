// La Cronologia divisa per data. Funzioni pure: i giorni sono scritti come 2026-12-28, nel fuso della Sala.
import { MESI, conArt, dataTxt, GIORNI, piuGiorni, settimana } from './orari.js';
import { maiuscola } from './testi.js';

export const PERIODI = [[0, 'Tutto'], [7, '7 giorni'], [30, '30 giorni'], [365, '12 mesi'], ['date', 'Scegli le date']];
export const GRUPPI = [['giorno', 'Giorno'], ['settimana', 'Settimana'], ['mese', 'Mese']];

const FORMATI = new Map();
export function giornoDi(ms, fuso) {
  let f = FORMATI.get(fuso);
  if (!f) FORMATI.set(fuso, f = new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }));
  return f.format(ms);
}

// Il primo e l'ultimo giorno da mostrare, compresi. Due date scelte al contrario valgono lo stesso.
export const estremi = (periodo, dal, al, oggi) => periodo === 'date' ? [dal, al].sort() : periodo ? [piuGiorni(oggi, 1 - periodo), oggi] : null;

const inizio = { giorno: (g) => g, settimana: (g) => piuGiorni(g, -settimana(g)), mese: (g) => g.slice(0, 7) + '-01' };
function nome(per, da, oggi) {
  const anno = (g) => g.slice(0, 4) === oggi.slice(0, 4) || g > piuGiorni(oggi, -180) ? '' : ' ' + g.slice(0, 4);   // a gennaio «28 dicembre» si capisce da sé
  if (per === 'mese') return maiuscola(MESI[Number(da.slice(5, 7)) - 1]) + ' ' + da.slice(0, 4);
  if (per === 'giorno') return da === oggi ? 'Oggi' : da === piuGiorni(oggi, -1) ? 'Ieri' : maiuscola(GIORNI[settimana(da)]) + ' ' + dataTxt(da) + anno(da);
  const questa = inizio.settimana(oggi), a = piuGiorni(da, 6);
  if (da === questa) return 'Questa settimana';
  if (da === piuGiorni(questa, -7)) return 'Settimana scorsa';
  const prima = conArt('da', da), stesso = da.slice(0, 7) === a.slice(0, 7);
  return maiuscola(stesso ? prima.replace(/ \p{L}+$/u, '') : prima) + ' ' + conArt('a', a) + anno(a);
}

// I video, già in ordine dal più recente, in gruppi: { id, nome, video }.
export function raggruppa(video, per, oggi, giorno) {
  const gruppi = new Map();
  for (const v of video) { const da = inizio[per](giorno(v)), g = gruppi.get(da); if (g) g.video.push(v); else gruppi.set(da, { id: da, nome: nome(per, da, oggi), video: [v] }); }
  return [...gruppi.values()];
}

// I primi n video, senza perdere quanti ce ne sono in ogni gruppo.
export function primi(gruppi, n) {
  const l = [];
  for (const g of gruppi) { if (n <= 0) break; l.push({ ...g, quanti: g.video.length, video: g.video.slice(0, n) }); n -= g.video.length; }
  return l;
}
