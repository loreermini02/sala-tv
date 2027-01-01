<script>
  // Quando si è caricata la cronologia, e come cambiarla o cancellarla.
  import { analisi } from '../lib/analisi.svelte.js';
  import { dataTxt } from '../lib/orari.js';
  import { sala } from '../lib/sala.svelte.js';
  let { nuova, cancellata = () => {}, detto = 'Ultimo caricamento:' } = $props();
  let cancello = $state(false), sicuro = $state();
  $effect(() => { if (cancello) sicuro?.showModal(); });
  async function cancella() { sicuro.close(); await analisi.togli(); sala.avverti('Cronologia di YouTube cancellata dalla Sala.'); cancellata(); }
</script>
<div class="fila"><span>{detto} <strong>{dataTxt(analisi.dati.caricato)} {analisi.dati.caricato.slice(0, 4)}</strong></span><button class="link" onclick={nuova}>Carica un file nuovo</button><button class="link" aria-label="Cancella la cronologia di YouTube dalla Sala" title="Cancella la cronologia di YouTube dalla Sala" onclick={() => { cancello = true; }}>Cancella</button></div>
{#if cancello}<dialog bind:this={sicuro} aria-labelledby="titolo-cancella" onclose={() => { cancello = false; }}><div class="conferma"><h2 id="titolo-cancella">Cancello la cronologia di YouTube dalla Sala?</h2><p>Da questo browser spariscono l’elenco dei video aperti, le tue iscrizioni e i conti che ne ricavo, come «Quanto guarderesti» nelle regole. Interessi, canali e regole salvati restano, e il file scaricato da Google non viene toccato. Su YouTube non cambia niente.</p><div class="fila"><button class="tasto forte" onclick={cancella}>Cancella</button><button class="tasto" onclick={() => sicuro.close()}>Torna indietro</button></div></div></dialog>{/if}
<style>
  .fila { gap: 0 14px; margin-top: 4px; color: var(--tenue); }
  .conferma { padding: 24px; }
  h2 { font-size: 24px; }
  .conferma p { margin-top: 8px; }
  .conferma .fila { gap: 8px; margin-top: 18px; }
</style>
