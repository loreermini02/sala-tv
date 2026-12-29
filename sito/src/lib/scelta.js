// Quali video nuovi proporre. Funzioni pure: niente rete, si provano da sole con "npm run prova".
export const SOGLIE = { molto: 60, normale: 35, poco: 20 };
const PESI = { poco: 0.5, normale: 1, molto: 2 };

// Come la Sala impara. Ogni segnale è un video: forza 1 se finito, quasi 0 se lasciato subito, -1 se "Non mi interessa".
// Dopo tre settimane un segnale vale la metà. Un interesse scelto può pesare meno (fino a 0,5) ma non sparisce mai.
const vale = (s) => s.forza * 0.5 ** (s.giorni / 21);
export function impara(interessi, segnali) {
  const punti = Object.fromEntries(interessi.map((i) => [i.tema, 0]));
  let quanti = 0;
  for (const s of segnali) { const k = vale(s); quanti += Math.abs(k); for (const i of interessi) punti[i.tema] += k * (s.temi?.[i.tema] || 0) / 100; }
  const media = interessi.reduce((a, i) => a + punti[i.tema], 0) / (interessi.length || 1);
  const scala = Math.max(1, ...interessi.map((i) => Math.abs(punti[i.tema] - media))), fiducia = Math.min(1, quanti / 10);
  return interessi.map((i) => ({ ...i, forza: PESI[i.peso] ?? 2 ** (fiducia * (punti[i.tema] - media) / scala) }));
}

// Un tema che si guarda spesso senza averlo scelto: la Sala chiede, non lo aggiunge da sola.
export function daProporre(segnali, esclusi) {
  const conta = {};
  for (const s of segnali) if (s.forza > 0.5 && s.giorni <= 30) for (const [t, q] of Object.entries(s.temi || {})) if (q >= 40 && !esclusi.has(t)) conta[t] = (conta[t] || 0) + 1;
  const [t, n] = Object.entries(conta).sort((a, b) => b[1] - a[1])[0] || [];
  return n >= 3 ? { tema: t, video: n } : null;
}

// Quanto un video parla degli interessi accesi, e di quale soprattutto.
export function affinita(temi, interessi) {
  let somma = 0, punti = 0, tema = null, meglio = 0;
  for (const i of interessi) {
    const q = temi?.[i.tema] || 0, p = q * (i.forza ?? 1);
    somma += q; punti += p;
    if (p > meglio) { meglio = p; tema = i.tema; }
  }
  return { somma, punti, tema };
}

// gia: i consigli di oggi già in lista. Meglio pochi e giusti: sotto la soglia non si riempie.
export function scegli(candidati, interessi, imp, gia = []) {
  const soglia = SOGLIE[imp.consigli_in_tema] ?? SOGLIE.normale, scelti = [], perTema = {}, perCanale = {};
  for (const g of gia) { perCanale[g.canale] = (perCanale[g.canale] || 0) + 1; perTema[g.tema] = (perTema[g.tema] || 0) + 1; }
  let resto = candidati.map((v) => ({ v, ...affinita(v.temi, interessi) })).filter((x) => x.tema && x.somma >= soglia);
  while (gia.length + scelti.length < imp.consigli_al_giorno && resto.length) {
    resto = resto.filter(({ v }) => (!imp.consigli_per_canale || (perCanale[v.canale] || 0) < imp.consigli_per_canale)
      && (!imp.consigli_canali || perCanale[v.canale] || Object.keys(perCanale).length < imp.consigli_canali));
    if (!resto.length) break;
    // Un altro video sullo stesso tema vale un po' meno, così non sono tutti uguali.
    const voto = (x) => x.punti * 0.85 ** (perTema[x.tema] || 0);
    const x = resto.reduce((a, b) => (voto(b) > voto(a) ? b : a));
    resto.splice(resto.indexOf(x), 1);
    scelti.push({ video: x.v.id, tema: x.tema });
    perCanale[x.v.canale] = (perCanale[x.v.canale] || 0) + 1; perTema[x.tema] = (perTema[x.tema] || 0) + 1;
  }
  return scelti;
}
