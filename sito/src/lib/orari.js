// Orari e limiti. Funzioni pure: niente rete, si provano da sole con "npm run prova".
// Un giorno: { pausa, tutto, fasce: [[da, a]], conLimite, limite }, in minuti. Una fascia che passa la mezzanotte ha la fine oltre 1440.
// Gli interruttori non cancellano nulla: fasce e limite restano da parte e tornano quando si cambia idea.
import { conta, elenco, maiuscola } from './testi.js';

export const GIORNI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];
export const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const EXTRA = { conExtra: false, exTipo: 'minuti', exMin: 15, exVideo: 1, exTetto: 0, exVolte: 3, exAttesa: 60, conPerm: false, peTipo: 'minuti', peMin: 15, peVideo: 1, peTetto: 0, peVolte: 1, peAttesa: 60 };
const GIORNO = { pausa: false, tutto: true, fasce: [[1260, 1380]], conLimite: false, limite: 60, ...EXTRA };
export const COLORI = ['#8E3478', '#D06A1E', '#008C80', '#4A62C9', '#A87400', '#C24B78'], GRIGIO = '#7A6673';
export const colore = (r) => r.generale ? GRIGIO : COLORI[r.colore % COLORI.length];
export const TUTTI = [0, 1, 2, 3, 4, 5, 6];

// Una regola come sta nelle tabelle, con tutto quello che manca. Un giorno vuoto non ha né orari né limiti.
// Prima c'era un Time Extra solo, buono sia a limite finito sia fuori orario. Dove c'è un limite resta Time Extra; dove c'erano solo fasce diventa un permesso.
const VOCI_EX = ['Tipo', 'Min', 'Video', 'Tetto', 'Volte', 'Attesa'];
const separa = (g) => g.conPerm !== undefined || !g.conExtra || g.conLimite ? g : { ...g, conExtra: false, conPerm: true, ...Object.fromEntries(VOCI_EX.filter((k) => g['ex' + k] !== undefined).map((k) => ['pe' + k, g['ex' + k]])) };
// Una regola vale per dei canali oppure per dei temi: "temi" c'è solo nelle seconde.
export const intera = (r, x) => ({ id: r.id, generale: !!r.generale, nome: r.nome || '', colore: r.colore ?? 0, versione: r.versione ?? null,
  attiva: r.generale || x.attiva !== false, eliminata: !!x.eliminata, canali: x.canali || [], temi: x.temi || null, giorni: x.giorni.map((g) => ({ attivo: true, ...GIORNO, ...separa(g) })), eccezioni: (x.eccezioni || []).map(separa) });
export const daSalvare = ({ attiva, canali, temi, giorni, eccezioni }) => ({ attiva, canali, ...(temi && { temi }), giorni, eccezioni: eccezioni.map(({ anche, ...e }) => e) });

