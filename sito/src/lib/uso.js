// Quanto si guarda ogni tema nella Sala. Funzione pura: niente rete, si prova da sola con "npm run prova".
// Si contano i video finiti, un tema per video come nella cronologia di YouTube: così le due parti si possono confrontare. YouTube però dice solo quali si sono aperti.
import { primo } from './abitudini.js';
export const FINITI = 20, DA = 30;                 // video finiti in tanti giorni perché una percentuale dica qualcosa: con 20 ognuno vale 5 punti
export function uso(video, visioni, adesso) {
  const per = new Map(); let finiti = 0, minuti = 0;
  for (const v of video) {
    const x = visioni[v.id]; if (!x?.visto || v.formato === 'short' || adesso - new Date(x.visto) > DA * 864e5) continue;
    const t = primo(v.temi || {}), m = (x.guardati || 0) / 60; finiti++; minuti += m;
    if (t) { const o = per.get(t) || { finiti: 0, minuti: 0 }; per.set(t, { finiti: o.finiti + 1, minuti: o.minuti + m }); }
  }
  return { finiti, minuti: Math.round(minuti), basta: finiti >= FINITI, quote: [...per].map(([t, o]) => [t, o.finiti / finiti]).sort((a, b) => b[1] - a[1]), per };
}
