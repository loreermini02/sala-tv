// La cronologia di YouTube: sta solo in questo browser. In Supabase vanno solo le scelte che si salvano; per sapere di cosa parla un video si chiede a YouTube, e la risposta non si salva da nessun'altra parte.
import { leggi, scrivi, cancella } from './memoria.js';
import { fai, tipoDi } from './rete.js';
import { sala } from './sala.svelte.js';
import { tempo } from './tempo.svelte.js';
import { MODELLO } from './modello.js';
import { impronta } from './gusto.js';
import { ANNO, MESI3, RIPIANI, abituali, daSala, daiVicini, dentro, pesiTemi, prepara, primo, primoPeriodo, sicuro, storia } from './abitudini.js';

const mediana = (l) => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; };
const PRESUNTI = 10;   // minuti di un video, finché YouTube non dice quanto dura

class Analisi {
  letta = $state(false);                 // si è già guardato se in questo browser c'è una cronologia
  dati = $state.raw(null);               // { caricato, aperti: [{ id, t, canale, titolo }], nomi: { canale: nome }, iscritti: [{ id, nome }], pubblicita, musica }: delle ultime due solo quando, in giorni prima dell'ultimo video
  saputi = $state.raw(new Map());        // di ogni video: { durata, short, tema }. tema: undefined se è ancora da capire, vuoto se è incerto
  loghi = $state.raw({});
  conti = $state.raw({ fase: '', fatti: 0, tot: 0, scarico: 0, perche: '' });   // fase: chiede, scarica, conta, errore; vuota: finito
  periodo = $state(ANNO);
  // Le scelte non ancora salvate. Solo quello che si tocca: il resto è com'è nella Sala.
  mosse = $state.raw({}); interruttori = $state.raw({}); spunte = $state.raw({}); prima = {};

  c = $derived(!!this.dati);
  aperti = $derived(this.dati ? prepara(this.dati.aperti, tempo.fuso) : []);
  lunghi = $derived(this.aperti.filter((v) => !this.saputi.get(v.id)?.short));
  abituali = $derived(abituali(this.lunghi, storia(this.lunghi)));   // gli altri canali, aperti una tantum, contano solo per giorni e orari
  video = $derived(this.lunghi.map((v) => ({ ...v, tema: this.abituali.has(v.canale) && this.saputi.get(v.id)?.tema || '' })));
  short = $derived(this.aperti.filter((v) => v.fa < this.periodo).length - this.video.filter((v) => v.fa < this.periodo).length);
  giorni = $derived(storia(this.video));                       // quanti ne copre il file
  ultimo = $derived(this.video.at(-1)?.giorno ?? 0);           // in che giorno della settimana finisce
  pronti = $derived(this.c && this.conti.fase === '');         // i temi si sanno
  nel = $derived(this.video.filter((v) => v.fa < this.periodo));
  neiTemi(l) { return l.filter((v) => this.abituali.has(v.canale)); }
  // Per le regole: gli ultimi tre mesi, con quanto dura di solito un video di quel canale.
  recenti = $derived.by(() => {
    const l = this.video.filter((v) => v.fa < MESI3), per = Map.groupBy(l, (v) => v.canale), dure = new Map(), minuti = (x) => x.map((v) => this.saputi.get(v.id)?.durata / 60).filter((d) => d > 0);
    const tutte = minuti(l), solita = tutte.length ? mediana(tutte) : PRESUNTI;
    for (const [c, suoi] of per) { const d = minuti(suoi); dure.set(c, d.length ? mediana(d) : solita); }
    return l.map((v) => ({ canale: v.canale, fa: v.fa, giorno: v.giorno, minuto: v.minuto, dura: dure.get(v.canale) }));
  });

