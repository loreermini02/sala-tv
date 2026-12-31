<script>
  // Le parole di una regola sul titolo, ognuna nel suo riquadro. Col "+" se ne aggiunge un'altra.
  import { tick } from 'svelte';
  import { piano } from '../lib/testi.js';
  import Icona from './Icona.svelte';
  let { parole, cambia } = $props();
  let scrive = $state(false), nuova = $state(''), campo = $state(), piu = $state();
  // Una virgola separa: incollandone tante insieme, ognuna ha il suo riquadro.
  function metti() {
    const l = [...parole];
    for (const x of nuova.split(',').map((x) => x.trim().replace(/\s+/g, ' '))) if (piano(x) && !l.some((y) => piano(y) === piano(x))) l.push(x);
    nuova = ''; if (l.length > parole.length) cambia(l);
  }
  async function apri() { scrive = true; await tick(); campo.focus(); }
  async function tasto(e) {
    if (e.key === 'Enter' || (e.key === ',' && nuova.trim())) { e.preventDefault(); metti(); scrive = true; await tick(); campo?.focus(); }
    else if (e.key === 'Escape') { e.stopPropagation(); nuova = ''; scrive = false; await tick(); piu?.focus(); }
    else if (e.key === 'Backspace' && !nuova && parole.length) { e.preventDefault(); scrive = true; cambia(parole.slice(0, -1)); }
  }
  const esci = () => { metti(); scrive = false; };
</script>
<div class="parole" role="group" aria-label="Parole">
  {#each parole as x, i (x)}{#if i}<span class="o">o</span>{/if}<span class="uno">{x}<button aria-label="Togli {x}" onclick={() => cambia(parole.filter((y) => y !== x))}><Icona nome="via" lato={14} spesso={2.6} /></button></span>{/each}
  {#if scrive || !parole.length}{#if parole.length}<span class="o">o</span>{/if}<input bind:this={campo} bind:value={nuova} size={Math.max(15, nuova.length + 1)} maxlength="80" aria-label="Nuova parola" placeholder="Scrivi una parola" onkeydown={tasto} onblur={esci}>
  {:else}<button class="piu" bind:this={piu} aria-label="Aggiungi una parola" title="Aggiungi una parola" onclick={apri}><Icona nome="piu" lato={18} spesso={2.6} /></button>{/if}
</div>
<style>
  .parole { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; flex: 1 1 200px; min-width: 0; }
  .uno { display: inline-flex; align-items: center; max-width: 100%; min-height: 44px; border: 1px solid var(--bordo); border-radius: 10px; background: #fff; padding-left: 12px; font-weight: 600; overflow-wrap: anywhere; }
  .uno button { display: flex; align-items: center; justify-content: center; flex: none; width: 32px; height: 42px; border-radius: 10px; color: var(--tenue); }
  .uno button:hover { color: var(--prugna3); background: var(--soffice); }
  .o { color: var(--tenue); font-size: 15px; }
  input { height: 44px; max-width: 100%; border: 1px solid var(--bordo); border-radius: 10px; padding: 0 12px; background: #fff; }
  .piu { display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; border: 1px dashed var(--bordo); border-radius: 10px; color: var(--prugna3); }
  .piu:hover { background: var(--soffice); }
</style>
