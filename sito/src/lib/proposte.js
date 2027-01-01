// Che cosa cambierebbe con una regola, e quali orari proporre a chi guarda così. Funzioni pure: niente rete, si provano da sole con "npm run prova".
// Un video aperto: { canale, fa, giorno, minuto, dura }, come in "recenti" dell'analisi.
import { GIORNI, aperte, extraDi, permessoDi, hh, incrocio, limiteDi, oltre, taglia, unisci } from './orari.js';
import { conta } from './testi.js';

// I video della regola, ognuno con "resta": se la regola lo lascerebbe partire. Si rifanno quei giorni uno per uno, con le stesse abitudini.
export function lasciati(recenti, r, regole = []) {
  const fasce = r.giorni.map((g, i) => { const ieri = r.giorni[(i + 6) % 7]; return unisci([...taglia(aperte(g)), ...(ieri.attivo ? oltre(aperte(ieri)) : [])]); });
  const presa = (v) => regole.some((o) => !o.generale && !o.temi && o.attiva && o.id !== r.id && o.canali.includes(v.canale) && o.giorni[v.giorno].attivo);
  // Un video parte se quando comincia c'è ancora tempo. A limite finito possono entrare con i Time Extra di quel giorno, fuori orario con i permessi.
  const giornata = (l) => {
    const g = r.giorni[l[0].giorno], tetto = limiteDi(g), ancora = [extraDi(g), permessoDi(g)].map((x) => ({ x, minuti: 0, video: 0 })); let usati = 0;
    return [...l].sort((a, b) => a.minuto - b.minuto).map((v) => {
      const dentro = fasce[v.giorno].some((f) => v.minuto >= f[0] && v.minuto < f[1]), a = ancora[dentro ? 0 : 1], x = a.x;
      if (dentro && usati < tetto) { usati += v.dura; return { ...v, resta: true }; }
      if (x && a.video < x.video * x.volte && a.minuti < x.minuti * x.volte) { a.video++; a.minuti += v.dura; return { ...v, resta: true }; }
      return { ...v, resta: false };
    });
  };
  return [...Map.groupBy(recenti.filter((v) => r.giorni[v.giorno].attivo && (r.generale ? !presa(v) : r.canali.includes(v.canale))), (v) => v.fa).values()].flatMap(giornata);
}
export const aSettimana = (l, durata) => l.length / (durata / 7);
export const detto = (n) => n && n < .5 ? 'meno di 1' : String(Math.round(n));   // quanti video, sempre a settimana

// ─── Gli orari proposti ───
// Tre idee, dalla routine degli ultimi tre mesi. Stringono soltanto: se c'è già un orario si resta lì dentro. Quelle che non cambierebbero niente non si dicono.
const APRE = 6, SERA = 18, LARGA = 3;
const POCHI = 30, GIORNI_MINIMI = 14;             // sotto non è una routine
const ART = (g) => g === 6 ? 'La ' : 'Il ';
export function orari(recenti, durata, generale, regole = []) {
  const suoi = lasciati(recenti, generale, regole);
  if (suoi.length < POCHI || durata < GIORNI_MINIMI) return [];
  const ore = Array(24).fill(0), per = Array(7).fill(0); for (const v of suoi) { ore[Math.floor(v.minuto / 60)]++; per[v.giorno]++; }
  const somma = (a, b) => ore.slice(a, b).reduce((x, y) => x + y, 0), solo = (da, a) => generale.giorni.map((g) => {
    if (g.pausa) return g;
    const fasce = incrocio(unisci(aperte(g).map((f) => [...f])), [[da * 60, a * 60]]);
    return fasce.length ? { ...g, tutto: false, fasce } : { ...g, pausa: true };
  });
  let picco = SERA; for (let h = SERA; h < 24; h++) if (ore[h] > ore[picco]) picco = h;
  let da = 0; for (let h = 0; h <= 24 - LARGA; h++) if (somma(h, h + LARGA) > somma(da, da + LARGA)) da = h;
  const pieno = per.reduce((m, n, g) => generale.giorni[g].pausa || (m >= 0 && n <= per[m]) ? m : g, -1), quota = Math.round(100 * somma(da, da + LARGA) / suoi.length);
  const idee = [];
  if (ore[picco] && picco > SERA) idee.push({ id: 'prima', titolo: 'Ti fermi alle ' + picco, perche: 'Di sera apri più video tra le ' + picco + ' e le ' + (picco + 1) + '.', giorni: solo(APRE, picco) });
  idee.push({ id: 'ore', titolo: 'Solo dalle ' + hh(da * 60) + ' alle ' + hh((da + LARGA) * 60 % 1440).replace('00:00', '24:00'), perche: 'Sono le tre ore in cui guardi di più: lì apri ' + quota + ' video su 100.', giorni: solo(da, da + LARGA) });
  if (pieno >= 0) idee.push({ id: 'pausa', titolo: ART(pieno) + GIORNI[pieno] + ' niente video', perche: 'È il giorno in cui ne apri di più, circa ' + conta(Math.round(per[pieno] / (durata / 7))) + '.', giorni: generale.giorni.map((g, i) => i === pieno ? { ...g, pausa: true } : g) });
  const adesso = suoi.filter((v) => v.resta).length;
  return idee.map((x) => ({ ...x, dopo: aSettimana(lasciati(recenti, { ...generale, giorni: x.giorni }, regole).filter((v) => v.resta), durata) })).filter((x) => x.dopo * durata / 7 < adesso - .5);
}
