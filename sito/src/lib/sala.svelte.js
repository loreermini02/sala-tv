// Lo stato di tutta la Sala. Regola: prima si cambia ciò che si vede, poi si salva.
import { leggi, scrivi, svuota, progetto } from './memoria.js';
import { collegata, collega, sessione, esci, fai, tab, chiedi, tipoDi, ACCESSO } from './rete.js';
import { impara, scegli, daProporre, daCambiare, parti, FINESTRA } from './scelta.js';
import { tempo } from './tempo.svelte.js';
import { piuGiorni } from './orari.js';
import { cittaDi, fusoQui, stessaOra } from './fusi.js';
import { piano, maiuscola, minuscola } from './testi.js';

export const VERSIONE = 5;   // le tabelle che questa pagina si aspetta
const COLONNE = 'id,canale,titolo,durata,pubblicato,lingua,formato,stato,origine,entrato,archivio,temi,di:canali(nome,logo)';
const FOTO = ['imp', 'temi', 'interessi', 'canali', 'filtri', 'orario', 'video', 'visioni', 'playlist', 'consigli', 'storico', 'rifiuti', 'oggi'];
const giorni = (t) => (Date.now() - new Date(t)) / 864e5;
const TINTE = { Tecnologia: '#1C5F9E', Scienza: '#A83A26', Società: '#0B6E61', Sport: '#8A2E5E' };

class Sala {
  internet = $state(navigator.onLine);
  fase = $state('apre');            // apre, avvio, dentro, guasto
  guasto = $state(null);            // quale guasto a tutta pagina
  passo = $state(1);
  riga = $state(null);              // avviso in alto: rete, ytChiave, ytFinite, nonSalvato
  nota = $state.raw(null);          // messaggio breve in basso, con "Annulla" quando si può
  conf = $state.raw(progetto.leggi());
  email = $state('');

  imp = $state.raw({}); temi = $state.raw([]); interessi = $state.raw([]); canali = $state.raw([]); filtri = $state.raw([]);
  video = $state.raw([]); visioni = $state.raw({}); consigli = $state.raw([]); storico = $state.raw([]); rifiuti = $state.raw([]); oggi = $state.raw('');
  playlist = $state.raw([]); foglio = $state.raw(null);   // playlist: { id, nome, ids }; foglio: il video da mettere in una playlist
  cerca = $state(0);                // ricerche di video nuovi in corso
  conti = $state({ fase: '', fatti: 0, tot: 0, scarico: 0 });   // il calcolo delle percentuali

  temaDi = $derived(new Map(this.temi.map((t) => [t.id, t])));
  lingue = $derived(this.imp.lingue_consigli || ['it', 'en']);   // dei consigli; vuoto: nessun consiglio
  accesi = $derived(this.interessi.filter((i) => i.stato === 'acceso'));
  seguiti = $derived(this.canali.filter((c) => c.seguito).sort((a, b) => a.nome.localeCompare(b.nome, 'it')));
  canaleDi = $derived(new Map(this.canali.map((c) => [c.id, c])));

  // Ogni video con tutto quello che serve a mostrarlo, calcolato una volta sola.
  schede = $derived.by(() => this.video.map((v) => this.scheda(v)).sort((a, b) => b.ordine - a.ordine));
  perId = $derived(new Map([...this.perTe, ...this.schede].map((v) => [v.id, v])));
  home = $derived(this.schede.filter((v) => (v.stato === 'nuovo' || v.stato === 'iniziato') && v.catalogo));
  riprendi = $derived(this.schede.filter((v) => v.stato === 'iniziato').sort((a, b) => b.ultima - a.ultima));
  visti = $derived(this.schede.filter((v) => v.vista?.visto).sort((a, b) => new Date(b.vista.visto) - new Date(a.vista.visto)));
  archivio = $derived(this.schede.filter((v) => v.stato === 'archivio'));
  perTe = $derived(this.imp.consigli_accesi === false ? [] : this.consigli.filter((c) => c.giorno === this.oggi && c.esito !== 'non_interessa' && c.dati && !this.visioni[c.video]?.visto && this.vale(c))
    .map((c) => ({ ...this.scheda(c.dati), perTema: c.tema, perche: this.temaDi.get(c.tema)?.nome + ' ' + (c.dati.temi?.[c.tema] ?? '') + '%' })));

