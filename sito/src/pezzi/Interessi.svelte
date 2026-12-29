<script>
  // La lista fissa dei temi, divisa per gruppi. Toccando un tema si accende o si spegne.
  import { sala } from '../lib/sala.svelte.js';
  let gruppi = $derived(Object.entries(Object.groupBy(sala.temi, (t) => t.gruppo)));
  let accesi = $derived(new Set(sala.accesi.map((i) => i.tema)));
</script>
{#each gruppi as [nome, temi] (nome)}
  <div role="group" aria-label={nome}>
    <div class="etichetta">{nome}</div>
    <div class="fila">{#each temi as t (t.id)}<button aria-pressed={accesi.has(t.id)} onclick={() => sala.interesse(t.id, accesi.has(t.id) ? null : 'acceso')}>{t.nome}</button>{/each}</div>
  </div>
{/each}
<style>
  [role=group] { padding-top: 16px; }
  button { min-height: 44px; border: 1px solid var(--bordo); border-radius: 10px; padding: 0 14px; background: #fff; font-weight: 600; }
  button:hover { background: var(--riquadro); }
  button[aria-pressed=true] { background: var(--prugna); border-color: var(--prugna); color: #fff; }
</style>