  // ─── I ripiani ───
  temi = $derived(this.pronti ? pesiTemi(this.neiTemi(this.video)) : { piccoli: new Set(), quota: new Map() });
  partenza = $derived(daSala(this.temi.quota, sala.interessi));
  ripiani = $derived({ ...this.partenza, ...this.mosse });
  riga = $derived(new Map(sala.interessi.filter((i) => i.stato !== 'rifiutato').map((i) => [i.tema, i])));   // gli interessi che la Sala conosce già, anche rimossi
  inSala(t) { return ['acceso', 'spento'].includes(this.riga.get(t)?.stato); }
  spento(t) { const i = this.riga.get(t); return this.interruttori[t] ?? (i?.stato === 'spento' || (i?.stato === 'rimosso' && i.era === 'spento')); }
  sposta(t, r) {
    if (!RIPIANI.includes(r) || r === this.ripiani[t] || (r === 'altri' && this.riga.has(t))) return;
    if (!dentro(r) && !(t in this.partenza)) { const via = ({ [t]: _, ...resto }) => resto; this.mosse = via(this.mosse); this.interruttori = via(this.interruttori); return; }   // aggiunto dalla lista e tolto prima di salvare: non resta niente
    if (r === 'rimossi') this.prima[t] = this.ripiani[t];   // rimesso, torna dov'era
    this.mosse = { ...this.mosse, [t]: r };
  }
  premi(t) {
    const r = this.ripiani[t];
    if (r === 'altri') this.sposta(t, 'automatico');
    else if (r === 'rimossi') this.sposta(t, this.prima[t] ?? 'automatico');
    else this.interruttori = { ...this.interruttori, [t]: !this.spento(t) };
  }
  // Da «Aggiungi un tema»: entra in Auto, coi Suggeriti accesi. Restituisce come tornare indietro.
  aggiungi(t) {
    const { mosse, interruttori } = this, senza = (o, di) => { const { [t]: _, ...resto } = o; return t in di ? { ...resto, [t]: di[t] } : resto; };
    if (this.spento(t)) this.interruttori = { ...interruttori, [t]: false };
    this.sposta(t, 'automatico');
    return () => { this.mosse = senza(this.mosse, mosse); this.interruttori = senza(this.interruttori, interruttori); };
  }
  // Che cosa cambierebbe nella Sala. Un interesse nuovo cambia anche senza toccarlo; uno rimosso prima ancora di entrare no.
  cambia(t) { const i = this.riga.get(t), r = this.ripiani[t]; return this.inSala(t) ? r !== i.peso || this.spento(t) !== (i.stato === 'spento') : dentro(r); }
  // «Lascia così»: il ripiano non rispecchia quello che si guarda, ma va bene. Se è già quello della Sala si ricorda lì, altrimenti quando si salva.
  zitti = $state.raw({});
  vaBene(t) { const i = this.riga.get(t); if (this.inSala(t) && i.peso === this.ripiani[t]) sala.vaBene(t); else this.zitti = { ...this.zitti, [t]: this.ripiani[t] }; }
  zitto(t) { const i = this.riga.get(t); return this.zitti[t] === this.ripiani[t] || (this.inSala(t) && i.peso === this.ripiani[t] && new Date(i.peso_dal) > Date.now()); }
  cambiati = $derived(Object.keys(this.ripiani).filter((t) => this.cambia(t)));
  toccato = $derived([this.mosse, this.interruttori].some((x) => Object.keys(x).length > 0));

  // ─── I canali ───
  segui(id) { return this.spunte[id] ?? !!sala.canaleDi.get(id)?.seguito; }
  spunta(id) { this.spunte = { ...this.spunte, [id]: !this.segui(id) }; }
  spuntaTutti(ids, si) { this.spunte = { ...this.spunte, ...Object.fromEntries(ids.map((id) => [id, si])) }; }
  iscritti = $derived(new Map((this.dati?.iscritti || []).filter((c) => c.id).map((c) => [c.id, c.nome])));   // su YouTube
  nome(id) { return sala.canaleDi.get(id)?.nome || this.dati?.nomi[id] || this.iscritti.get(id) || 'Canale senza nome'; }
  canale(id) { return { id, nome: this.nome(id), logo: sala.canaleDi.get(id)?.logo || this.loghi[id] }; }
  aggiunti = $derived(Object.keys(this.spunte).filter((id) => this.spunte[id] && !sala.canaleDi.get(id)?.seguito));
  tolti = $derived(Object.keys(this.spunte).filter((id) => !this.spunte[id] && sala.canaleDi.get(id)?.seguito));