// ─── Date, scritte come 2026-12-28 ───
const data = (iso) => new Date(iso + 'T12:00:00Z'), due = (n) => String(n).padStart(2, '0');
export const piuGiorni = (iso, n) => { const d = data(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const SETT = new Map();
export const settimana = (iso) => { let g = SETT.get(iso); if (g === undefined) SETT.set(iso, g = (data(iso).getUTCDay() + 6) % 7); return g; };   // 0 è lunedì
export const dataTxt = (iso, oggi) => Number(iso.slice(8)) + ' ' + MESI[Number(iso.slice(5, 7)) - 1] + (oggi && Math.abs(data(iso) - data(oggi)) > 330 * 864e5 ? ' ' + iso.slice(0, 4) : '');
export const conArt = (prep, iso, oggi) => ([1, 8, 11].includes(Number(iso.slice(8))) ? (prep === 'i' ? 'l’' : prep + 'll’') : prep + 'l ') + dataTxt(iso, oggi);
export const hh = (m) => due(Math.floor(m / 60)) + ':' + due(m % 60);
export const minutiDa = (t) => /^\d\d:\d\d$/.test(t) ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : null;
export const tanti = (n) => n === 1 ? '1 minuto' : n + ' minuti';
export const ore = (m) => { const o = Math.floor(m / 60); return !o ? m + ' min' : o + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); };

// ─── Festività italiane ───
const pasqua = (y) => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), k = h + l - 7 * m + 114; return y + '-' + due(Math.floor(k / 31)) + '-' + due(k % 31 + 1); };
const FESTE = new Map();
export function feste(anno) {
  if (!FESTE.has(anno)) FESTE.set(anno, [['01-01', 'Capodanno'], ['01-06', 'Epifania'], [pasqua(anno), 'Pasqua'], [piuGiorni(pasqua(anno), 1), 'Pasquetta'], ['04-25', 'Liberazione'], ['05-01', 'Festa del lavoro'], ['06-02', 'Festa della Repubblica'], ['08-15', 'Ferragosto'], ['10-04', 'San Francesco'], ['11-01', 'Ognissanti'], ['12-08', 'Immacolata'], ['12-25', 'Natale'], ['12-26', 'Santo Stefano']]
    .map(([d, n]) => [d.length === 5 ? anno + '-' + d : d, n]).sort((p, q) => p[0] < q[0] ? -1 : 1));
  return FESTE.get(anno);
}
export const festa = (e, iso) => feste(Number(iso.slice(0, 4))).find((f) => f[0] === iso && !e.escluse.includes(f[1]));
export const prossimeFeste = (oggi) => { const y = Number(oggi.slice(0, 4)); return [...feste(y), ...feste(y + 1)].filter((f) => f[0] >= oggi && f[0] < piuGiorni(oggi, 365)); };
export const FESTIVI = { id: 'feste', feste: true, nome: 'Festività italiane', escluse: [], attiva: true, ...GIORNO };

// ─── Eccezioni: un giorno con in più nome, date e "attiva". "gg": i giorni della settimana in cui vale; se manca, tutti ───
export const fineDi = (e) => e.al && e.al > e.dal ? e.al : e.dal;
export const ggDi = (e) => e.gg || TUTTI;
const nelPeriodo = (e, iso) => {
  if (e.feste) return !!festa(e, iso);
  if (!e.ogniAnno) return iso >= e.dal && iso <= fineDi(e);
  const g = iso.slice(5), a = e.dal.slice(5), b = fineDi(e).slice(5);
  return a <= b ? g >= a && g <= b : g >= a || g <= b;
};
export const copre = (e, iso) => (!e.gg || e.gg.includes(settimana(iso))) && nelPeriodo(e, iso);
// Le feste cedono il posto a un'eccezione scritta a mano per lo stesso giorno.
export const eccezioneIl = (r, iso) => { const l = r.eccezioni.filter((e) => e.attiva && copre(e, iso)); return l.find((e) => !e.feste) || l[0]; };
// Fino a quando dura un'eccezione che vale oggi.
export const finoA = (e, oggi) => { let g = oggi; for (let n = 0; n < 400 && nelPeriodo(e, piuGiorni(g, 1)); n++) g = piuGiorni(g, 1); return g; };

// ─── Fasce ───
export const aperte = (g) => g.pausa ? [] : g.tutto ? [[0, 1440]] : g.fasce;
export const limiteDi = (g) => g.conLimite ? g.limite : Infinity;
export const unisci = (ff) => ff.filter((f) => f[1] > f[0]).sort((x, y) => x[0] - y[0]).reduce((r, f) => { const u = r.at(-1); if (u && f[0] <= u[1]) u[1] = Math.max(u[1], f[1]); else r.push([...f]); return r; }, []);
export const taglia = (ff) => ff.map((f) => [f[0], Math.min(1440, f[1])]);
export const oltre = (ff) => ff.filter((f) => f[1] > 1440).map((f) => [0, f[1] - 1440]);   // la parte dopo mezzanotte
export const incrocio = (A, B) => A.flatMap((x) => B.map((y) => [Math.max(x[0], y[0]), Math.min(x[1], y[1])])).filter((f) => f[1] > f[0]);
export const lunghe = (ff) => ff.reduce((n, f) => n + f[1] - f[0], 0);
export const fasciaTxt = (f) => hh(f[0]) + '-' + (f[1] === 1440 ? '24:00' : hh(f[1] % 1440));
export const fasceTxt = (ff) => !ff.length ? 'pausa' : ff.some((f) => f[1] - f[0] >= 1440) ? 'tutto il giorno' : ff.map(fasciaTxt).join(', ');
export const limiteTxt = (g) => g.pausa ? '' : g.conLimite ? ', ' + ore(g.limite) : ', senza limite';

