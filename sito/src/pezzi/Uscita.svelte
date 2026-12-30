<script>
  // "Esci", in fondo al menu, con una conferma.
  import { sala } from '../lib/sala.svelte.js';
  import Icona from './Icona.svelte';
  let el = $state();
</script>
<button class="esci" aria-haspopup="dialog" onclick={() => el.showModal()}><Icona nome="esci" />Esci</button>
<dialog bind:this={el} aria-labelledby="esco" onclick={(e) => { if (e.target === el) el.close(); }}>
  <div class="dentro"><h2 id="esco">Esci dalla Sala su questo computer?</h2><p>Serve per entrare con altri dati. Canali e video restano nel tuo Supabase.</p>
    <div class="fila"><button class="tasto forte" onclick={() => sala.esci()}>Sì, esci</button><button class="tasto" onclick={() => el.close()}>Annulla</button></div></div>
</dialog>
<style>
  .dentro { padding: 24px; }
  p { padding: 8px 0 20px; color: var(--tenue); }
</style>