  // I loghi veri, 50 canali per volta e solo di quelli che si vedono. Se YouTube non risponde resta la prima lettera.
  chiesti = new Set();
  async prendiLoghi(ids) {
    const mancano = ids.filter((id) => !this.loghi[id] && !sala.canaleDi.get(id)?.logo && !this.chiesti.has(id));
    if (!mancano.length) return;
    mancano.forEach((id) => this.chiesti.add(id));
    try {
      for (let i = 0; i < mancano.length; i += 50) this.loghi = { ...this.loghi, ...Object.fromEntries((await fai('dati_canali', { p_id: mancano.slice(i, i + 50) })).filter((c) => c.logo).map((c) => [c.id, c.logo])) };
      if (this.dati) scrivi('cronologia:loghi', this.loghi);
    } catch (e) { mancano.forEach((id) => this.chiesti.delete(id)); console.warn('Loghi:', e?.message || e); }
  }

  // ─── Il file ───
  apri() {
    return this.leggendo ??= (async () => {
      const [dati, sa, loghi] = await Promise.all([leggi('cronologia'), leggi('cronologia:temi'), leggi('cronologia:loghi')]);
      if (dati) { this.loghi = loghi || {}; this.mostra(dati, sa); }
      this.letta = true;
      if (dati) this.riconosci();
    })();
  }
  mostra(dati, sa) {
    // Se nel frattempo è cambiato il modo di riconoscere i temi, si rifanno; quello che dice YouTube resta buono.
    const buoni = sa?.modello === MODELLO; this.saputi = new Map(sa ? [...sa.di].map(([id, x]) => [id, buoni ? x : { durata: x.durata, short: x.short }]) : []);
    this.dati = dati; this.periodo = primoPeriodo(storia(this.aperti)); this.spunte = {};   // i canali erano quelli del file di prima, gli interessi scelti restano
    this.conti = this.serve() ? { fase: 'chiede', fatti: 0, tot: 0, scarico: 0, perche: '' } : { fase: '', fatti: 0, tot: 0, scarico: 0, perche: '' };
  }
  dimentica() { this.mosse = {}; this.interruttori = {}; this.prima = {}; this.zitti = {}; }
  // Il file nuovo prende il posto di quello di prima. Regole, interessi e canali non si toccano.
  async carica(file) {
    const { leggiTakeout } = await import('./takeout.js'), r = await leggiTakeout(file), fine = r.video.at(-1).t, quando = (l) => l.map((t) => Math.max(0, Math.floor((fine - t) / 864e5))).filter((g) => g < ANNO), nomi = {};
    const aperti = r.video.filter((v) => fine - v.t < (ANNO + 2) * 864e5).map(({ nome, ...v }) => { if (v.canale) nomi[v.canale] = nome; return v; });
    this.ferma();
    const dati = { caricato: tempo.giorno, aperti, nomi, iscritti: r.iscritti.length ? r.iscritti : this.dati?.iscritti || [], pubblicita: quando(r.pubblicita), musica: quando(r.musica) };
    this.letta = true; this.leggendo = Promise.resolve();
    this.mostra(dati, { modello: MODELLO, di: this.saputi });   // di un video già riconosciuto non serve rifare i conti
    await scrivi('cronologia', dati); this.ricorda();
    navigator.storage?.persist?.().catch(() => {});             // si chiede al browser di non buttarla se manca spazio
    this.riconosci();
  }
  // I canali a cui si è iscritti su YouTube, se nel file c'erano: servono a «Importa da YouTube», senza chiedere il file un'altra volta.
  // Prima si teneva solo l'identificativo: di quelli il nome si chiede a YouTube.
  async iscrizioni() {
    await this.apri();
    const l = this.dati?.iscritti || [];
    if (!l.some((c) => typeof c === 'string')) return l;
    const ids = l.map((c) => c.id || c), nomi = { ...this.dati.nomi }, mancano = ids.filter((id) => !nomi[id]);
    for (let i = 0; i < mancano.length; i += 50) for (const c of await fai('dati_canali', { p_id: mancano.slice(i, i + 50) })) nomi[c.id] = c.nome;
    return this.iscrivi(ids.filter((id) => nomi[id]).map((id) => ({ id, nome: nomi[id] })));
  }
  iscrivi(iscritti) { if (this.dati) { this.dati = { ...this.dati, iscritti }; scrivi('cronologia', this.dati); } return iscritti; }
  async togli() { this.ferma(); this.dati = null; this.saputi = new Map(); this.loghi = {}; this.chiesti.clear(); this.spunte = {}; this.dimentica(); await Promise.all(['cronologia', 'cronologia:temi', 'cronologia:loghi'].map(cancella)); }

