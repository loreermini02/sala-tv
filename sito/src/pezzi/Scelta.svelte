<script>
  // Poche opzioni in fila, una sola accesa.
  let { opzioni, ora, scegli, nome } = $props();
</script>
<div role="group" aria-label={nome}>{#each opzioni as [k, testo, voce] (k)}<button aria-label={voce} aria-pressed={ora === k} onclick={() => scegli(k)}>{testo}</button>{/each}</div>
<style>
  div { flex: none; display: inline-flex; border: 1px solid var(--bordo); border-radius: 10px; overflow: hidden; background: #fff; }
  button { min-height: 42px; padding: 0 12px; font-size: 15px; font-weight: 600; white-space: nowrap; }
  button:hover { background: var(--riquadro); }
  button[aria-pressed=true] { background: var(--prugna3); color: #fff; }
  button:focus-visible { outline-offset: -3px; }
</style>
