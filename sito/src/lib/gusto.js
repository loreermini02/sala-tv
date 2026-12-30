// Quanto è probabile che un video si finisca, guardando quelli finiti e lasciati negli ultimi tempi. Funzioni pure, come scelta.js.
// Il tema decide chi entra e quanti posti ha; qui si decide solo chi viene prima.

export const LASCIATO = 14;                 // giorni senza riprenderlo: da "iniziato" a "lasciato a metà"
export const calo = (giorni, meta = 10) => 0.5 ** (Math.max(0, giorni) / meta);   // la routine: dopo dieci giorni un video vale la metà
export const finito = (s) => s.forza > 0.5;
// Con pochi video finiti contano quasi solo i temi, come se la Sala non sapesse altro.
const POCHI = 5, PESI = { perTe: { tema: 0.2, durata: 0.3, simile: 0.35, canale: 0.15 }, home: { tema: 0.45, durata: 0.1, simile: 0.3, canale: 0.15 } };

// Cosa dice un video guardato: 1 finito, quasi 0 appena aperto, negativo se lasciato a metà. Niente di negativo se si era fermato perché era finito il tempo.
export function segnale(v, x, giorni) {
  const da = giorni(x.ultima), q = x.visto ? 1 : Math.min(1, x.guardati / (v.durata || 1)), quasi = v.durata && x.punto >= v.durata * 0.8;
  const s = { id: v.id, canale: v.canale, durata: v.formato === 'short' ? 0 : v.durata, temi: v.temi, forza: q * q, giorni: da };
  if (!aMeta(x) || da <= LASCIATO || quasi || (x.fermato && new Date(x.ultima) - new Date(x.fermato) < 12e4)) return s;
  return { ...s, forza: -0.5, giorni: da - LASCIATO };
}
export const aMeta = (x) => !!x && !x.visto && x.punto > 20;

// ─── Somiglianza ───
// L'impronta è come il modello "vede" titolo, parole chiave e descrizione: 384 numeri, tolto ciò che tutti i video hanno in comune (calcolo.js).
// Misurato su 3.800 video: tra canali diversi la metà delle coppie sta a 0, solo una su cento sopra 0,2. Da sola però inganna, quindi conta quanto i temi coincidono.
export function impronta(esa) {
  const a = new Float32Array(384); let n = 0;
  for (let i = 0; i < 384; i++) { const b = parseInt(esa.substr(2 + i * 2, 2), 16); a[i] = b > 127 ? b - 256 : b; n += a[i] * a[i]; }
  n = Math.sqrt(n) || 1; for (let i = 0; i < 384; i++) a[i] /= n;
  return a;
}
const comuni = (a, b) => { let s = 0; for (const t in a) s += Math.min(a[t], b?.[t] || 0); return s; };
function vicini(v, sua, altri, impronte) {
  const r = [];
  for (const s of sua ? altri : []) {
    const b = s.id !== v.id && impronte.get(s.id); if (!b) continue;
    let q = 0; for (let i = 0; i < 384; i++) q += sua[i] * b[i];
    const temi = comuni(v.temi, s.temi); r.push({ id: s.id, q, temi, vale: Math.max(0, q) * Math.min(1, temi / 50) * Math.sqrt(s.peso) });
  }
  return r.sort((a, b) => b.vale - a.vale);
}
// Contano i due più vicini: uno solo può essere un caso.
const vicinanza = (r) => ((r[0]?.vale || 0) + (r[1]?.vale || 0)) / 2;

