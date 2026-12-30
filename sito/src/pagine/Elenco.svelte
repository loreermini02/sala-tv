<script>
  import { sala } from '../lib/sala.svelte.js';
  import { LASCIATO } from '../lib/gusto.js';
  import Griglia from '../pezzi/Griglia.svelte';
  import Interruttore from '../pezzi/Interruttore.svelte';
  let { quale } = $props();
  const TESTI = { visti: ['Cronologia', 'I video che hai guardato, dall’ultimo. Su quelli non finiti la barra dice dove sei arrivato.', 'Qui trovi i video che guardi, finiti o solo iniziati.'], archivio: ['Archivio', '', 'Per ora è vuoto.'] };
  let soloFiniti = $state(false), finiti = $derived(sala.cronologia.filter((v) => v.vista.visto)), misti = $derived(quale === 'visti' && finiti.length > 0 && finiti.length < sala.cronologia.length);
  let video = $derived(quale !== 'visti' ? sala.archivio : soloFiniti && misti ? finiti : sala.cronologia), dopo = $derived(sala.imp.archivia_dopo);
  let sotto = $derived(quale === 'visti' ? TESTI.visti[1] : (dopo ? 'I video che non hai aperto in ' + dopo + ' giorni' : 'I video che hai archiviato tu') + ', e quelli lasciati a metà da più di ' + LASCIATO + '. Restano qui, fuori dalla Home.');
</script>
<div class="pagina entra">
  <h1>{TESTI[quale][0]}</h1><p>{sotto}</p>
  {#if misti}<div class="filtro"><Interruttore riga si={soloFiniti} cambia={(si) => { soloFiniti = si; }} testo="Solo i video finiti" /></div>{/if}
  {#if video.length}<Griglia {video} chiave={quale + soloFiniti} primi={6} lungo />{:else}<p class="nota">{TESTI[quale][2]}</p>{/if}
</div>
<style>
  p { padding: 8px 0 24px; color: var(--tenue); }
  .filtro { max-width: 300px; margin-top: -12px; padding-bottom: 16px; }
</style>
