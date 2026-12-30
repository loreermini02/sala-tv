<script>
  import { sala } from '../lib/sala.svelte.js';
  import { LASCIATO } from '../lib/gusto.js';
  import Griglia from '../pezzi/Griglia.svelte';
  let { quale } = $props();
  const TESTI = { visti: ['Visti', 'I video che hai finito, dal più recente.', 'Qui finiscono da soli i video che guardi fin quasi alla fine.'], archivio: ['Archivio', '', 'Per ora è vuoto.'] };
  let video = $derived(quale === 'visti' ? sala.visti : sala.archivio), dopo = $derived(sala.imp.archivia_dopo);
  let sotto = $derived(quale === 'visti' ? TESTI.visti[1] : (dopo ? 'I video che non hai aperto in ' + dopo + ' giorni' : 'I video che hai archiviato tu') + ', e quelli lasciati a metà da più di ' + LASCIATO + '. Restano qui, fuori dalla Home.');
</script>
<div class="pagina entra">
  <h1>{TESTI[quale][0]}</h1><p>{sotto}</p>
  {#if video.length}<Griglia {video} chiave={quale} primi={6} lungo />{:else}<p class="nota">{TESTI[quale][2]}</p>{/if}
</div>
<style>p { padding: 8px 0 24px; color: var(--tenue); }</style>
