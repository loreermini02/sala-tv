<script>
  // In Home, finché la guida non è finita: il file da caricare, o quello che resta da scegliere. Si può rimandare o chiudere.
  import { analisi } from '../lib/analisi.svelte.js';
  import { guida } from '../lib/guida.svelte.js';
  import { apre } from '../lib/moto.js';
  import { vai } from '../lib/rotta.svelte.js';
  import { sala } from '../lib/sala.svelte.js';
  $effect(() => { if (guida.serve) analisi.apri(); });
  let p = $derived(guida.promemoria);
  function basta() { const prima = guida.d; guida.lascia(); sala.avverti('Non te lo ricordo più. Lo ritrovi in Interessi e in Regole.', () => guida.metti(prima)); }
</script>
{#if p}<section class="riquadro" aria-label="Promemoria" transition:apre><div><strong>{p.titolo}</strong><p>{p.testo}</p></div>
  <div class="fila"><button class="tasto forte" onclick={() => vai(p.dove)}>{p.si}</button><button class="tasto bianco" onclick={() => guida.domani()}>Ricordamelo domani</button><button class="link" onclick={basta}>Non mi serve</button></div></section>{/if}
<style>
  section { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 24px; margin-bottom: 26px; box-shadow: inset 4px 0 0 var(--arancio); padding-left: 20px; }
  section > div:first-child { flex: 1 1 340px; }
  strong { font-weight: 600; }
  p { color: var(--tenue); }
  .bianco { background: #fff; }
  .link { padding: 0 6px; }
</style>
