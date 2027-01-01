// Quello che c'è su YouTube e non è nella Sala. Costa due delle 100 ricerche al giorno, una per i canali e una per i video: parte solo con Invio o accendendo l'icona.
import { sala } from './sala.svelte.js';
import { fai, tipoDi, DETTI } from './rete.js';
import { eCanale, mettiInFila, piano } from './testi.js';

class Fuori {
  acceso = $state(localStorage.getItem('sala:youtube') !== 'no');   // l'icona nella barra: resta com'è stata lasciata
  per = $state('');                 // le parole dell'ultima ricerca
  cerco = $state(false); errore = $state('');
  canali = $state.raw([]); video = $state.raw([]);
  // Cosa c'era già nella Sala quando si è cercato: resta in alto. Quello che si aggiunge dopo non salta da una lista all'altra mentre la si guarda.
  prima = $state.raw(new Set()); miei = $state.raw(new Set());
  #giro = 0;

  // Con delle parole già scritte, accenderla fa partire la ricerca.
  cambia(q) { this.acceso = !this.acceso; localStorage.setItem('sala:youtube', this.acceso ? 'si' : 'no'); if (this.acceso) this.cerca(q); }
  vale(q) { return this.acceso && !!this.per && piano(q.trim()) === piano(this.per); }
  async cerca(q) {
    q = q.trim();
    if (!q || !this.acceso || (this.vale(q) && (this.cerco || !this.errore))) return;   // la stessa ricerca non si paga due volte
    const giro = ++this.#giro, link = eCanale(q);
    this.per = q; this.cerco = true; this.errore = ''; this.canali = []; this.video = []; this.miei = new Set();
    const prima = this.prima = new Set([...sala.schede, ...sala.seguiti].map((x) => x.id));
    const [c, v] = await Promise.allSettled([link ? fai('trova_canale', { p_testo: q }).then((x) => x ? [x] : []) : fai('cerca_canali', { p_parole: q }), link ? [] : fai('cerca_video', { p_parole: q })]);
    if (giro !== this.#giro) return;
    const canali = mettiInFila(c.value || [], q), video = v.value || [], no = c.reason || v.reason;
    this.miei = new Set([...canali, ...video].map((x) => x.id).filter((id) => prima.has(id)));
    this.canali = canali.filter((x) => !prima.has(x.id)); this.video = video.filter((x) => !prima.has(x.id));
    if (no) this.errore = DETTI[tipoDi(no)] || 'La ricerca non è riuscita. Riprova.';
    this.cerco = false;
  }
}
export const fuori = new Fuori();

// Un video entra nella Sala, dal link o dalla ricerca. Torna cosa non è andato, oppure niente.
export async function aggiungi(id) {
  try {
    if (!await sala.aggiungiVideo(id)) return 'YouTube non lo trova: può essere privato, rimosso o non ancora uscito.';
    const v = sala.perId.get(id);
    sala.avverti('Video aggiunto: è il primo in Home.', v && (() => { sala.foglio = v; }), 'Metti in una playlist');
    return '';
  } catch (x) { return { ytChiave: 'Google rifiuta la chiave di YouTube. Cambiala in Impostazioni.', ytFinite: 'Le richieste a YouTube sono finite per oggi.' }[tipoDi(x)] || 'Non sono riuscita ad aggiungerlo. Riprova tra poco.'; }
}
