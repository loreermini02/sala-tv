// Quello che Supabase ha registrato per la pagina Statistiche: quando si è guardato, e com'era ogni regola.
import { fai } from './rete.js';
import { orologio, tempo } from './tempo.svelte.js';
import { intera, piuGiorni } from './orari.js';
import { oreLocali, versioni } from './statistiche.js';

const IGNOTO = { titolo: 'Video non più nella Sala', canale: '', nome: 'Canale non più nella Sala', logo: null, durata: null, tema: null };
class Guardato {
  pronto = $state(false); errore = $state(false);
  pezzi = $state.raw([]); dati = $state.raw(new Map()); minuti = $state.raw(new Map()); richieste = $state.raw([]); regoleDi = $state.raw(() => []); tolte = $state.raw(new Map());
  // Si rilegge ogni volta che si apre la pagina; intanto resta quello di prima.
  async leggi() {
    this.errore = false;
    try { this.ricevi(await fai('statistiche_sala')); this.pronto = true; } catch (e) { this.errore = true; throw e; }
  }
  ricevi(d) {
    const quando = oreLocali((ms) => orologio(ms, tempo.fuso));
    this.pezzi = d.pezzi.map(([video, da, a, secondi, punto, via]) => { const [giorno, inizio] = quando(da); return { video, giorno, da: inizio, a: inizio + (a - da) / 60, m: secondi / 60, punto, via }; });
    this.dati = new Map(d.pezzi.map(([id]) => [id, d.video[id] || IGNOTO]));
    this.minuti = new Map(d.minuti.map(([giorno, regola, secondi]) => [regola + giorno, secondi / 60]));
    this.richieste = d.extra.map(([giorno, regola, tipo, secondi]) => ({ giorno, regola, tipo, minuti: secondi / 60 }));
    this.regoleDi = versioni(d.regole.map((r) => ({ id: r.regola, dal: r.dal, regola: r.dati && intera({ id: r.regola, generale: r.generale, nome: r.nome, colore: r.colore }, r.dati) })));
    this.tolte = new Map(d.regole.filter((r) => !r.dati).map((r) => [r.regola, piuGiorni(r.dal, -1)]));   // una regola eliminata vale ancora fino a mezzanotte
  }
}
export const guardato = new Guardato();
