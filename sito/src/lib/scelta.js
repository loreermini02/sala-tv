// Quali video nuovi proporre. Funzioni pure: niente rete, si provano da sole con "npm run prova".
import { calo, finito, voglia } from './gusto.js';
export const SOGLIE = { molto: 60, normale: 35, poco: 20 };
const PESI = { poco: 0.5, normale: 1, molto: 2 };

// Come la Sala impara. Ogni segnale è un video: forza 1 se finito, quasi 0 se appena aperto, -0,5 se lasciato a metà, -1 se "Non mi interessa".

// Quanto si guarda ogni interesse, in confronto a quanto dice il suo peso: 1 è come previsto, 2 il doppio.
// "prima" sono i video che si immaginano già guardati, perché pochi segnali non cambino tutto.
function seguito(interessi, segnali, prima, meta) {
  const pesi = interessi.map((i) => PESI[i.peso] ?? 1), somma = (l) => l.reduce((a, x) => a + x, 0);
  const punti = interessi.map((i, k) => Math.max(0, prima * pesi[k] + somma(segnali.map((s) => s.forza * calo(s.giorni, meta) * (s.temi?.[i.tema] || 0) / 100))));
  const base = somma(punti) / somma(pesi) || 1;
  return punti.map((p, k) => p / pesi[k] / base);
}

// Il peso scelto a mano vale com'è. Su Automatico lo decide l'uso, tra 0,5 e 2: un interesse acceso non sparisce mai.
export function impara(interessi, segnali) {
  const r = seguito(interessi, segnali, 3);
  return interessi.map((i, k) => ({ ...i, forza: PESI[i.peso] ?? Math.min(2, Math.max(0.5, r[k])) }));
}

// Chi ha messo Poco ha già deciso: anche se guarda tanto quel tema, la Sala non gli propone di alzarlo.
// Se per tre settimane un interesse si guarda molto più o molto meno di quanto dice il peso scelto a mano, la Sala propone di cambiarlo.
// daGiorni: da quanto vale la scelta. proposti: quanti consigli su quel tema nelle tre settimane, e quanti finiti.
export const FINESTRA = 21;
export function daCambiare(interessi, segnali, proposti) {
  const ultimi = segnali.filter((s) => s.giorni <= FINESTRA);
  if (ultimi.filter(finito).length < 12) return null;
  const r = seguito(interessi, ultimi, 1, FINESTRA);
  return interessi.map((i, k) => {
    const livelli = Object.keys(PESI), piu = r[k] > 1, a = livelli[livelli.indexOf(i.peso) + (piu ? 1 : -1)];   // un passo per volta
    const finiti = ultimi.filter((s) => finito(s) && (s.temi?.[i.tema] || 0) >= 40).length, suoi = proposti[i.tema] || { quanti: 0, finiti: 0 };
    if (!PESI[i.peso] || !a || (piu && i.peso === 'poco') || i.daGiorni < FINESTRA || (piu ? r[k] < 1.75 || finiti < 4 : r[k] > 0.57 || suoi.quanti < 5)) return null;
    return { tema: i.tema, da: i.peso, a, piu, finiti: piu ? finiti : suoi.finiti, proposti: suoi.quanti, quanto: Math.abs(Math.log(r[k] || 0.01)) };
  }).filter(Boolean).sort((x, y) => y.quanto - x.quanto)[0] || null;
}

// Un tema che si guarda spesso senza averlo scelto: la Sala chiede, non lo aggiunge da sola.
export function daProporre(segnali, esclusi) {
  const conta = {};
  for (const s of segnali) if (finito(s) && s.giorni <= 30) for (const [t, q] of Object.entries(s.temi || {})) if (q >= 40 && !esclusi.has(t)) conta[t] = (conta[t] || 0) + 1;
  const [t, n] = Object.entries(conta).sort((a, b) => b[1] - a[1])[0] || [];
  return n >= 3 ? { tema: t, video: n } : null;
}

// Quanto un video parla degli interessi accesi, e di quale soprattutto.
export function affinita(temi, interessi) {
  let somma = 0, punti = 0, tema = null, meglio = 0;
  for (const i of interessi) {
    const q = temi?.[i.tema] || 0;
    somma += q; punti += q * (i.forza ?? 1);
    if (q > meglio) { meglio = q; tema = i.tema; }
  }
  return { somma, punti, tema };
}

// La parte dei posti che tocca a ogni interesse. In tutto fa 1.
export function parti(interessi) {
  const tot = interessi.reduce((a, i) => a + (i.forza ?? 1), 0);
  return Object.fromEntries(interessi.map((i) => [i.tema, (i.forza ?? 1) / tot]));
}

// Entra chi è abbastanza in tema: sotto la soglia no, anche se restano posti.
export const inTema = (v, interessi, imp) => { const a = affinita(v.temi, interessi); return a.tema && a.somma >= (SOGLIE[imp.consigli_in_tema] ?? SOGLIE.normale) ? a : null; };

// gia: i consigli di oggi già in lista. prima: quelli dei sette giorni prima. routine: cosa si finisce di solito, da gusto.js.
// Meglio pochi e giusti: sotto la soglia non si riempie. I posti di un interesse senza video adatti vanno agli altri interessi.
export function scegli(candidati, interessi, imp, gia = [], prima = [], routine = null) {
  const parte = parti(interessi), scelti = [], perTema = {}, perCanale = {};
  const segna = (tema, canale) => { perCanale[canale] = (perCanale[canale] || 0) + 1; perTema[tema] = (perTema[tema] || 0) + 1; };
  for (const g of gia) segna(g.tema, g.canale);
  // Dai giorni prima ognuno porta al massimo un posto in più o in meno: così anche chi pesa poco ha il suo turno.
  const avuti = prima.filter((x) => parte[x.tema]), credito = {};
  for (const t in parte) credito[t] = Math.max(-1, Math.min(1, avuti.length * parte[t] - avuti.filter((x) => x.tema === t).length));
  const forza = Object.fromEntries(interessi.map((i) => [i.tema, i.forza ?? 1]));
  let resto = candidati.map((v) => ({ v, ...inTema(v, interessi, imp) })).filter((x) => x.tema)
    .map((x) => routine ? { ...x, ...voglia(x.v, routine, x.punti / 100 / forza[x.tema]) } : x).sort((a, b) => b.punti - a.punti);
  for (let posti = gia.length; posti < imp.consigli_al_giorno; posti++) {
    resto = resto.filter(({ v }) => (perCanale[v.canale] || 0) < imp.consigli_per_canale
      && (perCanale[v.canale] || Object.keys(perCanale).length < imp.consigli_canali));
    if (!resto.length) break;
    // Tocca all'interesse più indietro rispetto alla sua parte; tra i suoi video, a quello che è più probabile finire.
    const indietro = (x) => Math.round(1e6 * (parte[x.tema] * (posti + 1) + credito[x.tema] - (perTema[x.tema] || 0)));
    const x = resto.reduce((a, b) => (indietro(b) > indietro(a) ? b : a));
    resto.splice(resto.indexOf(x), 1);
    scelti.push({ video: x.v.id, tema: x.tema, ...(routine ? { perche: x.perche } : {}) });
    segna(x.tema, x.v.canale);
  }
  return scelti;
}
