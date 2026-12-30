<script>
  // Quando si guarda: sette giorni per ventiquattro ore. Più è scuro, più video si sono aperti a quell'ora.
  import { corto } from '../lib/orari.js';
  import { GIORNI } from '../lib/orari.js';
  import { conta } from '../lib/testi.js';
  let { q } = $props();
  let massimo = $derived(Math.max(1, ...q.flat())), due = (h) => String(h).padStart(2, '0') + ':00';
</script>
<div class="mappa" role="img" aria-label="Quanti video apri in ogni ora della settimana">
  {#each q as ore, g (g)}<div class="g">{corto(g)}</div>{#each ore as n, h (h)}<div class="cella" title="{GIORNI[g]}, dalle {due(h)}: {conta(n)}" style:--quanto="{n ? 22 + 78 * n / massimo : 0}%"></div>{/each}{/each}
  <div></div>{#each [0, 6, 12, 18] as h (h)}<div class="o">{h}</div>{/each}
</div>
<style>
  .mappa { display: grid; grid-template-columns: 38px repeat(24, minmax(0, 1fr)); grid-template-rows: repeat(7, 1fr) 20px; gap: 3px; }
  .cella { min-height: 36px; border-radius: 5px; background: color-mix(in srgb, var(--prugna3) var(--quanto), var(--soffice)); transition: background-color .2s; }
  .g { display: flex; align-items: center; font-size: 14px; color: var(--tenue); }
  .o { grid-column: span 6; font-size: 13px; color: var(--tenue2); }
</style>
