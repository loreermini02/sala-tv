// Quanto si può ancora guardare, adesso. Funzioni pure.
// "ora": le regole come sono adesso; "prima": quelle di stamattina. Oggi vale sempre la parte più stretta delle due:
// così stringere vale subito e allargare da domani.
import { maiuscola } from './testi.js';
import { extraDi, permessoDi, extraStretto, giornoDi, incrocio, limiteDi, lunghe, pezzi, pezziDi, piuGiorni, regolePer, settimana, unisci, valeIl, GIORNI, conArt, hh, ore } from './orari.js';

// usati: secondi di oggi per regola. extra: per regola { extra, permesso }, ognuno { usati, visti, secondi, inCorso, finitoA }. adesso: minuti da mezzanotte.
export function conti({ ora, prima, oggi, adesso, usati = {}, extra = {} }) {
  const memoria = new Map(), piu = ora.length > 1, perCanali = ora.some((r) => !r.generale && !r.temi);
  const nome = (r) => r.generale ? (perCanali ? 'Tutti gli altri canali' : 'Tutti i canali') : r.nome || 'Nuova regola';

  // Il conto di una regola per un canale. solo: "ora" o "prima" guarda una sola delle due versioni.
  function conto(id, canale, solo = '') {
    const chiave = id + '/' + canale + '/' + solo;
    if (!memoria.has(chiave)) memoria.set(chiave, calcola(id, canale, solo));
    return memoria.get(chiave);
  }
  function calcola(id, canale, solo) {
    const trova = (l) => { const r = l.find((x) => x.id === id); return r && valeIl(r, canale, oggi) ? r : null; };
    const o = solo === 'prima' ? null : trova(ora), p = solo === 'ora' ? null : trova(prima), qui = o || p, li = p || o;
    const g = giornoDi(qui, oggi), g0 = giornoDi(li, oggi);
    const vorrei = pezziDi(o ? ora : prima, canale, oggi, qui), erano = pezziDi(p ? prima : ora, canale, oggi, li), fasce = incrocio(vorrei, erano);
    // Se stamattina non c'era nessun limite, un limite nuovo con il suo Time Extra resta più stretto: vale tutto subito.
    const libero = limiteDi(g0) === Infinity && lunghe(erano) === 1440, stretto = (di) => libero ? di(g) : extraStretto(di(g), di(g0));
    const cresce = (di) => { const x = di(g), s = stretto(di); return !!x && (!s || x.video > s.video || x.minuti > s.minuti || x.volte > s.volte || x.attesa < s.attesa); };
    const tetto = Math.min(limiteDi(g), limiteDi(g0)), fatti = Math.floor((usati[id] || 0) / 60), resta = Math.max(0, tetto - fatti);
    const allargato = lunghe(vorrei) > lunghe(fasce) || limiteDi(g) > limiteDi(g0) || cresce(extraDi) || cresce(permessoDi);
    const fascia = fasce.find((f) => adesso >= f[0] && adesso < f[1]), regolare = !!fascia && resta > 0;
    const prosegue = !!fascia && fascia[1] === 1440 && pezzi(ora, canale, piuGiorni(oggi, 1)).some((f) => f[0] === 0) && (!qui.temi || !valeIl(qui, null, piuGiorni(oggi, 1)) || pezziDi(ora, null, piuGiorni(oggi, 1), qui).some((f) => f[0] === 0));   // non finisce a mezzanotte
    // Fuori dalle fasce serve un permesso, a limite finito un Time Extra. Uno non vale al posto dell'altro.
    const tipo = regolare ? null : fascia ? 'extra' : 'permesso', conf = tipo && stretto(tipo === 'extra' ? extraDi : permessoDi);
    const e = extra[id]?.[tipo] || { usati: 0, visti: [], secondi: 0, inCorso: false, finitoA: null };
    const attivo = !!conf && !regolare && e.inCorso, restaX = attivo ? Math.min(Math.max(0, Math.ceil(conf.minuti - e.secondi / 60)), fascia && !prosegue ? fascia[1] - adesso : Infinity) : 0, restano = conf ? Math.max(0, conf.volte - e.usati) : 0;
    const prontoAlle = e.finitoA === null || !conf ? null : e.finitoA + conf.attesa;
    // Un extra a video apre i video già iniziati e, finché ne restano, uno nuovo.
    const vede = (video) => regolare || attivo && restaX > 0 && (e.visti.includes(video) || e.visti.length < conf.video);
    return { id, canale, nome: qui.generale && !piu ? '' : nome(qui), giorno: g, fasce, allargato, tetto, usati: fatti, resta, fascia, fuori: !fascia, regolare, prosegue, vede, chiusa: !vede(null),
      puoi: regolare ? Math.min(resta, prosegue ? Infinity : fascia[1] - adesso) : attivo ? restaX : 0,   // minuti che restano: finisce prima il limite o la fascia
      ex: { tipo, conf, attivo, resta: restaX, restano, prontoAlle, usati: e.usati, visti: e.visti, pronto: !!conf && !regolare && !attivo && restano > 0 && (prontoAlle === null || adesso >= prontoAlle) } };
  }

  // In ogni momento per un canale vale una regola sola: quella aperta adesso; se nessuna lo è, l'ultima finita se ha un permesso, poi la prossima.
  function vale(regole, canale) {
    const l = regolePer(regole, canale, oggi), f = l.flatMap((r) => pezziDi(regole, canale, oggi, r).map((x) => ({ r, x }))).sort((a, b) => a.x[0] - b.x[0]);
    const finita = f.filter((y) => y.x[1] <= adesso).pop();
    return (f.find((y) => adesso >= y.x[0] && adesso < y.x[1]) || finita && permessoDi(giornoDi(finita.r, oggi)) && finita || f.find((y) => y.x[0] > adesso) || finita || { r: l[0] }).r;
  }
  // Se oggi è cambiata la regola che vale adesso, fino a mezzanotte contano tutte e due.
  // Le regole del suo tema si aggiungono. Una regola tolta oggi vale ancora fino a mezzanotte.
  const diTema = (tema) => !tema ? [] : [...new Set([...ora, ...prima].filter((r) => r.temi?.includes(tema) && valeIl(r, null, oggi)).map((r) => r.id))].map((id) => conto(id, null));
  const diCanale = (canale, tema = null) => { const n = vale(ora, canale).id, p = vale(prima, canale).id; return [...(n === p ? [conto(n, canale)] : [conto(n, canale, 'ora'), conto(p, canale, 'prima')]), ...diTema(tema)]; };
  // Di un video si mostra il conto più stretto. Tra quelli chiusi viene prima chi non si può riaprire: così non si spreca un Time Extra per niente.
  const diVideo = (canale, video, tema = null) => {
    const cc = diCanale(canale, tema), chiusi = cc.filter((c) => !c.vede(video)), c = chiusi.find((x) => !x.ex.pronto) || chiusi[0] || [...cc].sort((a, b) => a.puoi - b.puoi)[0];
    return { ...c, tutti: [...new Map(cc.map((x) => [x.id, x])).values()], diTema: diTema(tema) };
  };

  // Quando si può ancora aprire oggi, contando tutte le regole di quel canale che hanno ancora minuti.
  function aperture(c) {
    if (c.diTema?.length) return c.diTema.reduce((ff, t) => incrocio(ff, t.resta > 0 ? t.fasce : []), aperture(c.tutti[0]));
    const l = c.canale ? regolePer(ora, c.canale, oggi) : [];
    if (!c.canale || !l.some((r) => r.id === c.id) && !c.resta) return c.resta > 0 ? c.fasce : [];
    const stamattina = pezzi(prima, c.canale, oggi);
    return unisci(l.map((r) => conto(r.id, c.canale)).filter((x) => x.resta > 0).flatMap((x) => incrocio(x.fasce, stamattina)));
  }
  // Quando riapre, detto in tre modi. "fascia" è la prossima apertura di oggi, "poi" le ore di un giorno dopo.
  function riapertura(fascia, poi) {
    if (fascia) return { oggi: true, txt: 'dalle ' + hh(fascia[0]), breve: 'Dalle ' + hh(fascia[0]), riapre: 'Riapre alle ' + hh(fascia[0]) };
    for (let n = 1; n < 400; n++) {
      const g = piuGiorni(oggi, n), p = poi(g)[0]; if (!p) continue;
      if (n === 1 && !p[0]) return { txt: 'riapre a mezzanotte', breve: 'Da mezzanotte', riapre: 'Riapre a mezzanotte' };
      const riapre = 'riapre ' + (n === 1 ? 'domani' : n < 7 ? GIORNI[settimana(g)] : conArt('i', g, oggi)) + (p[0] ? ' alle ' + hh(p[0]) : '');
      return { txt: riapre, breve: n === 1 ? 'Da domani' : n < 7 ? 'Da ' + GIORNI[settimana(g)] : 'D' + conArt('da', g, oggi).slice(1), riapre: 'R' + riapre.slice(1) };
    }
    return { txt: 'in pausa ogni giorno', breve: 'In pausa', riapre: 'In pausa ogni giorno' };
  }
  const riapre = (c) => riapertura(aperture(c).find((f) => f[0] > adesso), (g) => (c.diTema || []).map((t) => ora.find((r) => r.id === t.id)).filter((r) => r && valeIl(r, null, g)).reduce((ff, r) => incrocio(ff, pezziDi(ora, null, g, r)), pezzi(ora, c.diTema?.length ? c.tutti[0].canale : c.canale, g)));
  const riapreRegola = (r, c) => riapertura(c.resta > 0 && c.fasce.find((f) => f[0] > adesso), (g) => r.generale || r.giorni[settimana(g)].attivo ? pezziDi(ora, c.canale, g, r) : []);

  // Il conto di ogni regola, adesso: quello più stretto tra i suoi. Chi oggi non vale non c'è; chi è in pausa ha c vuoto.
  const generale = conto(ora.find((r) => r.generale).id, null);
  const righe = ora.filter((r) => r.generale || (r.temi || r.canali).length && (!r.attiva || r.giorni[settimana(oggi)].attivo)).map((r) => {
    if (r.generale) return { r, c: generale };
    if (!r.attiva) return { r, c: null };
    if (r.temi) return { r, c: conto(r.id, null) };
    const n = r.canali.find((x) => vale(ora, x).id === r.id), cc = n ? diCanale(n) : [conto(r.id, r.canali[0])];
    return { r, c: cc.find((c) => c.chiusa) || [...cc].sort((a, b) => a.puoi - b.puoi)[0] };
  });

  // Per un canale, oggi, c'è più tempo di stamattina? Con "r" si guarda solo quella regola.
  function piuTempo(canale, r) {
    const di = (regole) => regolePer(regole, canale, oggi).map((x) => ({ id: x.id, ff: pezziDi(regole, canale, oggi, x), limite: limiteDi(giornoDi(x, oggi)) })), p = di(prima), prime = unisci(p.flatMap((x) => x.ff));
    return di(ora).filter((x) => !r || x.id === r.id).some((x) => lunghe(incrocio(x.ff, prime)) < lunghe(x.ff) || p.some((y) => y.id !== x.id && y.limite < x.limite && incrocio(x.ff, y.ff).length));
  }
  // Una regola per tema può solo stringere: metterla in pausa, o toglierle un tema, allarga.
  const temaAllargato = (r) => { const p = prima.find((x) => x.id === r.id && valeIl(x, null, oggi)); return !!p && (!valeIl(r, null, oggi) || conto(r.id, null).allargato || p.temi.some((t) => !r.temi.includes(t))); };
  // Quello che si è allargato in questa regola aspetta domani?
  const daDomani = (r, seguiti = []) => r.temi ? temaAllargato(r) : r.generale ? generale.allargato || seguiti.some((n) => !ora.some((x) => x.canali.includes(n)) && piuTempo(n))
    : r.canali.some((n) => valeIl(r, n, oggi) ? conto(r.id, n).allargato || piuTempo(n, r) : prima.some((x) => x.id === r.id && valeIl(x, n, oggi)) && piuTempo(n));
  // Cosa vale oggi per una regola, da mostrare. Una regola nata oggi fino a mezzanotte conta insieme a quella che valeva stamattina ("anche").
  function oggiDi(r) {
    const canale = r.generale || r.temi ? null : r.canali[0], c = conto(r.id, canale);
    if (r.generale || r.temi || prima.some((x) => x.id === r.id && valeIl(x, canale, oggi))) return { c, fasce: c.fasce, tetto: c.tetto, anche: '' };
    const l = regolePer(prima, canale, oggi).filter((x) => x.id !== r.id), fasce = incrocio(c.fasce, pezzi(prima, canale, oggi)), tetto = Math.min(c.tetto, ...l.map((x) => limiteDi(giornoDi(x, oggi))));
    return { c, fasce, tetto, anche: lunghe(fasce) < lunghe(c.fasce) || tetto < c.tetto ? nome(l[0]) : '' };
  }
  return { oggiDi, oggi, adesso, piu, nome, conto, diCanale, diVideo, generale, righe, aperture, riapre, riapreRegola, daDomani, altreAperte: righe.some((x) => x.c && !x.r.generale && !x.r.temi && !x.c.chiusa) };
}

