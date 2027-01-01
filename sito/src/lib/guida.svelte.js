// La guida che parte dalla cronologia di YouTube: chiedere il file, ricordarlo quando può essere arrivato, poi scegliere orari, interessi e canali.
// Google ci mette da pochi minuti a qualche giorno: intanto la Sala si usa. Sta in questo browser, come la cronologia.
import { analisi } from './analisi.svelte.js';
import { elenco } from './testi.js';
import { piuGiorni } from './orari.js';
import { tempo } from './tempo.svelte.js';

export const PASSI = ['orari', 'interessi', 'canali'];
const DOVE = 'sala:guida', SCADE = 7;   // giorni in cui Google tiene il file: "about 7 days" (support.google.com/accounts/answer/3024190)
const leggi = () => { try { return JSON.parse(localStorage.getItem(DOVE)) || {}; } catch { return {}; } };

class Guida {
  d = $state.raw(leggi());               // { chiesto: il giorno, dopo: prima di quel giorno non si ricorda, restano: i passi ancora da fare }
  metti(d) { this.d = { ...this.d, ...d }; localStorage.setItem(DOVE, JSON.stringify(this.d)); }
  chiesto = $derived(this.d.chiesto || ''); restano = $derived(this.d.restano || []);
  chiedi() { this.metti({ chiesto: tempo.giorno, dopo: '' }); }
  lascia() { this.metti({ chiesto: '', dopo: '', restano: [] }); }
  comincia() { this.metti({ chiesto: '', dopo: '', restano: PASSI }); }
  fatto(passo) { this.metti({ restano: this.restano.filter((p) => p !== passo) }); }
  domani() { this.metti({ dopo: piuGiorni(tempo.giorno, 1) }); }
  // Per ricordarlo in Home bisogna sapere se la cronologia c'è già; e se i temi erano a metà si riprende da lì.
  serve = $derived(!!this.chiesto || this.restano.length > 0);
  // Che cosa dire in Home: una cosa sola, o niente.
  promemoria = $derived.by(() => {
    if (!this.serve || !analisi.letta || (this.d.dopo && tempo.giorno < this.d.dopo)) return null;
    if (!analisi.c) return !this.chiesto ? null : tempo.giorno > piuGiorni(this.chiesto, SCADE)
      ? { titolo: 'Hai ancora il file di Google?', testo: 'Google lo tiene per circa 7 giorni. Se l’hai scaricato caricalo, altrimenti chiedilo di nuovo.', si: 'Vai al file', dove: 'analisi/nuova' }
      : { titolo: 'È arrivato il file di Google?', testo: 'Google ti scrive quando è pronto. Caricalo qui: ti propongo orari, interessi e canali da quello che guardi già.', si: 'Carica il file', dove: 'analisi/nuova' };
    if (!this.restano.length) return null;
    if (this.restano.length === 1 && this.restano[0] === 'interessi') return !analisi.pronti && analisi.conti.fase !== 'errore' ? null
      : { titolo: analisi.pronti ? 'Ora so di cosa parlano i tuoi video' : 'Non ho finito di riconoscere i temi', testo: analisi.pronti ? 'Scegli quali temi contano di più per te.' : 'Riprendo da dove ero.', si: 'Vai agli interessi', dove: 'guida/interessi' };
    return { titolo: 'Riprendi da dove eri', testo: 'Dalla tua cronologia di YouTube restano da scegliere ' + elenco(this.restano) + '.', si: 'Riprendi', dove: 'guida' };
  });
}
export const guida = new Guida();
