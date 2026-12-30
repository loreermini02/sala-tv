// Un'aggiunta è un programma a parte che mette nella Sala pagine, pulsanti e sezioni sue.
// La Sala non ne cerca e non ne carica nessuna: se chi serve la pagina ne ha messa una, qui trova posto.
import { untrack } from 'svelte';
import { sala } from './sala.svelte.js';
import { tempo } from './tempo.svelte.js';
import { rotta, vai } from './rotta.svelte.js';

class Aggiunte {
  voci = $state.raw([]);           // voci di menu con la loro pagina: { chiave, nome, forma, mostra(nodo) }
  video = $state.raw([]);          // accanto a ogni video, dopo il segnalibro: (nodo, video, grande)
  impostazioni = $state.raw([]);   // sezioni in fondo alle Impostazioni: (nodo)
  senzaRete = $state.raw(null);    // quello che resta aperto senza internet: { voce, video: Set di id, dettagli(id) }
  accesso = $state.raw(null);      // mandata l'email per entrare, che cosa fare: (nodo). Prende il posto di "Tocca il link nell'email"
  tiene = [];                      // (video) → vero se l'aggiunta ci tiene: un video più adatto dello stesso canale non gli prende il posto
  player = null;                   // (video) → niente, oppure (nodo, opzioni) → un player con gli stessi metodi di quello di YouTube
}
export const aggiunte = new Aggiunte();
// Il posto di un pezzo aggiunto. Quando cambia il video il pezzo si rifà da capo, nel posto vuoto.
// Se il pezzo restituisce una funzione, viene chiamata quando se ne va.
export const pezzo = (f, ...dati) => (nodo) => { const via = untrack(() => f(nodo, ...dati)); return () => { via?.(); nodo.replaceChildren(); }; };
window.Sala = { sala, tempo, rotta, vai, aggiunte, osserva: (f) => $effect.root(() => { $effect(f); }) };