// ─── La routine ───
// Tutto quello che serve dei video finiti e lasciati, pronto una volta sola. interessi: quelli accesi, con la loro forza.
export function routine(segnali, impronte = new Map(), interessi = []) {
  const con = (l, n) => l.map((s) => ({ ...s, peso: Math.abs(s.forza) * calo(s.giorni) })).sort((a, b) => b.peso - a.peso).slice(0, n);
  const finiti = con(segnali.filter(finito), 40), lasciati = con(segnali.filter((s) => s.forza < 0), 20), canali = {}, temi = {};
  for (const s of [...finiti, ...lasciati]) { const c = canali[s.canale] ??= { su: 0, giu: 0, quanti: 0 }; if (s.forza > 0) { c.su += s.peso; c.quanti++; } else c.giu += s.peso; }
  for (const i of interessi) temi[i.tema] = 1;   // tutti uguali: il peso scelto a mano conta a parte, in "scelte"
  for (const s of segnali) for (const t in s.temi || {}) temi[t] = (temi[t] || 0) + s.forza * calo(s.giorni) * s.temi[t] / 100;
  const scelte = pesate(temi, interessi);
  const max = Math.max(0.01, ...Object.values(temi)); for (const t in temi) temi[t] = Math.max(0, temi[t]) / max;
  const lunghi = finiti.filter((s) => s.durata > 0).map((s) => ({ d: Math.log2(s.durata), peso: s.peso })), n = lunghi.reduce((a, s) => a + s.peso, 0);
  const g = { finiti, lasciati, canali, temi, scelte, impronte, lunghi, sicura: n / (n + POCHI) };
  g.colmo = Math.max(0, ...lunghi.map((s) => folla(g, s.d)));
  return g;
}
// Quanto pesa ogni tema nella Home. Un peso scelto a mano vale com'è, per quanto poco o tanto si guardi quel tema.
// Su Automatico lo decide l'uso, ma sempre tra Poco e Molto: l'abitudine non supera mai una scelta. Un tema che non è tra gli interessi parte un gradino sotto.
const SCELTI = { poco: 0.5, normale: 1, molto: 2 };
function pesate(temi, interessi) {
  const mio = new Map(interessi.map((i) => [i.tema, i])), nomi = Object.keys(temi), uso = (t) => 3 + Math.max(0, (temi[t] || 0) - (mio.has(t) ? 1 : 0));
  const medio = nomi.reduce((a, t) => a + uso(t), 0) / nomi.length || 3, auto = (t) => Math.min(1.5, Math.max(0.67, (uso(t) / medio) ** 0.6)) * (mio.has(t) ? 1 : 0.85);
  return { altri: auto(''), ...Object.fromEntries(nomi.map((t) => [t, SCELTI[mio.get(t)?.peso] ?? auto(t)])) };
}
// Il peso di un video è quello dei suoi temi, soprattutto del più presente.
export function pesoDi(v, g) {
  let a = 0, n = 0; for (const t in v.temi || {}) { const q = v.temi[t] ** 2; a += q * (g.scelte[t] ?? g.scelte.altri); n += q; }
  return n ? a / n : g.scelte.altri;
}
// Quanti video finiti durano più o meno così. Il doppio o la metà conta già un terzo.
const folla = (g, d) => g.lunghi.reduce((a, s) => a + s.peso * Math.exp(-0.5 * ((d - s.d) / 0.7) ** 2), 0);
export const temaDi = (v, g) => { let s = 0; for (const t in v.temi || {}) s += v.temi[t] / 100 * (g.temi[t] || 0); return s; };

// Quanto un video sta in alto nella Home. Più giorni resta lì senza che lo si apra, più scende: contano solo i giorni in cui si è aperta la Sala.
// Prima contano i pesi degli interessi, poi la routine: tra il video che si finirà di sicuro e quello più lontano dalle abitudini c'è meno di metà di quanto separa Normale da Molto.
// Scende solo lui, non il suo tema né il suo canale. Un video aggiunto a mano parte da sopra tutti.
// p: la routine, più { oggi, fuso, aperture, visioni } com'erano all'apertura.
export const IGNORATO = 4;   // dopo quattro giorni così un video vale la metà
export function casa(v, p) {
  const x = p.visioni[v.id], dal = giornoDi(x ? Math.max(new Date(x.ultima), new Date(v.entrato)) : v.entrato, p.fuso), ignorato = p.aperture.filter((g) => g >= dal && g < p.oggi).length;
  return (v.origine === 'singolo' ? 1.01 : pesoDi(v, p) / 2 * (0.7 + 0.3 * voglia(v, p, temaDi(v, p), 'home').punti)) * calo(ignorato, IGNORATO);
}
const giornoDi = (t, fuso) => new Date(t).toLocaleDateString('en-CA', { timeZone: fuso });

// Da 0 a 1, e il perché: { simile: quale video finito, canale, durata }. Quello che non si sa vale mezzo, cioè non sposta niente.
export function voglia(v, g, tema, dove = 'perTe') {
  const p = PESI[dove], c = g.canali[v.canale], sua = g.impronte.get(v.id), su = vicini(v, sua, g.finiti, g.impronte), giu = vicini(v, sua, g.lasciati, g.impronte);
  const d = v.durata > 0 && g.colmo ? folla(g, Math.log2(v.durata)) / g.colmo : 0.5, canale = c ? (c.su - c.giu) / (c.su + c.giu + 2) : 0;
  const durata = 0.5 + g.sicura * (Math.min(1, d) - 0.5), simile = 0.5 + Math.max(-0.5, Math.min(0.5, (vicinanza(su) - vicinanza(giu)) / 0.5));
  const uno = su.find((x) => x.q >= 0.3 && x.temi >= 50), perche = {};
  if (uno && simile > 0.5) perche.simile = uno.id;
  if (c?.quanti >= 2 && canale > 0.3) perche.canale = true;
  if (g.sicura >= 0.4 && d >= 0.6 && v.durata) perche.durata = true;
  return { punti: p.tema * Math.min(1, tema) + p.durata * durata + p.simile * simile + p.canale * (0.5 + canale / 2), perche: Object.keys(perche).length ? perche : null };
}