  // Regole, minuti di oggi e ora della Sala stanno in tempo.svelte.js.
  get orario() { return tempo.foto(); }
  set orario(d) { tempo.ricevi(d, false); }
  nomeCanale(id) { return this.canaleDi.get(id)?.nome || this.video.find((v) => v.canale === id)?.di?.nome || 'Un canale tolto'; }

  // Un consiglio resta buono finché il suo tema è acceso e la sua lingua è tra quelle scelte.
  vale(c) { return this.accesi.some((i) => i.tema === c.tema) && (!c.dati?.lingua || this.lingue.includes(c.dati.lingua)); }

  // Cosa ha insegnato l'uso: video guardati e "Non mi interessa".
  segnali = $derived([
    ...this.video.filter((v) => v.temi && this.visioni[v.id]).map((v) => { const x = this.visioni[v.id], q = x.visto ? 1 : Math.min(1, x.guardati / (v.durata || 1)); return { temi: v.temi, forza: q * q, giorni: giorni(x.ultima) }; }),
    ...this.rifiuti.map((r) => ({ temi: r.dati?.temi, forza: -1, giorni: giorni(r.proposto) }))]);
  forze = $derived(impara(this.accesi, this.segnali));   // quanto pesa adesso ogni interesse
  parti = $derived(parti(this.forze));

  // Un peso scelto a mano che non corrisponde più a quello che si guarda.
  cambio = $derived.by(() => {
    if (this.imp.consigli_accesi === false) return null;
    const suoi = {};
    for (const x of this.storico) { const s = suoi[x.tema] ??= { quanti: 0, finiti: 0 }; s.quanti++; if (this.visioni[x.video]?.visto) s.finiti++; }
    return daCambiare(this.accesi.map((i) => ({ ...i, daGiorni: giorni(i.peso_dal) })), this.segnali, suoi);
  });
  // Quello che la Sala chiede, una domanda per volta: cambiare un peso, o aggiungere un tema che si guarda spesso. Senza un sì non cambia niente.
  domanda = $derived.by(() => {
    const c = this.cambio, di = (t) => minuscola(this.temaDi.get(t)?.nome || '');
    if (c) {
      const i = this.interessi.find((x) => x.tema === c.tema), da = maiuscola(c.da), a = maiuscola(c.a);
      return { tema: c.tema, txt: 'Ultimamente guardi ' + (c.piu ? 'più' : 'meno') + ' video di ' + di(c.tema), siTxt: 'Sì, metti ' + a, noTxt: 'No, lascia ' + da,
        nota: 'Nelle ultime tre settimane' + (c.piu ? ' ne hai finiti ' + c.finiti + '. Vuoi che pesi di più?' : ', su ' + c.proposti + ' consigliati, ' + (!c.finiti ? 'non ne hai finito nessuno' : c.finiti === 1 ? 'ne hai finito 1' : 'ne hai finiti ' + c.finiti) + '. Vuoi che pesi di meno?') + ' Passa da ' + da + ' a ' + a + '.',
        si: () => { this.pesa(c.tema, c.a); this.avverti(maiuscola(di(c.tema)) + ' ora pesa ' + a + '.', () => { this.rifai(); this.ritocca(c.tema, { peso: i.peso, peso_dal: i.peso_dal }); }); },
        // Dopo un no se ne riparla tra due mesi.
        no: () => { this.ritocca(c.tema, { peso_dal: new Date(Date.now() + (60 - FINESTRA) * 864e5).toISOString() }); this.avverti('Va bene, ' + di(c.tema) + ' resta a ' + da + '.'); } };
    }
    const p = daProporre(this.segnali, new Set(this.interessi.filter((i) => i.stato !== 'rifiutato' || giorni(i.dal) < 90).map((i) => i.tema)));
    return p && { txt: 'Ultimamente guardi video di ' + di(p.tema), nota: 'Ne hai finiti ' + p.video + ' nell’ultimo mese. Lo aggiungo ai tuoi interessi?', siTxt: 'Sì, aggiungilo', noTxt: 'No',
      si: () => this.interesse(p.tema, 'acceso'), no: () => this.interesse(p.tema, 'rifiutato') };
  });

