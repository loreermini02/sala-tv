// Una regola si salva solo se va d'accordo con le altre. Funzioni pure.
import { GIORNI, aperte, conArt, copre, dataTxt, fasciaTxt, feste, fineDi, ggDi, giornoDi, giorniTxt, incrocio, oltre, piuGiorni, settimana, taglia, TUTTI } from './orari.js';
import { elenco, maiuscola } from './testi.js';

export const nomeE = (e) => e.nome || 'Nuova eccezione';
export const giorniR = (r) => TUTTI.filter((i) => r.giorni[i].attivo);
// Due fasce dello stesso giorno che si sovrappongono.
export function doppie(g) {
  if (g.pausa || g.tutto) return '';
  const ff = [...g.fasce].sort((x, y) => x[0] - y[0]), k = ff.findIndex((f, i) => i && f[0] < ff[i - 1][1]);
  return k < 0 ? '' : fasciaTxt(ff[k - 1]) + ' e ' + fasciaTxt(ff[k]) + ' si sovrappongono';
}
// I giorni futuri di un'eccezione. Quelle che tornano ogni anno si guardano per dodici anni: in quel tempo una data cade in tutti i giorni della settimana.
let AVANTI = [], daQuando = '';
const avanti = (oggi, n) => { if (daQuando !== oggi) { AVANTI = []; daQuando = oggi; } while (AVANTI.length < n) AVANTI.push(piuGiorni(oggi, AVANTI.length)); return AVANTI; };
export function giorniDiEcc(e, r, oggi) {
  const l = e.feste || e.ogniAnno ? avanti(oggi, 4383) : Array.from({ length: Math.min(800, Math.max(0, (new Date(fineDi(e)) - new Date(e.dal)) / 864e5) + 1) }, (_, n) => piuGiorni(e.dal, n));
  return l.filter((g) => g >= oggi && copre(e, g) && (!r || r.giorni[settimana(g)].attivo));
}
// Il primo giorno in cui, dentro una regola, due eccezioni scritte a mano valgono tutte e due.
function scontro(r, e, oggi) {
  if (!e.attiva || e.feste) return null;
  const miei = giorniDiEcc(e, r, oggi);
  for (const x of r.eccezioni) if (x.id !== e.id && x.attiva && !x.feste) { const g = miei.find((y) => copre(x, y)); if (g) return { con: x, g }; }
  return null;
}
// Due regole con un canale in comune: quando i loro orari si sovrappongono, nella settimana normale o, se lì no, per colpa di un'eccezione.
export function sovrapposte(a, b, oggi) {
  const ff = (r, g, voce) => { const ieri = (g + 6) % 7; return [...(r.giorni[g].attivo ? taglia(aperte(voce(0))) : []), ...(r.giorni[ieri].attivo ? oltre(aperte(voce(-1))) : [])]; };
  const giorni = TUTTI.map((g) => ({ g, f: incrocio(ff(a, g, (k) => a.giorni[(g + 7 + k) % 7]), ff(b, g, (k) => b.giorni[(g + 7 + k) % 7]))[0] })).filter((x) => x.f);
  if (giorni.length) return { giorni: giorni.map((x) => x.g), f: giorni[0].f, iso: null };
  const vera = (r, iso) => ff(r, settimana(iso), (k) => giornoDi(r, piuGiorni(iso, k)));
  const date = [...new Set([a, b].flatMap((r) => r.eccezioni.filter((e) => e.attiva).flatMap((e) => giorniDiEcc(e, r, oggi))).flatMap((g) => [g, piuGiorni(g, 1)]))].sort();
  for (const iso of date) { const f = incrocio(vera(a, iso), vera(b, iso))[0]; if (f) return { giorni: [settimana(iso)], f, iso }; }
  return null;
}
// Le altre regole con gli stessi canali alla stessa ora. Quelle per tema non si scontrano mai: si aggiungono.
export const urti = (r, regole, oggi) => r.generale || r.temi || !r.attiva ? [] : regole.filter((o) => o.id !== r.id && !o.generale && !o.temi && o.attiva)
  .map((o) => { const canali = r.canali.filter((n) => o.canali.includes(n)); return { o, canali, ...(canali.length && sovrapposte(r, o, oggi)) }; }).filter((x) => x.f);

