// Quali video dei canali entrano, quando per deciderlo serve sapere di cosa parlano. Funzioni pure: niente rete, si provano da sole con "npm run prova".
import { affinita } from './scelta.js';
import { piuGiorni, settimana } from './orari.js';

const PRIMI = 5;        // quanti video entrano quando si comincia a seguire un canale
const DI_POCO = 5;      // per prendere il posto di un altro bisogna essere più adatti di almeno tanto, altrimenti resta chi c'era
export const INCERTO = 30;   // sotto, la Sala non sa di cosa parla un video: nessuna regola sull'interesse lo ferma

// Una regola: insieme, i temi scelti arrivano o no a quella percentuale.
export function passa(regola, temi) {
  const scelti = regola.valore.split(',').filter(Boolean), tutti = Object.values(temi || {});
  if (!scelti.length || !tutti.length || Math.max(...tutti) < INCERTO) return true;
  return (scelti.reduce((a, t) => a + (temi[t] || 0), 0) >= regola.quota) === (regola.verso === 'si');
}

// In che giorno, settimana o mese è uscito.
const periodo = (v, ogni, fuso) => {
  const g = new Date(v.pubblicato || v.entrato).toLocaleDateString('en-CA', { timeZone: fuso });
  return ogni === 'giorno' ? g : ogni === 'mese' ? g.slice(0, 7) : piuGiorni(g, -settimana(g));
};

// c: il canale. attesa: i suoi video che aspettano. dentro: quelli già entrati da soli, con "fermo" se non si toccano più. regole: quelle sull'interesse.
// Con un massimo entra il più vicino agli interessi, e può prendere il posto di uno meno adatto dello stesso periodo; a pari merito vale chi è uscito prima.
// Non se ne perde mai uno senza che ne entri un altro. scambi: falso mentre si sta sfogliando, così un video non sparisce da sotto gli occhi.
// Restituisce id → null se entra, altrimenti perché resta fuori. Chi non c'è continua ad aspettare.
export function chiEntra({ c, attesa, dentro = [], regole = [], interessi = [], fuso, scambi = true }) {
  const esito = new Map(), uscita = (v) => +new Date(v.pubblicato || v.entrato), voto = (v) => affinita(v.temi, interessi).punti;
  const buoni = attesa.filter((v) => { const si = regole.every((r) => passa(r, v.temi)); if (!si) esito.set(v.id, 'interesse'); return si; });
  // Di un canale appena seguito entrano gli ultimi, senza guardare il massimo. Gli altri sono solo vecchi: non si dicono.
  const primi = buoni.filter((v) => v.fuori === 'primi').sort((a, b) => uscita(b) - uscita(a));
  primi.forEach((v, i) => esito.set(v.id, i < PRIMI ? null : 'vecchio'));
  if (primi.length >= PRIMI) for (const v of attesa) if (v.fuori === 'primi' && esito.get(v.id) === 'interesse' && uscita(v) < uscita(primi[PRIMI - 1])) esito.set(v.id, 'vecchio');
  const nuovi = buoni.filter((v) => v.fuori !== 'primi');
  if (!c?.quanti) { for (const v of nuovi) esito.set(v.id, null); return esito; }
  for (const [p, suoi] of Object.entries(Object.groupBy(nuovi, (v) => periodo(v, c.ogni, fuso)))) {
    const posti = dentro.filter((v) => periodo(v, c.ogni, fuso) === p), liberi = posti.filter((v) => !v.fermo).map((v) => ({ v, voto: voto(v) + DI_POCO }));
    let presi = posti.length;
    for (const v of suoi.sort((a, b) => voto(b) - voto(a) || uscita(a) - uscita(b))) {
      if (presi < c.quanti) { esito.set(v.id, null); presi++; continue; }
      const peggio = liberi.reduce((a, b) => (!a || b.voto < a.voto || (b.voto === a.voto && uscita(b.v) > uscita(a.v)) ? b : a), null);
      if (!peggio || voto(v) <= peggio.voto) { esito.set(v.id, 'limite'); continue; }
      if (!scambi) continue;
      liberi.splice(liberi.indexOf(peggio), 1); esito.set(v.id, null); esito.set(peggio.v.id, 'superato');
    }
  }
  return esito;
}
