<script>
  // Un numero o un valore che si cambia con meno e più.
  import Icona from './Icona.svelte';
  let { nome, nota, val, meno, piu, noMeno, noPiu } = $props();
</script>
<div class="voce"><span><strong>{nome}</strong><span class="nota">{nota}</span></span>
  <span class="conta"><button class="tondo" aria-label="{nome}, di meno" disabled={noMeno} onclick={meno}><Icona nome="meno" lato={18} /></button><span class="val" role="status">{val}</span><button class="tondo" aria-label="{nome}, di più" disabled={noPiu} onclick={piu}><Icona nome="piu" lato={18} /></button></span></div>
<style>
  .voce { display: flex; align-items: center; justify-content: space-between; gap: 12px; border-top: 1px solid var(--riga); padding: 10px 0; }
  .voce strong, .voce .nota { display: block; }
  .conta { flex: none; display: flex; align-items: center; }
  .tondo { background: var(--riquadro); }
  .val { width: 86px; text-align: center; font-weight: 700; font-size: 17px; white-space: nowrap; }
</style>