// ─── Ancora un po' ───
// Time Extra: dentro la fascia, a limite finito. Permesso: fuori dalle fasce. Ognuno ha i suoi minuti o video, le sue volte e la sua attesa.
// Finisce ai minuti o ai video, al primo dei due che si raggiunge. Tetto e attesa a 0: non ci sono.
export const quanto = (g, k) => ({ video: g[k + 'Tipo'] === 'video' ? g[k + 'Video'] : Infinity, minuti: g[k + 'Tipo'] === 'video' ? g[k + 'Tetto'] || Infinity : g[k + 'Min'], volte: g[k + 'Volte'], attesa: g[k + 'Attesa'] });
export const extraDi = (g) => g.pausa || !g.conExtra || !g.conLimite ? null : quanto(g, 'ex');
export const permessoDi = (g) => g.pausa || !g.conPerm || g.tutto ? null : quanto(g, 'pe');
export const extraStretto = (a, b) => a && b ? { video: Math.min(a.video, b.video), minuti: Math.min(a.minuti, b.minuti), volte: Math.min(a.volte, b.volte), attesa: Math.max(a.attesa, b.attesa) } : null;
export const extraTxt = (x) => x.video < Infinity ? conta(x.video) + (x.minuti < Infinity ? ', al massimo ' + tanti(x.minuti) : '') : tanti(x.minuti);

// ─── Regole per tema ───
// Si aggiungono a quella del canale: un video parte solo se lo permettono tutte, e i suoi minuti contano in ognuna. Così non possono mai contraddirsi.
// Il tema di un video è quello scritto sulla sua scheda. Sotto il 30% la Sala non è sicura, non lo scrive, e qui non conta.
export const SICURO = 30;
export const temaDi = (v) => { const [t, q] = Object.entries(v?.temi || {}).sort((a, b) => b[1] - a[1])[0] || []; return q >= SICURO ? t : null; };

// ─── Quale regola vale ───
// Le regole non hanno un ordine. Quella generale vale per i canali senza una regola loro e, per gli altri, nei giorni che la loro regola non copre.
// Una regola in pausa è come se non ci fosse.
export const valeIl = (r, canale, iso) => r.generale || r.attiva && (r.temi || r.canali.includes(canale)) && r.giorni[settimana(iso)].attivo;
export const regolePer = (regole, canale, iso) => { const l = regole.filter((r) => !r.generale && !r.temi && valeIl(r, canale, iso)); return l.length ? l : [regole.find((r) => r.generale)]; };
export const giornoDi = (r, iso) => eccezioneIl(r, iso) || r.giorni[settimana(iso)];
// Le ore di una regola in un giorno, con quelle che arrivano dalla notte prima. Se la regola della notte prima oggi non vale, le sue ore passano alla prima di oggi.
export function pezziDi(regole, canale, iso, r) {
  const ieri = piuGiorni(iso, -1);
  if (r.temi) return unisci([...taglia(aperte(giornoDi(r, iso))), ...(valeIl(r, null, ieri) ? oltre(aperte(giornoDi(r, ieri))) : [])]);
  const oggi = regolePer(regole, canale, iso);
  return unisci([...taglia(aperte(giornoDi(r, iso))), ...regolePer(regole, canale, ieri).filter((x) => x.id === r.id || r.id === oggi[0].id && !oggi.some((y) => y.id === x.id)).flatMap((x) => oltre(aperte(giornoDi(x, ieri))))]);
}
export const pezzi = (regole, canale, iso) => unisci(regolePer(regole, canale, iso).flatMap((r) => pezziDi(regole, canale, iso, r)));

// ─── Come si dicono i giorni ───
export const giorniTxt = (l, prima = '') => l.length === 7 ? 'ogni giorno' : l.length > 2 && l.at(-1) - l[0] === l.length - 1 ? 'dal ' + GIORNI[l[0]] + (l.at(-1) === 6 ? ' alla domenica' : ' al ' + GIORNI[l.at(-1)]) : prima + elenco(l.map((g) => GIORNI[g]));
export const corto = (g) => maiuscola(GIORNI[g].slice(0, 3));
