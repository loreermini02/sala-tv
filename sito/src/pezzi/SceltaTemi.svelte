<script>
  // Uno o più temi, da tutta la lista e non solo dagli interessi accesi. Il menù resta aperto mentre si sceglie.
  import { sala } from '../lib/sala.svelte.js';
  import { elenco } from '../lib/testi.js';
  import Icona from './Icona.svelte';
  import Tendina from './Tendina.svelte';
  let { scelti, cambia, vuoto = 'Scegli i temi', fisso = false } = $props();   // fisso: il pulsante non ripete i temi scelti
  let gruppi = $derived(Object.entries(Object.groupBy(sala.temi, (t) => t.gruppo))), nomi = $derived(sala.temi.filter((t) => scelti.includes(t.id)).map((t) => t.nome));
  let detto = $derived(fisso || !nomi.length ? vuoto : nomi.length > 2 ? nomi.length + ' temi' : elenco(nomi));
</script>
<Tendina voce="Temi: {detto}" nome="Temi" largo={290} alto={360}>{#snippet testo()}<span class="detto">{detto}</span>{/snippet}
  {#each gruppi as [nome, temi] (nome)}<div role="group" aria-label={nome}><div class="etichetta">{nome}</div>
    {#each temi.map((t) => ({ ...t, si: scelti.includes(t.id) })) as { id, nome: suo, si } (id)}<button role="checkbox" aria-checked={si} onclick={() => cambia(si ? scelti.filter((x) => x !== id) : [...scelti, id])}>{suo}<span class="segno"><Icona nome="fatto" lato={18} spesso={2.6} /></span></button>{/each}</div>{/each}
</Tendina>
<style>
  .detto { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .etichetta { padding: 10px 12px 2px; }
  button { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 44px; border-radius: 8px; padding: 0 12px; }
  button:hover { background: var(--riquadro); }
  button[aria-checked=true] { font-weight: 600; }
  .segno { display: flex; color: var(--prugna3); opacity: 0; }
  [aria-checked=true] .segno { opacity: 1; }
</style>
