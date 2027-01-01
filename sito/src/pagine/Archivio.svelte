<script>
  // L'Archivio: i video usciti dalla Home.
  import { sala } from '../lib/sala.svelte.js';
  import { LASCIATO } from '../lib/gusto.js';
  import { conta } from '../lib/testi.js';
  import Griglia from '../pezzi/Griglia.svelte';
  let dopo = $derived(sala.imp.archivia_dopo);
</script>
<div class="pagina entra">
  <h1>Archivio</h1><p>Qui stanno i video che archivi tu{dopo ? ', quelli che non apri entro ' + conta(dopo, 'giorno', 'giorni') : ''} e quelli lasciati a metà da più di {LASCIATO} giorni. Per riportarne uno in Home, aprilo e premi «Rimetti in Home».</p>
  {#if sala.archivio.length}<Griglia video={sala.archivio} chiave="archivio" primi={6} lungo />{:else}<p class="nota">Per ora è vuoto.</p>{/if}
</div>
<style>p { padding: 8px 0 24px; color: var(--tenue); }</style>