// Un Time Extra finisce da solo quando i suoi minuti sono usati, o quando i suoi video sono partiti tutti e nessuno è rimasto a metà.
export const extraFinito = (e, conf, visto, inCorso) => !e.fine && !!conf && (e.secondi >= conf.minuti * 60 || e.video.length >= conf.video && e.video.every((v) => visto(v) && v !== inCorso));

export const nomeEx = (tipo) => tipo === 'permesso' ? 'permesso' : 'Time Extra';

// Avvisi prima della fine: il primo, poi uno ogni tanto. "ogni" a 0 vuol dire un avviso solo.
export const momenti = ({ prima, ogni }) => { const r = [prima]; if (ogni) for (let m = prima - ogni; m > 0; m -= ogni) r.push(m); return r; };
// L'ultimo avviso passato per un conto: i minuti dalla fine, 0 a tempo finito, null se non ce n'è.
export function avvisoDi(c, a, adesso) {
  const inExtra = c.ex.attivo, fascia = a.fascia && !c.prosegue && !(inExtra && c.ex.tipo === 'permesso') ? (c.fascia ? c.fascia[1] - adesso : 0) : Infinity, limite = a.limite ? (inExtra ? c.ex.resta : c.resta) : Infinity, manca = Math.min(fascia, limite);
  const passati = manca === 0 ? [0] : momenti(a).filter((m) => m >= manca && !(inExtra && m >= c.ex.conf.minuti));
  return { c, inExtra, perLimite: limite < fascia, manca, m: a.attivi && passati.length ? Math.min(...passati) : null };
}

