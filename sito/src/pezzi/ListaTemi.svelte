<script>
  // La lista fissa dei temi, divisa per gruppi. Toccando un tema si aggiunge o si toglie; uno tolto, rimesso, torna com'era.
  // Da sola scrive subito nella Sala. ha, premi: chi li tiene, se non è la Sala. accanto: cosa mettere vicino al nome del gruppo.
  import { sala } from '../lib/sala.svelte.js';
  const era = (t) => sala.interessi.find((i) => i.tema === t && i.stato === 'rimosso')?.era;
  let { ha = (t) => miei.has(t), premi = (t) => sala.interesse(t, miei.has(t) ? null : era(t) || 'acceso'), accanto } = $props();
  let gruppi = $derived(Object.entries(Object.groupBy(sala.temi, (t) => t.gruppo)));
  let miei = $derived(new Set(sala.miei.map((i) => i.tema)));
</script>
{#each gruppi as [nome, temi] (nome)}
  <div role="group" aria-label={nome}>
    {#if accanto}{@render accanto(nome, temi)}{:else}<div class="etichetta">{nome}</div>{/if}
    <div class="fila">{#each temi as t (t.id)}<button aria-pressed={ha(t.id)} onclick={() => premi(t.id)}>{t.nome}</button>{/each}</div>
  </div>
{/each}
<style>
  [role=group] { padding-top: 16px; }
  button { min-height: 44px; border: 1px solid var(--bordo); border-radius: 10px; padding: 0 14px; background: #fff; font-weight: 600; }
  button:hover { background: var(--riquadro); }
  button[aria-pressed=true] { background: var(--prugna); border-color: var(--prugna); color: #fff; }
</style>
