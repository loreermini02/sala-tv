// L'orologio della Sala, le regole d'uso e quanto si è guardato oggi.
// L'ora è quella di Supabase: spostare l'orologio del computer non apre niente.
import { intera, temaDi, unisci } from './orari.js';
import { conti, extraFinito } from './conti.js';
import { fai } from './rete.js';

const VUOTA = [{ id: '', generale: true, oggi: { giorni: [{}, {}, {}, {}, {}, {}, {}] } }];   // finché non si sa niente non c'è nessun limite
const FORMATI = new Map();
export function orologio(ms, fuso) {
  let f = FORMATI.get(fuso);
  if (!f) FORMATI.set(fuso, f = new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  const p = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, x.value]));
  return [p.year + '-' + p.month + '-' + p.day, Number(p.hour) * 60 + Number(p.minute)];
}

class Tempo {
  giorno = $state(''); adesso = $state(0);   // la data e i minuti da mezzanotte
  usati = $state.raw({}); extra = $state.raw([]); righe = $state.raw(VUOTA); fuso = $state('Europe/Rome');
  suona = $state.raw(null);                  // il video in riproduzione adesso: { video, canale }
  video = $state.raw(null);                 // il video aperto: { id, canale, libero, guasto, minuti, finito, vivo }
  player = null;                             // come fermarlo e farlo ripartire: { ferma, riparti, chiudi }; chiudi vale solo in piccolo
  chiusi = $state.raw({}); prova = $state(false);   // gli avvisi già visti, per regola; e l'avviso di prova
  sfoglia = $state('');                      // la fine del tempo già vista: finché è la stessa, si può sfogliare

  // Com'erano le regole stamattina e come sono adesso.
  scelte = $derived.by(() => {
    const di = (quale) => this.righe.map((r) => { const passato = r.domani && r.domani_dal <= this.giorno; return intera(r, quale === 'ora' ? r.domani || r.oggi : passato ? r.domani : r.oggi); }).filter((r) => !r.eliminata);
    return { ora: di('ora'), prima: di('prima') };
  });
  // Per ogni regola, l'ultimo Time Extra e l'ultimo permesso di oggi.
  extraDi = $derived.by(() => {
    const r = {};
    for (const e of this.extra) (r[e.regola] ??= {})[e.tipo || 'extra'] = { usati: (r[e.regola][e.tipo || 'extra']?.usati || 0) + 1, visti: e.video, secondi: e.secondi, inCorso: !e.fine, finitoA: e.fine ? orologio(+new Date(e.fine), this.fuso)[1] : null };
    return r;
  });
  k = $derived(conti({ ...this.scelte, oggi: this.giorno || '2026-01-01', adesso: this.adesso, usati: this.usati, extra: this.extraDi }));

