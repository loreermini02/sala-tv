<script>
  // "Esci", in fondo al menu, con una conferma.
  import { sala } from '../lib/sala.svelte.js';
  import Icona from './Icona.svelte';
  let el = $state();
</script>
<button class="esci" aria-haspopup="dialog" onclick={() => el.showModal()}><Icona nome="esci" />Esci</button>
<dialog bind:this={el} aria-labelledby="esco" onclick={(e) => { if (e.target === el) el.close(); }}>
  <div class="dentro"><h2 id="esco">Esci dalla Sala su questo computer?</h2><p>Serve per entrare con altri dati. Canali, interessi e video visti restano nel tuo Supabase. La cronologia di YouTube caricata qui, invece, si cancella: se ti serve, andrà caricata di nuovo.</p>
    <div class="fila"><button class="tasto forte" onclick={() => sala.esci()}>Sì, esci</button><button class="tasto" onclick={() => el.close()}>Annulla</button></div></div>
</dialog>
<style>
  .dentro { padding: 24px; }
  p { padding: 8px 0 20px; color: var(--tenue); }
</style>
