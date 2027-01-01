<script>
  // L'unico posto dove si decidono gli interessi. Con la cronologia di YouTube si vede anche quanto si guarda di ogni tema. I canali stanno in Canali.
  import { analisi } from '../lib/analisi.svelte.js';
  import { sala } from '../lib/sala.svelte.js';
  import { ore } from '../lib/orari.js';
  import { conta } from '../lib/testi.js';
  import { DA, FINITI } from '../lib/uso.js';
  import { vai } from '../lib/rotta.svelte.js';
  import Caricata from '../pezzi/Caricata.svelte';
  import Periodo from '../pezzi/Periodo.svelte';
  import Temi from '../pezzi/Temi.svelte';
  analisi.apri();
  const carica = () => vai('analisi/nuova/interessi');
</script>
{#if !analisi.letta}<div class="pagina"></div>
{:else}
  <div class="pagina entra">
    <div class="capo"><h1>Interessi</h1><p>Più un tema sta in alto, più i suoi video stanno in alto nella Home e più te ne suggerisco da canali che non segui.</p></div>
    {#if !analisi.c}<div class="riquadro invito"><div><strong>Vuoi partire da quello che guardi?</strong><p>Con la tua cronologia di YouTube qui vedi quanto guardi di ogni tema, e in Canali quali canali apri più spesso.</p></div><button class="tasto bianco" onclick={carica}>Carica la cronologia</button></div>{/if}
    <dl aria-label="Da dove vengono i numeri">
      <div><dt>Adesso, nella Sala</dt><dd>{sala.uso.finiti ? conta(sala.uso.finiti, 'video finito', 'video finiti') : 'Nessun video finito'} negli ultimi {DA} giorni{sala.uso.finiti ? ', ' + ore(sala.uso.minuti) + ' in tutto' : ''}. {sala.uso.basta ? 'Il conto si aggiorna da solo.' : 'Quando ne avrai finiti ' + FINITI + ', qui vedrai quanto guardi di ogni tema.'}</dd></div>
      {#if analisi.c}<div><dt>Prima, su YouTube</dt><dd><Caricata nuova={carica} detto="{conta(analisi.nel.length, 'video aperto', 'video aperti')}, file del" /></dd><Periodo /></div>{/if}
    </dl>
    <Temi />
  </div>
{/if}
<style>
  dl { margin: 16px 0 20px; }
  dl > div { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 18px; min-height: 48px; border-top: 1px solid var(--riga); }
  dl > div:last-child { border-bottom: 1px solid var(--riga); }
  dt { flex: none; width: 160px; font-weight: 600; }
  dd { flex: 1 1 420px; margin: 0; color: var(--tenue); }
  dd :global(.fila) { margin: 0; }
  .capo p { margin-top: 8px; max-width: 68ch; color: var(--tenue); }
  .pagina :global(section + section) { margin-top: 44px; }
  .invito { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; margin-top: 20px; }
  .invito div { flex: 1 1 320px; }
  .invito strong { font-weight: 600; }
  .invito p { color: var(--tenue); }
  .bianco { background: #fff; }
</style>
