<script>
  // Un gruppo di temi: un tocco mette sullo stesso ripiano tutti i suoi interessi, poi si correggono uno per uno.
  import { analisi } from '../lib/analisi.svelte.js';
  import { dentro } from '../lib/abitudini.js';
  import Icona from './Icona.svelte';
  import Tendina from './Tendina.svelte';
  let { nome, temi } = $props();
  const PESI = [['automatico', 'Auto'], ['poco', 'Poco'], ['normale', 'Normale'], ['molto', 'Molto']];
  let miei = $derived(temi.filter((t) => dentro(analisi.ripiani[t.id])).map((t) => t.id)), uguale = $derived(miei.every((t) => analisi.ripiani[t] === analisi.ripiani[miei[0]]) ? analisi.ripiani[miei[0]] : null);
  let modo = $derived(uguale ? PESI.find((p) => p[0] === uguale)[1] : 'Pesi diversi');
</script>
<div class="gruppo"><span class="etichetta">{nome}</span>
  {#if miei.length > 1}<Tendina voce="Tutto il gruppo {nome}: {modo}" nome="Quanto pesa tutto il gruppo {nome}" classe="nuda" largo={250} destra>{#snippet testo()}<span class="modo">Tutti: {modo}</span>{/snippet}
    {#snippet children(chiudi)}
      <p class="nota">Vale per i {miei.length} interessi che hai scelto in questo gruppo. Poi puoi cambiarne uno solo.</p>
      <div role="radiogroup" aria-label="Quanto pesa tutto il gruppo">{#each PESI as [k, detto] (k)}<button role="radio" aria-checked={uguale === k} onclick={() => { miei.forEach((t) => analisi.sposta(t, k)); chiudi(); }}>{detto}<span class="segno"><Icona nome="fatto" lato={18} spesso={2.6} /></span></button>{/each}</div>
    {/snippet}
  </Tendina>{/if}
</div>
<style>
  .gruppo { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; }
  .modo { font-size: 15px; }
  .gruppo :global(.nuda) { border-color: transparent; background: none; padding: 0 4px; color: var(--prugna3); gap: 6px; }
  p { padding: 6px 12px 8px; }
  button { width: 100%; display: flex; align-items: center; justify-content: space-between; min-height: 44px; border-radius: 8px; padding: 0 12px; }
  button:hover { background: var(--riquadro); }
  [aria-checked=true] { font-weight: 600; }
  .segno { display: flex; color: var(--prugna3); opacity: 0; }
  [aria-checked=true] .segno { opacity: 1; }
</style>