  // ─── Di cosa parlano ───
  giro = 0;
  ferma() { this.giro++; for (const m of this.accesi || []) m.spegni(); this.accesi = null; }
  // Uno per video, dai più recenti: quelli di cui YouTube non ha ancora detto se sono Short, e quelli dei canali abituali ancora senza tema.
  #unici(buono) { const visti = new Set(); return this.aperti.filter((v) => !visti.has(v.id) && visti.add(v.id) && buono(v, this.saputi.get(v.id))).reverse(); }
  ignoti() { return this.#unici((v, x) => x?.short === undefined); }
  mancano() { return this.#unici((v, x) => !x?.short && x?.tema === undefined && this.abituali.has(v.canale)); }
  serve() { return this.ignoti().length > 0 || this.mancano().length > 0; }
  ricorda() { return scrivi('cronologia:temi', { modello: MODELLO, di: this.saputi }); }
  async riconosci() {
    if (!this.dati || !sala.temi.length || this.accesi || !this.serve()) return;
    const mio = ++this.giro, vale = () => mio === this.giro, di = new Map(this.saputi); this.accesi = [];
    const dillo = (d) => { if (vale()) this.conti = { ...this.conti, perche: '', ...d }; };
    try {
      const { accendi } = await import('./motore.js');
      dillo({ fase: 'chiede', fatti: 0, tot: 0 });
      // Che cosa ne dice YouTube, 50 video per volta e tre domande insieme.
      const sa = new Map();
      const chiedi = async (video) => {
        const ids = [...new Set(video.map((v) => v.id))].filter((id) => !sa.has(id)), gruppi = Array.from({ length: Math.ceil(ids.length / 50) }, (_, i) => ids.slice(i * 50, i * 50 + 50));
        const uno = async () => { for (let g; vale() && (g = gruppi.shift());) { const r = await fai('dati_video', { p_id: g }); for (const x of r) sa.set(x.id, x); for (const id of g) { const x = sa.get(id); if (!x) sa.set(id, null); di.set(id, { ...di.get(id), durata: x?.durata ?? null, short: x?.formato === 'short' }); } } };
        await Promise.all([uno(), uno(), uno()]);
        if (vale()) this.saputi = new Map(di);
      };
      await chiedi([...this.ignoti(), ...this.mancano()]);
      if (vale()) await chiedi(this.mancano());   // tolti gli Short può entrare qualche canale in più
      if (!vale()) return;
      // Poi il modello, un gruppo di video per volta.
      const fila = this.mancano(), tot = fila.length, titolo = (v) => sa.get(v.id)?.titolo || v.titolo, titoli = new Map(); let fatti = 0, detto = 0, salvato = 0;
      for (const v of [...this.aperti].reverse()) { const l = titoli.get(v.canale) || []; if (v.canale && l.length < 5 && titolo(v) && !l.includes(titolo(v))) titoli.set(v.canale, [...l, titolo(v)]); }
      if (!tot) { this.ricorda(); this.ferma(); this.conti = { fase: '', fatti: 0, tot: 0, scarico: 0, perche: '' }; return; }
      dillo({ fase: 'scarica', tot, scarico: 0 });
      const m = await accendi(sala.temi, tot, (scarico) => dillo({ scarico })); if (!vale()) return m.spegni();
      this.accesi.push(m); dillo({ fase: 'conta' });
      const fatto = (id, x) => { di.set(id, { ...di.get(id), ...x }); fatti++; if (Date.now() - detto > 400) { detto = Date.now(); dillo({ fatti }); } };
      while (vale() && fila.length) {
        const buoni = [];
        for (const v of fila.splice(0, m.insieme)) {
          const x = sa.get(v.id);
          if (titolo(v) || titoli.has(v.canale)) buoni.push({ id: v.id, titolo: titolo(v), descrizione: x?.descrizione, parole_chiave: x?.parole_chiave, categoria: x?.categoria, nome: x?.nome || this.dati.nomi[v.canale], titoli: titoli.get(v.canale) || [] });
          else fatto(v.id, { tema: '' });   // non c'è più e Google non dice nemmeno il titolo
        }
        await m.valuta(buoni, (r) => fatto(r.id, { tema: primo(r.temi), temi: r.temi, impronta: r.impronta }));
        if (Date.now() - salvato > 15e3) { salvato = Date.now(); scrivi('cronologia:temi', { modello: MODELLO, di }); }   // chiudendo la Sala si riparte da qui
      }
      if (!vale()) return;
      await this.#vicini(di, vale);
      if (!vale()) return;
      for (const [id, { temi, impronta: i, ...x }] of di) di.set(id, x);
      this.saputi = di; this.ricorda(); this.ferma();
      this.conti = { fase: '', fatti: 0, tot: 0, scarico: 0, perche: '' };
    } catch (e) {
      if (!vale()) return;
      this.saputi = new Map(di); this.ricorda(); this.ferma();
      const t = tipoDi(e); this.conti = { ...this.conti, fase: 'errore', perche: e?.codice || e?.stato !== undefined ? t : 'modello' };
      console.warn('Temi della cronologia:', e?.message || e);
    }
  }
  // Gli incerti guardano i video più simili tra quelli sicuri.
  async #vicini(di, vale) {
    const con = [...di.values()].filter((x) => x.temi), pronto = (x) => ({ temi: x.temi, impronta: impronta(x.impronta) }), sicuri = con.filter((x) => sicuro(x.temi)).map(pronto); let ora = performance.now();
    for (const x of con) if (!x.tema) { x.tema = daiVicini(pronto(x), sicuri); if (performance.now() - ora > 30) { await new Promise((r) => setTimeout(r)); ora = performance.now(); if (!vale()) return; } }
  }

  // ─── Salvare ───
  // Nella guida un pezzo per volta: quello che non si salva resta da parte.
  salva({ temi = true, canali = true } = {}) {
    const scelte = [], nuovi = canali ? this.aggiunti.map((id) => this.canale(id)) : [], via = canali ? this.tolti : [];
    if (temi) for (const [t, r] of Object.entries(this.ripiani)) {
      const i = this.riga.get(t), stato = this.spento(t) ? 'spento' : 'acceso';
      if (r === 'rimossi') { if (i?.stato !== 'rimosso' || this.mosse[t]) scelte.push({ tema: t, stato: 'rimosso', era: stato, peso: dentro(this.prima[t]) ? this.prima[t] : i?.peso || 'automatico' }); }
      else if (this.cambia(t)) scelte.push({ tema: t, stato, era: null, peso: r });
    }
    const zitti = temi ? Object.keys(this.zitti).filter((t) => dentro(this.ripiani[t]) && this.zitti[t] === this.ripiani[t]) : [];
    if (temi) { this.mosse = {}; this.interruttori = {}; this.prima = {}; this.zitti = {}; }
    if (canali) this.spunte = {};
    sala.interessiInsieme(scelte);
    for (const t of zitti) sala.vaBene(t);
    for (const id of via) sala.canale(id, { seguito: false });
    if (nuovi.length) sala.importa(nuovi);
  }
}
export const analisi = new Analisi();