  scheda(v) {
    const vista = this.visioni[v.id], can = this.canaleDi.get(v.canale), top = Object.entries(v.temi || {}).sort((a, b) => b[1] - a[1]), tema = top[0]?.[1] >= 30 ? this.temaDi.get(top[0][0]) : null;   // sotto il 30% la Sala non è sicura e non lo scrive
    const dopo = this.imp.archivia_dopo, vecchio = v.archivio !== 'tenuto' && dopo > 0 && giorni(v.entrato) > dopo;
    const stato = v.stato !== 'ok' ? 'rotto' : vista?.visto ? 'visto' : vista?.punto > 20 ? 'iniziato' : v.archivio === 'archiviato' || vecchio ? 'archivio' : 'nuovo';
    return { ...v, guaio: v.stato, stato, vista, tema: tema?.nome, quota: top[0]?.[1], top, tinta: TINTE[tema?.gruppo] || '#6B5264', nome: can?.nome || v.di?.nome || 'Canale', logo: can?.logo || v.di?.logo, seguito: !!can?.seguito,
      catalogo: v.origine === 'singolo' || (v.origine === 'canale' && !!can?.seguito), ordine: +new Date(v.origine === 'singolo' ? v.entrato : v.pubblicato || v.entrato), ultima: vista ? +new Date(vista.ultima) : 0,
      cerca: piano([v.titolo, can?.nome || v.di?.nome, ...top.filter((t) => t[1] >= 20).map((t) => this.temaDi.get(t[0])?.nome)].join(' ')) };
  }

