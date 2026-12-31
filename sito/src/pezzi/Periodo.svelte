<script>
  // Quanto indietro guardare nella cronologia.
  import { analisi } from '../lib/analisi.svelte.js';
  import { PERIODI, siPuo } from '../lib/abitudini.js';
</script>
<div role="group" aria-label="Periodo">{#each PERIODI as [k, n] (k)}{const si = $derived(siPuo(k, analisi.giorni))}<button aria-pressed={analisi.periodo === k} disabled={!si} title={si ? undefined : 'Il file comincia ' + analisi.giorni + ' giorni prima'} onclick={() => { analisi.periodo = k; }}>{n}</button>{/each}</div>
<style>
  div { flex: none; display: flex; border: 1px solid var(--bordo); border-radius: 10px; overflow: hidden; background: #fff; }
  button { min-height: 44px; padding: 0 14px; font-weight: 600; }
  button:disabled { opacity: .45; cursor: not-allowed; }
  [aria-pressed=true] { background: var(--prugna3); color: #fff; }
</style>
