// Lo stato di tutta la Sala. Regola: prima si cambia ciò che si vede, poi si salva.
import { leggi, scrivi, svuota, progetto } from './memoria.js';
import { collegata, collega, sessione, esci, fai, tab, chiedi, tipoDi, ACCESSO } from './rete.js';
import { impara, scegli, inTema, daProporre, parti } from './scelta.js';
import { MODELLO } from './modello.js';
import { segnale, routine, casa, impronta, aMeta, LASCIATO } from './gusto.js';
import { GRUPPI } from './colori.js';
import { posto } from './gruppi.js';
import { chiEntra } from './ingresso.js';
import { ATTESA, DA, fuoriPosto, uso } from './uso.js';
import { tempo } from './tempo.svelte.js';
import { piuGiorni } from './orari.js';
import { cittaDi, fusoQui, stessaOra } from './fusi.js';
import { piano, maiuscola, minuscola } from './testi.js';

export const VERSIONE = 10;   // le tabelle che questa pagina si aspetta
const COLONNE = 'id,canale,titolo,durata,pubblicato,lingua,formato,stato,origine,entrato,archivio,temi,di:canali(nome,logo)';
const FOTO = ['imp', 'temi', 'interessi', 'canali', 'filtri', 'orario', 'video', 'visioni', 'playlist', 'consigli', 'storico', 'rifiuti', 'oggi'];
const giorni = (t) => (Date.now() - new Date(t)) / 864e5;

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
  cerca = $state(0);                // ricerche di video da suggerire in corso
  conti = $state({ fase: '', fatti: 0, tot: 0, scarico: 0 });   // il calcolo delle percentuali

  temaDi = $derived(new Map(this.temi.map((t) => [t.id, t])));
  lingue = $derived(this.imp.lingue_consigli || ['it', 'en']);   // dei consigli; vuoto: nessun consiglio
  accesi = $derived(this.interessi.filter((i) => i.stato === 'acceso'));   // quelli che portano Suggeriti
  miei = $derived(this.interessi.filter((i) => i.stato === 'acceso' || i.stato === 'spento'));   // anche senza Suggeriti il peso vale: in Home e per chi entra da un canale con un massimo
  seguiti = $derived(this.canali.filter((c) => c.seguito).sort((a, b) => a.nome.localeCompare(b.nome, 'it')));
  canaleDi = $derived(new Map(this.canali.map((c) => [c.id, c])));

  // Ogni video con tutto quello che serve a mostrarlo, calcolato una volta sola.
  schede = $derived.by(() => this.video.map((v) => this.scheda(v)).sort((a, b) => b.ordine - a.ordine));
  perId = $derived(new Map([...this.perTe, ...this.schede].map((v) => [v.id, v])));
  home = $derived(this.schede.filter((v) => (v.stato === 'nuovo' || v.stato === 'iniziato') && v.catalogo));   // dal più recente
  // La Home secondo la routine. "punto" è com'erano le cose all'apertura: sfogliando l'ordine non cambia.
  punto = $state.raw(null);
  ordine = $state(localStorage.getItem('sala:ordine') === 'recenti' ? 'recenti' : 'routine');
  ordina(o) { this.ordine = o; localStorage.setItem('sala:ordine', o); }
  daiCanali = $derived.by(() => {
    if (this.ordine === 'recenti' || !this.punto) return this.home;
    const p = new Map(this.home.map((v) => [v.id, casa(v, this.punto)]));
    return [...this.home].sort((a, b) => p.get(b.id) - p.get(a.id));   // a pari merito resta il più recente
  });
  riprendi = $derived(this.schede.filter((v) => v.stato === 'iniziato').sort((a, b) => b.ultima - a.ultima));
  cronologia = $derived(this.schede.filter((v) => v.vista?.visto || v.meta).sort((a, b) => b.ultima - a.ultima));   // finiti e iniziati, dall'ultimo guardato
  archivio = $derived(this.schede.filter((v) => v.stato === 'archivio'));
  perTe = $derived(this.imp.consigli_accesi === false ? [] : this.consigli.filter((c) => c.giorno === this.oggi && c.esito !== 'non_interessa' && c.dati && !this.visioni[c.video]?.visto && this.vale(c))
    .map((c) => ({ ...this.scheda(c.dati), perTema: c.tema, perche: this.temaDi.get(c.tema)?.nome + ' ' + (c.dati.temi?.[c.tema] ?? '') + '%', motivo: this.motivo(c.perche) })));

  // Perché questo e non un altro, tra quelli in tema.
  motivo(p) {
    if (!p) return '';
    const pezzi = [p.canale && 'di un canale che finisci spesso', p.simile && 'simile a un video che hai finito', p.durata && (p.canale || p.simile ? 'della durata che finisci di solito' : 'dura quanto i video che finisci di solito')].filter(Boolean);
    return maiuscola(pezzi.join(', '));
  }

  // Regole, minuti di oggi e ora della Sala stanno in tempo.svelte.js.
  get orario() { return tempo.foto(); }
  set orario(d) { tempo.ricevi(d, false); }
  nomeCanale(id) { return this.canaleDi.get(id)?.nome || this.video.find((v) => v.canale === id)?.di?.nome || 'Un canale tolto'; }

  // Un consiglio resta buono finché il suo tema è acceso e la sua lingua è tra quelle scelte.
  vale(c) { return this.accesi.some((i) => i.tema === c.tema) && (!c.dati?.lingua || this.lingue.includes(c.dati.lingua)); }

  // Cosa ha insegnato l'uso: video guardati e "Non mi interessa".
  segnali = $derived([
    ...this.video.filter((v) => v.temi && this.visioni[v.id]).map((v) => segnale(v, this.visioni[v.id], giorni)),
    ...this.rifiuti.map((r) => ({ ...r.dati, id: r.video, forza: -1, giorni: giorni(r.proposto) }))]);
  uso = $derived((tempo.giorno, uso(this.video, this.visioni, Date.now(), this.storico)));   // quanto si guarda ogni tema qui, negli ultimi 30 giorni
  forze = $derived(impara(this.accesi, this.segnali));   // quanto pesa adesso ogni interesse
  forzeMie = $derived(impara(this.miei, this.segnali));
  forzeDi = $derived(Object.fromEntries(this.forzeMie.map((i) => [i.tema, i.forza])));
  parti = $derived(parti(this.forze));

  daQuando = $derived((tempo.giorno, Object.fromEntries(this.miei.map((i) => [i.tema, giorni(i.dal)]))));   // da quanti giorni un interesse è nella Sala
  // Un peso scelto a mano che non corrisponde più a quello che si guarda: la Sala propone di metterlo in Auto, così si adatta da solo. In Home lo chiede dopo tre settimane.
  // E un interesse di cui non si finisce più niente: propone di toglierlo.
  cambio = $derived.by(() => {
    if (this.imp.consigli_accesi === false) return null;
    const da = new Map(this.miei.map((i) => [i.tema, giorni(i.peso_dal)]));
    const [t, c] = [...fuoriPosto(Object.fromEntries(this.miei.map((i) => [i.tema, i.peso])), this.uso, this.forzeDi, this.daQuando)].filter(([t, c]) => !c.pochi && da.get(t) >= ATTESA).sort((a, b) => b[1].quanto - a[1].quanto)[0] || [];
    return t ? { tema: t, ...c } : null;
  });
  // Dopo un no se ne riparla tra due mesi.
  vaBene(tema) { return this.ritocca(tema, { peso_dal: new Date(Date.now() + (60 - ATTESA) * 864e5).toISOString() }); }
  // Quello che la Sala chiede, una domanda per volta: cambiare un peso, o aggiungere un tema che si guarda spesso. Senza un sì non cambia niente.
  domanda = $derived.by(() => {
    const c = this.cambio, di = (t) => minuscola(this.temaDi.get(t)?.nome || '');
    if (c) {
      const i = this.interessi.find((x) => x.tema === c.tema), da = maiuscola(c.ripiano);
      if (c.via) return { txt: maiuscola(di(c.tema)) + ' non ti interessa più?', siTxt: 'Toglilo', noTxt: 'Lascialo',
        nota: 'Negli ultimi due mesi sono arrivati ' + c.arrivati + ' video e non ne hai finito nessuno. Se cambi idea lo ritrovi in Interessi, su «Aggiungi un tema».',
        si: () => { this.interesse(c.tema, 'rimosso'); this.avverti(maiuscola(di(c.tema)) + ' non è più tra i tuoi interessi.', () => { this.interesse(c.tema, i.stato); this.ritocca(c.tema, { dal: i.dal }); }); },
        no: () => { this.vaBene(c.tema); this.avverti('Va bene, ' + di(c.tema) + ' resta tra i tuoi interessi.'); } };
      return { txt: 'Ultimamente guardi ' + (c.piu ? 'più' : 'meno') + ' video di ' + di(c.tema) + ' del previsto', siTxt: 'Metti in Auto', noTxt: 'Lascia in ' + da,
        nota: 'Nell’ultimo mese' + (c.piu ? ', su ' + c.tutti + ' video finiti, ' + c.finiti + ' erano di questo tema' : !c.arrivati ? ' non è arrivato nessun video di questo tema' : (c.arrivati === 1 ? ' è arrivato 1 video' : ' sono arrivati ' + c.arrivati + ' video') + ' di questo tema e ' + (!c.finiti ? 'non ne hai finito nessuno' : c.finiti === 1 ? 'ne hai finito 1' : 'ne hai finiti ' + c.finiti)) + '. Nei tuoi interessi è su ' + da + '. Con Auto decide la Sala quanto spazio dargli, da quello che finisci.',
        si: () => { this.pesa(c.tema, 'automatico'); this.avverti(maiuscola(di(c.tema)) + ' ora è in Auto.', () => { this.rifai(); this.ritocca(c.tema, { peso: i.peso, peso_dal: i.peso_dal }); }); },
        no: () => { this.vaBene(c.tema); this.avverti('Va bene, ' + di(c.tema) + ' resta in ' + da + '.'); } };
    }
    const p = daProporre(this.segnali, new Set(this.interessi.filter((i) => !['rifiutato', 'rimosso'].includes(i.stato) || giorni(i.dal) < 90).map((i) => i.tema)));
    return p && { txt: 'Ultimamente guardi video di ' + di(p.tema), nota: 'Ne hai finiti ' + p.video + ' nell’ultimo mese. Lo aggiungo ai tuoi interessi?', siTxt: 'Sì, aggiungilo', noTxt: 'No',
      si: () => this.interesse(p.tema, 'acceso'), no: () => this.interesse(p.tema, 'rifiutato') };
  });

  scheda(v) {
    const vista = this.visioni[v.id], can = this.canaleDi.get(v.canale), top = Object.entries(v.temi || {}).sort((a, b) => b[1] - a[1]), tema = top[0]?.[1] >= 30 ? this.temaDi.get(top[0][0]) : null;   // sotto il 30% la Sala non è sicura e non lo scrive
    const dopo = this.imp.archivia_dopo, vecchio = v.archivio !== 'tenuto' && dopo > 0 && giorni(v.entrato) > dopo;
    const meta = aMeta(vista), lasciato = meta && giorni(vista.ultima) > LASCIATO;   // iniziato e mai più ripreso: esce da "Da riprendere" e si ritrova in Archivio
    const stato = v.stato !== 'ok' ? 'rotto' : vista?.visto ? 'visto' : lasciato ? 'archivio' : meta ? 'iniziato' : v.archivio === 'archiviato' || vecchio ? 'archivio' : 'nuovo';
    return { ...v, guaio: v.stato, stato, vista, meta, tema: tema?.nome, quota: top[0]?.[1], top, tinta: GRUPPI[tema?.gruppo] || '#6B5264', nome: can?.nome || v.di?.nome || 'Canale', logo: can?.logo || v.di?.logo, seguito: !!can?.seguito,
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
    if (foto) { for (const k of FOTO) if (foto[k] !== undefined) this[k] = foto[k]; if (this.pronta()) this.fase = 'dentro'; await this.assesta(false); }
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
      fai('versione_sala'), chiedi(tab('impostazioni').select('*')), chiedi(tab('temi').select('id,nome,gruppo').order('ordine')), chiedi(tab('interessi').select('*')),
      chiedi(tab('canali').select('*').eq('seguito', true)), chiedi(tab('filtri').select('*')), fai('tempo_sala'), tutti(), chiedi(tab('visioni').select('*').limit(5000)), chiedi(tab('playlist').select('id,nome,v:playlist_video(video,posto)').order('creata')),
      chiedi(tab('consigli').select('*,dati:video(' + COLONNE + ')').order('proposto', { ascending: false }).limit(60)), chiedi(tab('consigli').select('video,proposto,dati:video(temi,canale,durata)').eq('esito', 'non_interessa').gte('proposto', da)),
      chiedi(tab('consigli').select('video,tema,giorno').gte('proposto', new Date(Date.now() - DA * 864e5).toISOString()))]);
    if (ver < VERSIONE) throw Object.assign(new Error('tabelle'), { codice: 'PGRST202', stato: 404 });
    if (!imp.length) return false;
    Object.assign(this, { imp: imp[0], temi, interessi, canali, filtri, video, visioni: Object.fromEntries(visioni.map((x) => [x.video, x])), playlist: playlist.map(({ v, ...p }) => ({ ...p, ids: v.sort((a, b) => a.posto - b.posto).map((x) => x.video) })), consigli: consigli.reverse(), rifiuti, oggi: orario.giorno, storico });
    tempo.ricevi(orario);
    // Un canale può stare in una regola anche se non lo si segue più.
    const altri = [...new Set(tempo.scelte.ora.flatMap((r) => r.canali))].filter((id) => !this.canaleDi.has(id));
    if (altri.length) this.canali = [...canali, ...await chiedi(tab('canali').select('*').in('id', altri))];
    this.riga = imp[0].errore_youtube ? 'yt' + { chiave: 'Chiave', finite: 'Finite', rete: 'Rete' }[imp[0].errore_youtube] : null;
    this.ultima = Date.now();
    // Si ricordano gli ultimi 60 giorni in cui si è aperta la Sala.
    if (!document.hidden && !imp[0].aperture.includes(orario.giorno)) this.impostazione({ aperture: [...imp[0].aperture, orario.giorno].sort().slice(-60) });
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

  // Tolto, un interesse resta da parte con il suo peso e il suo interruttore: rimesso, torna com'era. "stato" vuoto: tolto subito dopo averlo messo, non c'è niente da ricordare.
  interesse(tema, stato) {
    const c = this.interessi.find((i) => i.tema === tema), dal = new Date().toISOString();
    if (!stato && c && c.peso !== 'automatico') stato = 'rimosso';
    const era = stato === 'rimosso' ? (c?.stato === 'spento' ? 'spento' : 'acceso') : null;
    this.interessi = stato ? [...this.interessi.filter((i) => i !== c), { peso: 'automatico', peso_dal: dal, ...c, tema, stato, era, dal }] : this.interessi.filter((i) => i !== c);
    if (stato === 'acceso' && c?.stato !== 'acceso') this.daCercare++;
    this.rifai();
    return this.salva(stato ? { t: 'interessi', a: 'upsert', su: 'tema', v: { tema, stato, era, dal } } : { t: 'interessi', a: 'delete', dove: { tema } });
  }
  // Le scelte fatte nell'analisi della cronologia, tutte insieme: { tema, stato, peso, era }.
  interessiInsieme(scelte) {
    if (!scelte.length) return;
    const dal = new Date().toISOString(), prima = new Map(this.interessi.map((i) => [i.tema, i]));
    const v = scelte.map((s) => { const c = prima.get(s.tema); return { ...s, dal, peso_dal: c?.peso === s.peso ? c.peso_dal : dal }; });
    this.daCercare += v.filter((s) => s.stato === 'acceso' && prima.get(s.tema)?.stato !== 'acceso').length;
    this.interessi = [...this.interessi.filter((i) => !v.some((s) => s.tema === i.tema)), ...v];
    this.rifai();
    return this.salva({ t: 'interessi', a: 'upsert', su: 'tema', v });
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
  // Una regola di ingresso in più, in un gruppo che c'è già o, senza gruppo, da sola in uno nuovo.
  altraRegola(canale, gruppo) {
    const sue = this.filtri.filter((f) => (f.canale || null) === canale), { tra, ...d } = posto(sue, gruppo);
    if (sue.some((f) => (f.tra || 'o') !== tra)) this.unisci(canale, { tra });
    return this.filtro({ id: crypto.randomUUID(), canale, campo: 'titolo', verso: 'si', valore: '', ...d, tra });
  }
  // Come si uniscono le regole di un gruppo ({ lega }) o i gruppi fra loro ({ tra }): "e", valgono tutte, oppure "o", ne basta una.
  unisci(canale, d, gruppo) {
    const v = this.filtri.filter((f) => (f.canale || null) === canale && (!gruppo || (f.gruppo || 1) === gruppo)).map((f) => ({ ...f, ...d })), per = new Map(v.map((f) => [f.id, f]));
    this.filtri = this.filtri.map((f) => per.get(f.id) || f);
    return this.salva({ t: 'filtri', a: 'upsert', su: 'id', v });
  }
  togliFiltro(id) { this.filtri = this.filtri.filter((x) => x.id !== id); return this.salva({ t: 'filtri', a: 'delete', dove: { id } }); }

  // ─── Playlist ───
  videoDi(p) { return p.ids.map((id) => this.perId.get(id)).filter(Boolean); }
  nomeNo(nome, id) { return !nome.trim() ? 'Scrivi il nome della playlist.' : this.playlist.some((p) => p.id !== id && piano(p.nome) === piano(nome.trim())) ? 'Hai già una playlist con questo nome.' : ''; }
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
    this.avverti('Playlist «' + p.nome + '» eliminata.', () => this.creaPlaylist(p.nome, video, p.id));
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
  // Rimesso in Home, un video lasciato a metà torna da riprendere: i suoi 14 giorni ricominciano.
  archivia(v, si) {
    if (!si && v.meta) { const ultima = new Date().toISOString(); this.visioni = { ...this.visioni, [v.id]: { ...this.visioni[v.id], ultima } }; this.salva({ t: 'visioni', a: 'update', v: { ultima }, dove: { video: v.id } }); }
    const d = { archivio: si ? 'archiviato' : 'tenuto' }; this.modifica(v.id, d); return this.salva({ t: 'video', a: 'update', v: d, dove: { id: v.id } });
  }
  // Il tempo è finito mentre andava: non è un video lasciato a metà.
  fermato(id) { if (!this.visioni[id]) return; const fermato = new Date(tempo.ms()).toISOString(); this.visioni = { ...this.visioni, [id]: { ...this.visioni[id], fermato } }; return this.salva({ t: 'visioni', a: 'update', v: { fermato }, dove: { video: id } }); }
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
    if (esito === 'non_interessa') this.avverti('Va bene: suggerirò meno video come questo.', () => this.esito(id, c.esito));
  }
  async aggiungiVideo(id) { const si = await fai('aggiungi_video', { p_id: id }); if (si) { await this.aggiorna(); this.lavora(); } return si; }

  // ─── La routine ───
  // Le impronte si chiedono una volta sola e restano sul computer.
  impronte = null;
  async prendiImpronte(ids, rete = true) {
    if (!this.impronte) { const x = await leggi('impronte'); this.impronte = new Map(x?.modello === MODELLO ? x.di : []); }   // quelle di un altro modello non si confrontano
    const mancano = rete ? [...new Set(ids)].filter((id) => !this.impronte.has(id)) : [];
    for (let i = 0; i < mancano.length; i += 100) for (const x of await chiedi(tab('video').select('id,impronta').in('id', mancano.slice(i, i + 100)).eq('modello', MODELLO).not('impronta', 'is', null))) this.impronte.set(x.id, impronta(x.impronta));
    if (!mancano.length) return;
    if (this.impronte.size > 1500) this.impronte = new Map([...this.impronte].slice(-1000));
    await scrivi('impronte', { modello: MODELLO, di: [...this.impronte] });
  }
  // I video finiti e lasciati da poco, che servono da confronto.
  #esempi() { return this.segnali.filter((s) => s.id && s.giorni < 60 && (s.forza > 0.5 || s.forza < 0)).sort((a, b) => a.giorni - b.giorni).slice(0, 60).map((s) => s.id); }
  // Da rifare solo all'apertura e quando cambia il giorno: poi l'ordine della Home sta fermo.
  daAssestare = true;
  async assesta(rete = true) {
    try {
      const prima = this.impronte?.size;
      await this.prendiImpronte([...this.#esempi(), ...this.home.map((v) => v.id)], rete);
      if (this.daAssestare) this.punto = { ...routine(this.segnali, this.impronte, this.forzeMie), oggi: tempo.giorno, aperture: this.imp.aperture || [], visioni: this.visioni, fuso: tempo.fuso };
      else if (this.impronte.size !== prima) this.punto = { ...this.punto, impronte: this.impronte };   // video nuovi: prendono il loro posto
      if (rete) this.daAssestare = false;
    } catch (e) { console.warn('Ordine della Home:', e?.message || e); }
  }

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
      do {
        this.ancora = false;
        const apertura = this.daAssestare; let guaio;
        if (apertura) await this.assesta();
        try { await valutaTutti(this); } catch (e) { guaio = e; }
        await this.smista(apertura, !!guaio);
        if (guaio) throw guaio;
        await this.assesta();
        if (!this.cerca) await this.scegliOggi();
      } while (this.ancora);
    } catch (e) { this.conti = { ...this.conti, fase: 'errore' }; if (e?.codice || e?.stato) this.inciampa(e); else console.warn('Percentuali:', e?.message || e); }
    this.lavorando = false;
  }
  // I video dei canali che aspettavano di sapere di cosa parlano: chi entra e chi no, in ingresso.js.
  // Un video già aperto, in una playlist, archiviato o tenuto da un'aggiunta non lascia il posto a nessuno.
  async smista(apertura, senza) {
    const tutti = await chiedi(tab('video').select(COLONNE + ',fuori').in('fuori', ['attesa', 'primi']).neq('stato', 'rimosso').order('pubblicato', { ascending: false }).limit(1000));
    if (!tutti.length) return;
    // Se le percentuali non si riescono a calcolare, dopo un giorno si entra lo stesso.
    const pronto = (v) => v.temi || (senza && Date.now() - new Date(v.entrato) > 864e5), mancano = new Set(tutti.filter((v) => !pronto(v)).map((v) => v.canale)), perche = new Map();
    const inFile = new Set(this.playlist.flatMap((p) => p.ids)), tiene = window.Sala?.aggiunte.tiene || [];
    const decisi = tutti.filter((v) => !mancano.has(v.canale)).map((v) => v.id), fermi = decisi.length ? await fai('fermati_da', { p_video: decisi }) : {};
    for (const [id, attesa] of Object.entries(Object.groupBy(tutti, (v) => v.canale))) {
      if (mancano.has(id)) continue;
      const dentro = this.video.filter((v) => v.canale === id && v.origine === 'canale').map((v) => ({ ...v, fermo: !!this.visioni[v.id] || !!v.archivio || inFile.has(v.id) || tiene.some((f) => f(v)) }));
      for (const [v, x] of chiEntra({ c: this.canaleDi.get(id), attesa, dentro, fermi, interessi: this.forzeMie, fuso: tempo.fuso, scambi: apertura })) perche.set(x, [...(perche.get(x) || []), v]);
    }
    for (const [x, ids] of perche) await chiedi(tab('video').update(x === null ? { tolto: false, fuori: null, entrato: new Date().toISOString() } : { tolto: true, fuori: x === 'vecchio' ? null : x }).in('id', ids));
    if (perche.size) await this.aggiorna();
  }
  async fermati(canale) { await collegata; return chiedi(tab('video').select(COLONNE + ',fuori').eq('canale', canale).not('fuori', 'is', null).order('pubblicato', { ascending: false }).limit(60)); }
  // Fatto entrare a mano vale come aggiunto a mano: nessuna regola lo tocca più.
  faiEntrare({ fuori, ...v }) {
    const d = { origine: 'singolo', entrato: new Date().toISOString() };
    this.video = [{ ...v, ...d }, ...this.video.filter((x) => x.id !== v.id)];
    this.avverti('«' + v.titolo + '» è nella Sala.');
    return this.salva({ t: 'video', a: 'update', v: { ...d, tolto: false, fuori: null }, dove: { id: v.id } });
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
    const tutti = await chiedi(tab('video').select(COLONNE + ',c:consigli(video),v:visioni(video)').eq('origine', 'consiglio').eq('stato', 'ok').eq('tolto', false).neq('formato', 'short').not('temi', 'is', null).is('c', null).is('v', null).gte('pubblicato', new Date(Date.now() - 7 * 864e5).toISOString())
      .or('lingua.is.null,lingua.in.(' + this.lingue.join(',') + ')').order('entrato', { ascending: false }).limit(400));
    const adatti = tutti.filter((v) => !this.canaleDi.get(v.canale)?.seguito && inTema(v, this.forze, this.imp));
    if (adatti.length) await this.prendiImpronte([...this.#esempi(), ...adatti.map((v) => v.id)]);
    const nuovi = scegli(adatti, this.forze, this.imp, gia.map((c) => ({ canale: c.dati?.canale, tema: c.tema })), this.storico.filter((c) => c.giorno < oggi && c.giorno >= settimana), routine(this.segnali, this.impronte || new Map(), this.forze));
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
tempo.nuovoGiorno = () => { sala.daAssestare = true; sala.rinfresca(true); };