const nuova = (regole, r, e) => !(regole.find((x) => x.id === r.id)?.eccezioni || []).some((x) => x.id === e.id);
export { nuova as eccezioneNuova };
// Tutte le regole come sarebbero dopo il salvataggio, con le eccezioni copiate ("anche") e i canali spostati.
export function insieme(regole, r, togli = [], oggi) {
  const copie = r.eccezioni.filter((e) => e.anche && nuova(regole, r, e)), pulisci = ({ anche, ...e }) => e, pulita = { ...r, eccezioni: r.eccezioni.map(pulisci) };
  const altre = regole.map((o) => {
    if (o.id === r.id) return pulita;
    const x = togli.find((y) => y.o.id === o.id), n = x ? { ...o, canali: o.canali.filter((c) => !x.canali.includes(c)) } : o, su = copie.filter((e) => giorniDiEcc(e, o, oggi).length);
    return su.length ? { ...n, eccezioni: [...su.map((e) => ({ ...pulisci(e), id: e.id + '-' + o.id.slice(0, 4) })), ...n.eccezioni] } : n;
  });
  return altre.some((o) => o.id === r.id) ? altre : [pulita, ...altre];
}
// Che cosa impedisce di salvare: { txt, togli, rimedio }, oppure null se va bene. nomeC: il nome di un canale dal suo id.
export function controllo(r, regole, oggi, nomeR, nomeC) {
  const canaliTxt = (l) => elenco(l.map(nomeC)), male = r.giorni.findIndex((g) => g.attivo && doppie(g)), prima = regole.find((x) => x.id === r.id)?.eccezioni || [];
  const quando = (x) => (x.iso ? GIORNI[settimana(x.iso)] + ' ' + dataTxt(x.iso, oggi) : x.giorni.length > 1 ? giorniTxt(x.giorni) + ', per esempio ' + GIORNI[x.giorni[0]] : GIORNI[x.giorni[0]]) + ' ' + fasciaTxt(x.f);
  if (!r.generale && !r.nome.trim()) return { txt: 'Dai un nome alla regola.' };
  if (!r.generale && regole.some((x) => x.id !== r.id && !x.generale && x.nome.trim().toLowerCase() === r.nome.trim().toLowerCase())) return { txt: 'Hai già una regola con questo nome.' };
  if (r.temi && !r.temi.length) return { txt: 'Scegli almeno un tema.' };
  if (!r.generale && !r.temi && !r.canali.length) return { txt: 'Scegli almeno un canale.' };
  if (r.temi && ![...giorniR(r).map((i) => r.giorni[i]), ...r.eccezioni].some((g) => g.pausa || !g.tutto || g.conLimite)) return { txt: 'Così non cambia niente: metti un limite di tempo, delle fasce orarie o un giorno di pausa.' };
  if (!giorniR(r).length) return { txt: 'Scegli almeno un giorno.' };
  if (male >= 0) return { txt: maiuscola(GIORNI[male]) + ': ' + doppie(r.giorni[male]) + '.' };
  for (const e of r.eccezioni) {
    const dove = 'Eccezione «' + nomeE(e) + '»: ';
    if (doppie(e)) return { txt: dove + doppie(e) + '.' };
    if (!ggDi(e).length) return { txt: dove + 'scegli almeno un giorno della settimana.' };
    if (!e.attiva) continue;
    if (e.feste && feste(2027).every((f) => e.escluse.includes(f[1]))) return { txt: 'Scegli almeno una festa.' };
    if (!prima.some((x) => JSON.stringify(x) === JSON.stringify(e)) && !giorniDiEcc(e, r, oggi).length)
      return { txt: dove + (giorniDiEcc(e, null, oggi).length ? 'in quelle date la regola non vale.' : giorniDiEcc({ ...e, gg: undefined }, null, oggi).length ? 'in quelle date non cade nessuno dei giorni scelti.' : 'queste date sono già passate.') };
    const s = scontro(r, e, oggi); if (s) return { txt: '«' + nomeE(e) + '» e «' + nomeE(s.con) + '» hanno date in comune, come ' + conArt('i', s.g, oggi) + '. Cambia le date di una delle due.' };
    if (e.anche && nuova(regole, r, e)) for (const o of regole) if (o.id !== r.id) { const s2 = scontro(o, e, oggi); if (s2) return { txt: dove + 'in «' + nomeR(o) + '» c’è già «' + nomeE(s2.con) + '» in quelle date. Cambia le date, o non aggiungerla alle altre regole.' }; }
  }
  const dopo = insieme(regole, r, [], oggi), cc = urti(r, dopo, oggi);
  if (!cc.length) {
    // Un'eccezione copiata può far sovrapporre altre due regole tra loro.
    if (r.eccezioni.some((e) => e.anche && nuova(regole, r, e))) for (const x of dopo) if (x.id !== r.id) { const u = urti(x, dopo, oggi)[0]; if (u) return { txt: 'Con l’eccezione copiata, «' + nomeR(x) + '» e «' + nomeR(u.o) + '» avrebbero ' + canaliTxt(u.canali) + ' alla stessa ora: ' + quando(u) + '. Non aggiungerla alle altre regole.' }; }
    return null;
  }
  const u = cc[0], togli = cc.every((x) => x.o.canali.some((n) => !x.canali.includes(n))) ? cc : null;
  return { txt: canaliTxt(u.canali) + (u.canali.length > 1 ? ' sono' : ' è') + ' già in «' + nomeR(u.o) + '» alla stessa ora: ' + quando(u) + '. Cambia gli orari' + (togli ? ', oppure:' : '.'), togli, rimedio: !togli ? '' : cc.length > 1 ? 'Toglili dalle altre regole e salva' : 'Togli ' + canaliTxt(u.canali) + ' da «' + nomeR(u.o) + '» e salva' };
}
