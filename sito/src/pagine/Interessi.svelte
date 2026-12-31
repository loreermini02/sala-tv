<script>
  // L'unico posto dove si decidono gli interessi. Con la cronologia di YouTube si vede anche quanto si guarda di ogni tema e quali canali tornano.
  import { analisi } from '../lib/analisi.svelte.js';
  import { sala } from '../lib/sala.svelte.js';
  import { vai } from '../lib/rotta.svelte.js';
  import Caricata from '../pezzi/Caricata.svelte';
  import Domanda from '../pezzi/Domanda.svelte';
  import Periodo from '../pezzi/Periodo.svelte';
  import Temi from '../pezzi/Temi.svelte';
  analisi.apri();
  const carica = () => vai('analisi/nuova/interessi');
</script>
{#if !analisi.letta}<div class="pagina"></div>
{:else}
  <div class="pagina entra">
    <div class="capo"><div><h1>Interessi</h1><p>Più un tema sta in alto, più i suoi video stanno in alto nella Home e più te ne suggerisco da canali che non segui.</p>{#if analisi.c}<Caricata nuova={carica} />{/if}</div>
      {#if analisi.c}<Periodo />{/if}</div>
    {#if sala.domanda?.tema}<Domanda d={sala.domanda} />{/if}
    <Temi />
    {#if !analisi.c}<div class="riquadro invito"><div><strong>Vuoi partire da quello che guardi?</strong><p>Con la tua cronologia di YouTube qui vedi quanto guardi di ogni tema e quali canali tornano più spesso.</p></div><button class="tasto bianco" onclick={carica}>Carica la cronologia</button></div>{/if}
  </div>
{/if}
<style>
  .capo { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px 24px; margin-bottom: 20px; }
  .capo > div:first-child { flex: 1 1 520px; }
  .capo p { margin-top: 8px; max-width: 68ch; color: var(--tenue); }
  .pagina :global(section + section) { margin-top: 44px; }
  .invito { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; margin-top: 20px; }
  .invito div { flex: 1 1 320px; }
  .invito strong { font-weight: 600; }
  .invito p { color: var(--tenue); }
  .bianco { background: #fff; }
</style>
