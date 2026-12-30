<script>
  // La lista fissa dei temi, divisa per gruppi. Toccando un tema si aggiunge o si toglie; uno tolto, rimesso, torna com'era.
  import { sala } from '../lib/sala.svelte.js';
  let gruppi = $derived(Object.entries(Object.groupBy(sala.temi, (t) => t.gruppo)));
  let miei = $derived(new Set(sala.miei.map((i) => i.tema)));
  const era = (t) => sala.interessi.find((i) => i.tema === t && i.stato === 'rimosso')?.era;
</script>
{#each gruppi as [nome, temi] (nome)}
  <div role="group" aria-label={nome}>
    <div class="etichetta">{nome}</div>
    <div class="fila">{#each temi as t (t.id)}<button aria-pressed={miei.has(t.id)} onclick={() => sala.interesse(t.id, miei.has(t.id) ? null : era(t.id) || 'acceso')}>{t.nome}</button>{/each}</div>
  </div>
{/each}
<style>
  [role=group] { padding-top: 16px; }
  button { min-height: 44px; border: 1px solid var(--bordo); border-radius: 10px; padding: 0 14px; background: #fff; font-weight: 600; }
  button:hover { background: var(--riquadro); }
  button[aria-pressed=true] { background: var(--prugna); border-color: var(--prugna); color: #fff; }
</style>