// ─── Il tempo rimasto, da mostrare. Il colore cambia a 15 minuti dalla fine della fascia e quando è usato l'85% del limite ───
const POCO = { fascia: 15, limite: 0.85 };
const finoTxt = (f) => f[1] === 1440 ? '24:00' : hh(f[1]);
// "Tutto il giorno" non è una fascia da mostrare: la mezzanotte compare solo quando si avvicina.
export const fasciaVista = (c, adesso) => { const f = c.fascia; return f && !c.prosegue && !(f[0] === 0 && f[1] === 1440 && adesso < 1440 - POCO.fascia) ? f : null; };
// pezzi: al massimo due, uno accanto all'altro. barra: quanto resta del limite, da 0 a 1; null se non c'è un limite.
export function tempo(c, adesso, riapre = null) {
  if (c.ex.attivo) {
    const { minuti, video } = c.ex.conf, resta = c.ex.resta, poco = minuti < Infinity && resta <= minuti * (1 - POCO.limite), p = [];
    if (video < Infinity) { const n = Math.max(1, c.ex.visti.length) + ' di ' + video; p.push({ grande: n, sotto: c.ex.tipo === 'permesso' ? 'video del permesso' : 'video extra', riga: (c.ex.tipo === 'permesso' ? 'video del permesso ' : 'video extra ') + n }); }
    if (minuti < Infinity) p.push({ grande: ore(resta), sotto: video < Infinity ? 'al massimo' : 'di ' + nomeEx(c.ex.tipo), riga: ore(resta) + ' di ' + nomeEx(c.ex.tipo), poco });
    return { pezzi: p, barra: minuti < Infinity ? resta / minuti : null, poco };
  }
  const limite = c.tetto < Infinity, poco = limite && c.usati >= c.tetto * POCO.limite, f = fasciaVista(c, adesso), p = [];
  if (limite) p.push({ grande: ore(c.resta), sotto: 'rimasti oggi', riga: ore(c.resta) + ' rimasti', poco });
  // A limite finito la fine della fascia non serve più.
  if (c.resta && f) p.push({ grande: finoTxt(f), sotto: 'fine fascia', riga: 'fino alle ' + finoTxt(f), poco: f[1] - adesso <= POCO.fascia });
  if (c.resta && riapre !== null) p.push({ grande: hh(riapre), sotto: 'riapre', riga: 'riapre alle ' + hh(riapre) });
  return { pezzi: p, barra: limite ? c.resta / c.tetto : null, poco };
}
// Perché adesso è fermo.
export const motivo = (c) => c.fuori ? (c.giorno.pausa ? (c.nome ? 'Oggi niente video per «' + c.nome + '»' : 'Oggi niente video') : c.nome ? 'Fuori orario per «' + c.nome + '»' : 'Fuori orario')
  : 'Hai usato i ' + c.tetto + ' minuti di ' + (c.nome ? '«' + c.nome + '»' : 'oggi');
// Nel menu, con più regole: una riga per ognuna. "riapre" serve solo se è chiusa.
export function rigaTempo(c, adesso, riapre) {
  if (!c) return { corta: 'In pausa' };
  if (c.chiusa) { const r = maiuscola(riapre.txt); return riapre.oggi && c.tetto < Infinity ? { sx: ore(c.resta), dx: riapre.txt } : { sx: r }; }
  const t = tempo(c, adesso), [a, b] = t.pezzi, base = { aperta: true, barra: t.barra, poco: t.poco };
  if (!a) return { ...base, sx: 'Senza limiti' };
  if (c.ex.attivo) return { ...base, sx: c.ex.conf.video < Infinity ? (c.ex.tipo === 'permesso' ? 'Permesso, video ' : 'Video extra ') + a.grande : a.grande, dx: b ? b.grande : c.ex.conf.video < Infinity ? '' : c.ex.tipo === 'permesso' ? 'di permesso' : 'Time Extra', pocoSx: a.poco, pocoDx: b ? b.poco : a.poco };
  return { ...base, sx: b ? a.grande : maiuscola(a.riga), dx: b ? b.riga : '', pocoSx: a.poco, pocoDx: b?.poco };
}
