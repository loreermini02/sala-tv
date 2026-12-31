<script>
  // Quando si è caricata la cronologia, e come cambiarla o cancellarla.
  import { analisi } from '../lib/analisi.svelte.js';
  import { dataTxt } from '../lib/orari.js';
  import { sala } from '../lib/sala.svelte.js';
  let { nuova, cancellata = () => {}, detto = 'Ultimo caricamento:', breve = false } = $props();
  let cancello = $state(false), sicuro = $state();
  $effect(() => { if (cancello) sicuro?.showModal(); });
  async function cancella() { sicuro.close(); await analisi.togli(); sala.avverti('Cronologia cancellata.'); cancellata(); }
</script>
<div class="fila"><span>{detto} <strong>{dataTxt(analisi.dati.caricato)} {analisi.dati.caricato.slice(0, 4)}</strong></span><button class="link" aria-label={breve ? 'Carica una nuova analisi' : undefined} onclick={nuova}>{breve ? 'Carica di nuovo' : 'Carica una nuova analisi'}</button><button class="link" aria-label={breve ? 'Cancella la cronologia' : undefined} onclick={() => { cancello = true; }}>{breve ? 'Cancella' : 'Cancella la cronologia'}</button></div>
{#if cancello}<dialog bind:this={sicuro} aria-labelledby="titolo-cancella" onclose={() => { cancello = false; }}><div class="conferma"><h2 id="titolo-cancella">Cancello la cronologia?</h2><p>Sparisce da questo browser, con l’elenco delle tue iscrizioni, l’analisi e la previsione nelle regole. Interessi, canali e regole che hai salvato restano. Il file che hai scaricato da Google non viene toccato.</p><div class="fila"><button class="tasto forte" onclick={cancella}>Cancella</button><button class="tasto" onclick={() => sicuro.close()}>Torna indietro</button></div></div></dialog>{/if}
<style>
  .fila { gap: 0 14px; margin-top: 4px; color: var(--tenue); }
  .conferma { padding: 24px; }
  h2 { font-size: 24px; }
  .conferma p { margin-top: 8px; }
  .conferma .fila { gap: 8px; margin-top: 18px; }
</style>
