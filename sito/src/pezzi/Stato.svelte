<script>
  import Icona from './Icona.svelte';
  import { minuto, quando } from '../lib/testi.js';
  let { v, lungo = false } = $props();
  const NOMI = { nuovo: ['Da vedere', 'cerchio'], visto: ['Visto', 'fatto'], archivio: ['In archivio', 'archivio'], rotto: ['Non disponibile', 'via'] };
  let [testo, icona] = $derived(v.stato === 'iniziato' ? ['Riprendi da ' + minuto(v.vista.punto), 'parti'] : v.stato === 'visto' && lungo ? ['Visto ' + quando(v.vista.visto), 'fatto'] : v.stato === 'archivio' && v.meta ? ['Lasciato a ' + minuto(v.vista.punto), 'archivio'] : NOMI[v.stato]);
</script>
<span class={v.stato}><Icona nome={icona} lato={16} spesso={2.6} pieno={v.stato === 'iniziato'} />{testo}</span>
<style>
  span { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 600; }
  span :global(svg) { color: var(--prugna3); }
  .visto, .archivio { color: var(--tenue); }
  .iniziato :global(svg) { color: #C2410C; }
  .rotto, .rotto :global(svg) { color: #A83A26; }
</style>
