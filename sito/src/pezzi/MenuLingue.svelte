<script>
  // In che lingue cercare i video consigliati: anche più di una, il menù resta aperto mentre si sceglie.
  import { sala } from '../lib/sala.svelte.js';
  import { LINGUE, elenco, maiuscola } from '../lib/testi.js';
  import Icona from './Icona.svelte';
  import Tendina from './Tendina.svelte';
  let voci = $derived(Object.entries(LINGUE).map(([l, nome]) => ({ l, nome: maiuscola(nome), si: sala.lingue.includes(l) }))), mie = $derived(voci.filter((x) => x.si).map((x) => LINGUE[x.l]));
  let scelte = $derived(!mie.length ? 'Scegli' : mie.length > 2 ? mie.length + ' lingue' : maiuscola(elenco(mie)));
  const cambia = (l) => sala.consiglia({ lingue_consigli: voci.filter((x) => (x.l === l) !== x.si).map((x) => x.l) });
</script>
<div class="riga"><span class="chi"><strong>Lingua dei video</strong><span class="nota">{mie.length > 2 ? maiuscola(elenco(mie)) : 'Quella parlata nei video consigliati'}</span></span>
  <Tendina voce="Lingua dei video consigliati: {scelte}" nome="Lingue dei video consigliati" destra>{#snippet testo()}{scelte}{/snippet}
    {#each voci as { l, nome, si } (l)}<button role="checkbox" aria-checked={si} onclick={() => cambia(l)}>{nome}<span class="segno"><Icona nome="fatto" lato={18} spesso={2.6} /></span></button>{/each}
  </Tendina>
</div>
<style>
  .riga { display: flex; align-items: center; justify-content: space-between; gap: 12px; border-top: 1px solid var(--riga); padding: 10px 0; }
  .chi { min-width: 0; }
  .chi strong, .chi .nota { display: block; }
  button { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 44px; border-radius: 8px; padding: 0 12px; }
  button:hover { background: var(--riquadro); }
  button[aria-checked=true] { font-weight: 600; }
  .segno { display: flex; color: var(--prugna3); opacity: 0; }
  [aria-checked=true] .segno { opacity: 1; }
</style>