  #base = null; #muro = 0; #sec = {}; daRivedere = false; parte = false;
  ms() {
    const muro = Date.now() + this.#muro; if (this.#base === null) return muro;
    const suo = this.#base + performance.now();
    // Il computer ha dormito, o qualcuno ha spostato l'orologio: si richiede l'ora.
    if (Math.abs(muro - suo) > 2e4) { this.daRivedere = true; return Math.max(muro, suo); }
    return suo;
  }
  // Quello che dice Supabase. I secondi non ancora arrivati lassù non si perdono: nello stesso giorno il conto non torna indietro.
  ricevi(d, vivo = true) {
    if (!d?.giorno) return;
    const stesso = d.giorno === this.giorno, usati = { ...d.usati };
    if (stesso) for (const [id, s] of Object.entries({ ...this.usati, ...this.#sec })) usati[id] = Math.max(usati[id] || 0, s);
    if (vivo) { this.#base = d.adesso - performance.now(); this.#muro = d.adesso - Date.now(); this.daRivedere = false; }
    const miei = new Map(this.extra.map((e) => [e.id, e]));
    this.fuso = d.fuso;
    [this.giorno, this.adesso] = orologio(this.ms(), this.fuso);
    const oggi = this.giorno === d.giorno;
    this.#sec = oggi ? { ...usati } : {}; this.usati = oggi ? usati : {};
    this.extra = oggi ? d.extra.map((e) => { const m = miei.get(e.id); return m && m.secondi > e.secondi ? { ...e, secondi: m.secondi, video: [...new Set([...e.video, ...m.video])] } : e; }) : [];
    if (d.regole?.some((r) => r.generale)) this.righe = d.regole;
  }
  foto() { return { giorno: this.giorno, fuso: this.fuso, usati: { ...this.usati, ...this.#sec }, extra: this.extra, regole: this.righe === VUOTA ? [] : this.righe }; }
  async sincronizza() { this.daRivedere = false; this.ricevi(await fai('tempo_sala')); }

  nuovoGiorno = () => {};
  batti() {
    if (!this.giorno) return;
    const [g, m] = orologio(this.ms(), this.fuso);
    if (g !== this.giorno) { this.usati = {}; this.#sec = {}; this.extra = []; this.chiusi = {}; this.giorno = g; this.adesso = m; this.nuovoGiorno(); }
    else if (m !== this.adesso) this.adesso = m;
    if (this.daRivedere) this.sincronizza().catch(() => {});
  }

  // Un secondo guardato: va al Time Extra se è quello che tiene aperto il video, altrimenti al limite della sua regola.
  // Si dice in giro solo quando cambia un minuto: così la pagina non si ridisegna a ogni secondo.
  guarda({ canale, id: video, temi }) {
    const paga = { regole: [], extra: [] };
    for (const c of this.k.diCanale(canale, temaDi({ temi }))) if (c.id) (c.ex.attivo && c.vede(video) ? paga.extra : paga.regole).push(c.id);
    const nuovi = {};
    for (const id of paga.regole) { const s = this.#sec[id] = (this.#sec[id] || 0) + 1; if (s % 60 === 0) nuovi[id] = s; }
    if (Object.keys(nuovi).length) this.usati = { ...this.usati, ...nuovi };
    this.parte = this.extra.some((e) => !e.fine && paga.extra.includes(e.regola) && !e.video.includes(video));   // un video extra conta appena parte
    if (paga.extra.length) this.extra = this.extra.map((e) => paga.extra.includes(e.regola) && !e.fine ? { ...e, secondi: e.secondi + 1, video: e.video.includes(video) ? e.video : [...e.video, video] } : e);
    return paga;
  }
  async usaExtra(c) {
    if (!c.ex.pronto) return;
    await fai('usa_extra', { p_regola: c.id, p_volte: c.ex.conf.volte, p_tipo: c.ex.tipo });
    await this.sincronizza(); this.sfoglia = '';
  }
  // Un permesso finisce anche quando la fascia si apre, un Time Extra quando si chiude.
  extraFiniti(visto) { return this.extra.filter((e) => { const x = this.k.righe.find((y) => y.r.id === e.regola)?.c?.ex; return !e.fine && !!x && (x.tipo !== (e.tipo || 'extra') || extraFinito(e, x.conf, visto, this.suona?.video)); }).map((e) => e.regola); }
  async chiudiExtra(id) {
    this.extra = this.extra.map((e) => e.regola === id && !e.fine ? { ...e, fine: new Date(this.ms()).toISOString() } : e);
    await fai('chiudi_extra', { p_regola: id });
  }

  di(v) { return this.k.diVideo(v.canale, v.id, temaDi(v)); }   // il conto di un video: la regola del canale e quelle del suo tema
  regola(id) { return this.scelte.ora.find((r) => r.id === id) || this.scelte.prima.find((r) => r.id === id); }
  aperto(v) { return this.di(v).tutti.every((c) => c.vede(v.id)); }
  // "Dalle 21:00" sulle copertine ferme. Con una regola sola lo dice già tutta la Sala.
  breve(v) { if (!this.k.piu) return ''; const c = this.di(v); return c.vede(v.id) ? '' : this.k.riapre(c).breve; }
  // Cambia quando finisce un altro pezzo di tempo: allora la schermata di fine torna.
  get fine() { const g = this.k.generale; return this.giorno + '/' + g.ex.tipo + g.ex.usati + '/' + unisci(g.fasce).filter((f) => f[0] <= this.adesso).length; }

  // Salva insieme tutte le regole che cambiano. O vanno tutte, o nessuna.
  async salva(cambiate, elimina = []) { await fai('salva_regole', { p_regole: cambiate, p_elimina: elimina }); await this.sincronizza(); }
}
export const tempo = new Tempo();
setInterval(() => tempo.batti(), 1000);