  // ─── Apertura ───
  async avvia() {
    const arrivo = new URLSearchParams(location.hash.replace(/^#\/?/, '')), scaduto = arrivo.has('error_code') || arrivo.has('error');
    if (scaduto) history.replaceState(null, '', location.pathname);
    if (!this.conf) { if (arrivo.has('access_token')) { history.replaceState(null, '', location.pathname); return this.rompi('altrove'); } this.fase = 'avvio'; return; }
    // Subito quello che c'era l'ultima volta; intanto si chiede il resto.
    const foto = localStorage.getItem(ACCESSO) && await leggi('foto:' + this.conf.url);
    if (foto) { for (const k of FOTO) if (foto[k] !== undefined) this[k] = foto[k]; if (this.pronta()) this.fase = 'dentro'; }
    if (scaduto) return this.rompi('link');
    if (this.internet) await this.collegati(!!foto);   // altrimenti c'è un avviso solo; si riparte da sola quando torna
  }
  async collegati(foto) {
    try {
      await collega(this.conf, (che, s) => this.cambiaAccesso(che, s));
      if (!await sessione()) { if (foto) this.rompi('accesso'); else { this.fase = 'avvio'; this.passo = 3; } return; }
      await this.entra();
    } catch (e) { this.inciampa(e, true); }
  }
  pronta() { return !!this.imp.chiave_youtube_fine && (this.interessi.length > 0 || this.seguiti.length > 0 || localStorage.getItem('sala:avvio') === 'fatto'); }
  cambiaAccesso(che, s) {
    if (che === 'SIGNED_IN' && s && (this.fase === 'avvio' && this.passo === 3 || this.guasto === 'accesso' || this.guasto === 'link')) this.entra().catch((e) => this.inciampa(e, true));
    if (che === 'SIGNED_OUT' && this.fase === 'dentro') this.rompi('accesso');
  }
  entrando = null;
  entra() {
    return this.entrando ??= (async () => {
      await this.svuotaCoda();
      if (!await this.aggiorna()) {   // tabelle vuote: la prima volta la Sala va presa
        if (!await fai('prendi_sala')) return this.rompi('altrui');
        await this.aggiorna();
      }
      this.guasto = null;
      if (this.pronta()) { this.fase = 'dentro'; this.lavora(); }
      else { this.fase = 'avvio'; this.passo = this.imp.chiave_youtube_fine ? 5 : 4; }
    })().finally(() => { this.entrando = null; });
  }
  rompi(quale) { this.guasto = quale; this.fase = 'guasto'; }
  // Un posto solo per ogni guasto: a tutta pagina se senza non si va avanti, altrimenti una riga in alto.
  inciampa(e, apertura = false) {
    const t = tipoDi(e);
    if (t === 'errore' || !(e?.codice || e?.stato)) console.warn('Sala:', e?.message || e);
    if (['tabelle', 'chiaveSb', 'accesso'].includes(t)) this.rompi(t);
    else if (t === 'rete' && apertura) this.rompi('supabase');
    else if (apertura) this.rompi('errore');
    else this.riga = t === 'errore' ? 'nonSalvato' : t;
    return t;
  }
  async ricomincia() { this.fase = 'apre'; this.guasto = null; await this.avvia(); }
  async cambia(conf) { this.conf = conf; progetto.scrivi(conf); await collega(conf, (che, s) => this.cambiaAccesso(che, s)); }
  async esci() { await esci(); await svuota(); progetto.scrivi(null); localStorage.removeItem('sala:avvio'); location.hash = ''; location.reload(); }

  // ─── Dati ───
  async aggiorna() {
    const tutti = async () => {
      let v = [], n;
      do { n = await chiedi(tab('video').select(COLONNE + ',v:visioni(video),p:playlist_video(video)').eq('tolto', false).or('origine.neq.consiglio,v.not.is.null,p.not.is.null').order('entrato', { ascending: false }).order('id').range(v.length, v.length + 999)); v = v.concat(n); } while (n.length === 1000);
      return v;
    };
    const da = new Date(Date.now() - 60 * 864e5).toISOString();
    const [ver, imp, temi, interessi, canali, filtri, orario, video, visioni, playlist, consigli, rifiuti, storico] = await Promise.all([
      fai('versione_sala'), chiedi(tab('impostazioni').select('*')), chiedi(tab('temi').select('id,nome,gruppo,descrizione').order('ordine')), chiedi(tab('interessi').select('*')),
      chiedi(tab('canali').select('*').eq('seguito', true)), chiedi(tab('filtri').select('*')), fai('tempo_sala'), tutti(), chiedi(tab('visioni').select('*').limit(5000)), chiedi(tab('playlist').select('id,nome,v:playlist_video(video,posto)').order('creata')),
      chiedi(tab('consigli').select('*,dati:video(' + COLONNE + ')').order('proposto', { ascending: false }).limit(60)), chiedi(tab('consigli').select('video,proposto,dati:video(temi)').eq('esito', 'non_interessa').gte('proposto', da)),
      chiedi(tab('consigli').select('video,tema,giorno').gte('proposto', new Date(Date.now() - FINESTRA * 864e5).toISOString()))]);
    if (ver < VERSIONE) throw Object.assign(new Error('tabelle'), { codice: 'PGRST202', stato: 404 });
    if (!imp.length) return false;
    Object.assign(this, { imp: imp[0], temi, interessi, canali, filtri, video, visioni: Object.fromEntries(visioni.map((x) => [x.video, x])), playlist: playlist.map(({ v, ...p }) => ({ ...p, ids: v.sort((a, b) => a.posto - b.posto).map((x) => x.video) })), consigli: consigli.reverse(), rifiuti, oggi: orario.giorno, storico });
    tempo.ricevi(orario);
    // Un canale può stare in una regola anche se non lo si segue più.
    const altri = [...new Set(tempo.scelte.ora.flatMap((r) => r.canali))].filter((id) => !this.canaleDi.has(id));
    if (altri.length) this.canali = [...canali, ...await chiedi(tab('canali').select('*').in('id', altri))];
    this.riga = imp[0].errore_youtube ? 'yt' + { chiave: 'Chiave', finite: 'Finite', rete: 'Rete' }[imp[0].errore_youtube] : null;
    this.ultima = Date.now();
    this.ricorda();
    return true;
  }
  ultima = 0;
  async rinfresca(subito) {
    if (this.fase !== 'dentro' || document.hidden || (!subito && Date.now() - this.ultima < 3e5)) return;
    try { await this.svuotaCoda(); await this.aggiorna(); this.lavora(); } catch (e) { this.inciampa(e); }
  }
  ricorda() {
    clearTimeout(this.tFoto);
    this.tFoto = setTimeout(() => scrivi('foto:' + this.conf.url, Object.fromEntries(FOTO.map((k) => [k, this[k]]))), 600);
  }

  // Le modifiche si mettono in fila: se manca la rete restano sul computer e partono dopo.
  coda = null; letta = null; inFila = null;
  leggiCoda() { return this.letta ??= leggi('coda').then((c) => { this.coda = c || []; }); }
  // La fila si scrive subito: chiudendo la Sala senza rete non si perde niente.
  async salva(op) { await this.leggiCoda(); this.coda.push(op); this.ricorda(); await scrivi('coda', this.coda); return this.svuotaCoda(); }
  svuotaCoda() {
    return this.inFila ??= (async () => {
      await collegata;
      await this.leggiCoda();
      while (this.coda.length) {
        const { t, a, v, su, dove, f } = this.coda[0];
        await scrivi('coda', this.coda);
        try {
          if (f) await fai(f, v);
          else { let q = a === 'upsert' ? tab(t).upsert(v, { onConflict: su }) : a === 'delete' ? tab(t).delete() : tab(t).update(v); for (const [k, x] of Object.entries(dove || {})) q = q.eq(k, x); await chiedi(q); }
          this.coda.shift();
          if (this.riga === 'rete' || this.riga === 'nonSalvato') this.riga = null;
        } catch (e) {
          if (this.inciampa(e) === 'rete') { clearTimeout(this.tCoda); this.tCoda = setTimeout(() => this.svuotaCoda(), 1e4); break; }
          this.coda.shift();
        }
      }
      await scrivi('coda', this.coda);
    })().finally(() => { this.inFila = null; });
  }

  // ─── Quello che si può fare ───
  avverti(testo, annulla, nome = 'Annulla') { clearTimeout(this.tNota); this.nota = { testo, annulla, nome }; this.tNota = setTimeout(() => { this.nota = null; }, annulla ? 8000 : 5000); }
  modifica(id, d) { this.video = this.video.map((v) => v.id === id ? { ...v, ...d } : v); this.consigli = this.consigli.map((c) => c.video === id && c.dati ? { ...c, dati: { ...c.dati, ...d } } : c); }

  interesse(tema, stato) {
    const c = this.interessi.find((i) => i.tema === tema), dal = new Date().toISOString();
    this.interessi = stato ? [...this.interessi.filter((i) => i !== c), { peso: 'automatico', peso_dal: dal, ...c, tema, stato, dal }] : this.interessi.filter((i) => i !== c);
    if (stato === 'acceso' && c?.stato !== 'acceso') this.daCercare++;
    this.rifai();
    return this.salva(stato ? { t: 'interessi', a: 'upsert', su: 'tema', v: { tema, stato, dal } } : { t: 'interessi', a: 'delete', dove: { tema } });
  }
  impostazione(d) { this.imp = { ...this.imp, ...d }; return this.salva({ t: 'impostazioni', a: 'update', v: d, dove: { unico: true } }); }

  // Il fuso delle regole cambia da domani. "fusoNuovo": quello scelto che aspetta mezzanotte.
  fusoNuovo = $derived(this.imp.fuso_domani && this.imp.fuso_domani !== tempo.fuso && this.imp.fuso_domani_dal > tempo.giorno ? this.imp.fuso_domani : null);
  cambiaFuso(f) {
    const prima = { fuso: this.imp.fuso, fuso_domani: this.imp.fuso_domani, fuso_domani_dal: this.imp.fuso_domani_dal };
    this.impostazione(f === tempo.fuso ? { fuso: f, fuso_domani: null, fuso_domani_dal: null } : { fuso: tempo.fuso, fuso_domani: f, fuso_domani_dal: piuGiorni(tempo.giorno, 1) });
    if (f !== tempo.fuso) this.avverti('Da domani le regole seguono l’ora di ' + cittaDi(f) + '.', () => this.impostazione(prima));
  }
  fusoVisto = $state(localStorage.getItem('sala:fuso') || '');
  // Il computer è su un'altra ora: si chiede una volta per ogni posto.
  altrove = $derived.by(() => { const qui = fusoQui(); tempo.giorno; return this.fase === 'dentro' && tempo.scelte.ora.some((r) => r.giorni.some((g) => !g.tutto || g.conLimite || g.pausa)) && qui !== this.fusoVisto && !this.fusoNuovo && !stessaOra(qui, tempo.fuso) ? { qui, citta: cittaDi(qui), la: cittaDi(tempo.fuso) } : null; });
  restaFuso() { this.fusoVisto = fusoQui(); localStorage.setItem('sala:fuso', this.fusoVisto); }

  pesa(tema, peso) {
    if (this.interessi.find((i) => i.tema === tema)?.peso === peso) return;
    this.rifai();
    return this.ritocca(tema, { peso, peso_dal: new Date().toISOString() });
  }
  ritocca(tema, d) { this.interessi = this.interessi.map((i) => i.tema === tema ? { ...i, ...d } : i); return this.salva({ t: 'interessi', a: 'update', v: d, dove: { tema } }); }
  // Ogni scelta sui consigli rifà la lista di oggi.
  consiglia(d) {
    if (d.lingue_consigli?.some((l) => !this.lingue.includes(l))) this.daCercare += this.accesi.length;   // una lingua nuova si cerca subito
    this.rifai();
    return this.impostazione(d);
  }
  daRifare = $state(false);
  rifai() { this.daRifare = true; clearTimeout(this.tInt); this.tInt = setTimeout(() => this.lavora(), 1200); }

  async segui(c) {
    this.canali = [...this.canali.filter((x) => x.id !== c.id), { quanti: 0, ogni: 'settimana', ...c, seguito: true, attivo: true, arriva: true }];
    try { await fai('segui_canale', { p_id: c.id }); await this.aggiorna(); this.lavora(); }
    catch (e) { this.canali = this.canali.filter((x) => x.id !== c.id); throw e; }
  }
  // Le iscrizioni di YouTube, tre canali per volta. Se qualcosa si ferma, quelli che mancano si possono riprendere.
  importo = $state.raw(null);
  async importa(lista, prima) {
    if (this.importo?.va) return;
    const coda = [...lista], restano = []; let x = { va: true, fatti: 0, tot: lista.length, messi: prima?.messi || 0, spariti: prima?.spariti || [], restano, perche: '' };
    const dillo = (d) => { this.importo = x = { ...x, ...d }; };
    dillo({});
    const giro = async () => {
      for (let c; !x.perche && (c = coda.shift());) {
        try { await fai('segui_canale', { p_id: c.id }); dillo({ messi: x.messi + 1, fatti: x.fatti + 1 }); }
        catch (e) { if (/non trovato/i.test(e?.message)) dillo({ spariti: [...x.spariti, c.nome], fatti: x.fatti + 1 }); else { restano.push(c); dillo({ perche: x.perche || tipoDi(e) }); } }
      }
    };
    await Promise.all([giro(), giro(), giro()]);
    try { await this.aggiorna(); this.lavora(); } catch (e) { this.inciampa(e); }
    dillo({ va: false, restano: [...restano, ...coda] });
  }
  canale(id, d) { this.canali = this.canali.map((c) => c.id === id ? { ...c, ...d } : c); return this.salva({ t: 'canali', a: 'update', v: d, dove: { id } }); }
  nonSeguire(c) {
    this.canale(c.id, { seguito: false });
    this.avverti('Non segui più ' + c.nome + '.', () => this.canale(c.id, { seguito: true }));
  }
  filtro(f) { this.filtri = this.filtri.some((x) => x.id === f.id) ? this.filtri.map((x) => x.id === f.id ? f : x) : [...this.filtri, f]; return this.salva({ t: 'filtri', a: 'upsert', su: 'id', v: f }); }
  togliFiltro(id) { this.filtri = this.filtri.filter((x) => x.id !== id); return this.salva({ t: 'filtri', a: 'delete', dove: { id } }); }

  // ─── Playlist ───
  videoDi(p) { return p.ids.map((id) => this.perId.get(id)).filter(Boolean); }
  nomeNo(nome, id) { return !nome.trim() ? 'Scrivi un nome.' : this.playlist.some((p) => p.id !== id && piano(p.nome) === piano(nome.trim())) ? 'Hai già una playlist con questo nome.' : ''; }
  #playlist(id, d) { this.playlist = this.playlist.map((p) => p.id === id ? { ...p, ...d } : p); }
  // Un consiglio messo in una playlist entra nella Sala.
  #tieni(v) { if (!this.video.some((y) => y.id === v.id)) this.video = [this.consigli.find((y) => y.video === v.id)?.dati || v, ...this.video]; }
  creaPlaylist(nome, video = [], id = crypto.randomUUID()) {
    this.playlist = [...this.playlist, { id, nome: nome.trim(), ids: video.map((v) => v.id) }]; video.forEach((v) => this.#tieni(v));
    this.salva({ t: 'playlist', a: 'upsert', su: 'id', v: { id, nome: nome.trim() } });
    if (video.length) this.salva({ t: 'playlist_video', a: 'upsert', su: 'playlist,video', v: video.map((v, posto) => ({ playlist: id, video: v.id, posto })) });
  }
  rinominaPlaylist(id, nome) { this.#playlist(id, { nome }); this.salva({ t: 'playlist', a: 'update', v: { nome }, dove: { id } }); }
  eliminaPlaylist(p) {
    const video = this.videoDi(p); this.playlist = this.playlist.filter((x) => x.id !== p.id);
    this.salva({ t: 'playlist', a: 'delete', dove: { id: p.id } });
    this.avverti('«' + p.nome + '» eliminata.', () => this.creaPlaylist(p.nome, video, p.id));
  }
  #ordina(id, ids) { this.#playlist(id, { ids }); return this.salva({ t: 'playlist_video', a: 'upsert', su: 'playlist,video', v: ids.map((video, posto) => ({ playlist: id, video, posto })) }); }
  inPlaylist(id, v, si) {
    const p = this.playlist.find((x) => x.id === id);
    if (si) { this.#tieni(v); return this.#ordina(id, [...p.ids, v.id]); }
    this.#playlist(id, { ids: p.ids.filter((x) => x !== v.id) });
    return this.salva({ t: 'playlist_video', a: 'delete', dove: { playlist: id, video: v.id } });
  }
  togliDa(p, v) { this.inPlaylist(p.id, v, false); this.avverti('Tolto da «' + p.nome + '».', () => this.#ordina(p.id, p.ids)); }
  spostaIn(p, a, b) { return this.#ordina(p.id, p.ids.map((x) => x === a ? b : x === b ? a : x)); }

  segnaVisto(v, si) {
    const x = { punto: 0, guardati: 0, ...this.visioni[v.id], video: v.id, visto: si ? new Date().toISOString() : null, ultima: new Date().toISOString(), ...(si ? {} : { punto: 0 }) };
    this.visioni = { ...this.visioni, [v.id]: x };
    if (!this.video.some((y) => y.id === v.id)) { const c = this.consigli.find((y) => y.video === v.id); if (c?.dati) this.video = [c.dati, ...this.video]; }
    return this.salva({ t: 'visioni', a: 'upsert', su: 'video', v: x });
  }
  archivia(v, si) { const d = { archivio: si ? 'archiviato' : 'tenuto' }; this.modifica(v.id, d); return this.salva({ t: 'video', a: 'update', v: d, dove: { id: v.id } }); }
  togli(v) {
    const prima = this.video;
    this.video = prima.filter((x) => x.id !== v.id);
    this.salva({ t: 'video', a: 'update', v: { tolto: true }, dove: { id: v.id } });
    this.avverti('Video tolto dalla Sala.', () => { this.video = prima; this.salva({ t: 'video', a: 'update', v: { tolto: false }, dove: { id: v.id } }); });
  }
  esito(id, esito) {
    const c = this.consigli.find((x) => x.video === id);
    if (!c || c.esito === esito) return;
    this.consigli = this.consigli.map((x) => x === c ? { ...c, esito } : x);
    this.rifiuti = esito === 'non_interessa' ? [...this.rifiuti, { video: id, proposto: c.proposto, dati: c.dati }] : this.rifiuti.filter((x) => x.video !== id);
    this.salva({ t: 'consigli', a: 'update', v: { esito }, dove: { video: id } });
    if (esito === 'non_interessa') this.avverti('Va bene, ne proporrò meno così.', () => this.esito(id, c.esito));
  }
  async aggiungiVideo(id) { const si = await fai('aggiungi_video', { p_id: id }); if (si) { await this.aggiorna(); this.lavora(); } return si; }

  // ─── Consigli: cerca, valuta, sceglie ───
  daCercare = 0;
  async cercaNuovi() {
    if (this.cerca || this.fase !== 'dentro' || !this.daCercare) return;
    const n = Math.min(8, this.daCercare); this.daCercare = 0;
    this.cerca = n;
    try { await this.svuotaCoda(); while (this.cerca > 0) { await fai('cerca_adesso'); this.cerca--; } }
    catch (e) { this.cerca = 0; this.inciampa(e); }
    this.lavora();
  }
  async lavora() {
    if (this.fase !== 'dentro') return;
    if (this.daCercare) return this.cercaNuovi();
    if (this.lavorando) { this.ancora = true; return; }
    this.lavorando = true;
    try {
      const { valutaTutti } = await import('./valuta.js');
      do { this.ancora = false; await valutaTutti(this); if (!this.cerca) await this.scegliOggi(); } while (this.ancora);
    } catch (e) { this.conti = { ...this.conti, fase: 'errore' }; if (e?.codice || e?.stato) this.inciampa(e); else console.warn('Percentuali:', e?.message || e); }
    this.lavorando = false;
  }
  async scegliOggi() {
    const daCapo = this.daRifare; this.daRifare = false;
    if (this.imp.consigli_accesi === false || !this.accesi.length || !this.lingue.length) return;
    const oggi = await fai('oggi_sala'), diOggi = this.consigli.filter((c) => c.giorno === oggi);
    const settimana = new Date(new Date(oggi) - 7 * 864e5).toISOString().slice(0, 10);
    this.oggi = oggi;
    // Rifacendo la lista restano i consigli già aperti, visti o rifiutati: contano nel numero del giorno.
    const via = daCapo ? diOggi.filter((c) => !c.esito && !this.visioni[c.video]) : [], gia = diOggi.filter((c) => !via.includes(c));
    if (gia.length >= this.imp.consigli_al_giorno && !via.length) return;
    if (via.length) await chiedi(tab('consigli').delete().is('esito', null).in('video', via.map((c) => c.video)));
    const tutti = await chiedi(tab('video').select(COLONNE + ',c:consigli(video),v:visioni(video)').eq('origine', 'consiglio').eq('stato', 'ok').eq('tolto', false).neq('formato', 'short').not('temi', 'is', null).is('c', null).is('v', null)
      .or('lingua.is.null,lingua.in.(' + this.lingue.join(',') + ')').order('entrato', { ascending: false }).limit(400));
    const nuovi = scegli(tutti.filter((v) => !this.canaleDi.get(v.canale)?.seguito), this.forze, this.imp, gia.map((c) => ({ canale: c.dati?.canale, tema: c.tema })), this.storico.filter((c) => c.giorno < oggi && c.giorno >= settimana));
    if (nuovi.length) await chiedi(tab('consigli').upsert(nuovi, { onConflict: 'video', ignoreDuplicates: true }));
    const dati = new Map(tutti.map((v) => [v.id, v])), proposto = new Date().toISOString();
    if (nuovi.length || via.length) this.consigli = [...this.consigli.filter((c) => !via.includes(c)), ...nuovi.map((n) => ({ ...n, giorno: oggi, proposto, esito: null, dati: dati.get(n.video) }))];
    this.storico = [...this.storico.filter((c) => !via.some((x) => x.video === c.video)), ...nuovi.map((n) => ({ ...n, giorno: oggi }))];
    this.ricorda();
  }
}
export const sala = new Sala();

addEventListener('offline', () => { sala.internet = false; });
addEventListener('online', () => { sala.internet = true; if (sala.fase === 'dentro' && !sala.ultima) sala.collegati(true); else if (sala.fase === 'apre' || sala.fase === 'guasto') sala.ricomincia(); else sala.rinfresca(true); });
document.addEventListener('visibilitychange', () => sala.rinfresca());
setInterval(() => sala.rinfresca(), 6e4);
tempo.nuovoGiorno = () => sala.rinfresca(true);
