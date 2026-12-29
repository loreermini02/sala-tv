<script>
  // In che lingue cercare i video consigliati: anche più di una, il menù resta aperto mentre si sceglie.
  import { sala } from '../lib/sala.svelte.js';
  import { LINGUE, elenco, maiuscola } from '../lib/testi.js';
  import { sfuma } from '../lib/moto.js';
  import Icona from './Icona.svelte';
  let su = $state(false), inAlto = $state(false), tutto = $state(), bottone = $state();
  let voci = $derived(Object.entries(LINGUE).map(([l, nome]) => ({ l, nome: maiuscola(nome), si: sala.lingue.includes(l) }))), mie = $derived(voci.filter((x) => x.si).map((x) => LINGUE[x.l]));
  let testo = $derived(!mie.length ? 'Scegli' : mie.length > 2 ? mie.length + ' lingue' : maiuscola(elenco(mie)));
  const cambia = (l) => sala.consiglia({ lingue_consigli: voci.filter((x) => (x.l === l) !== x.si).map((x) => x.l) });
  const apri = () => { inAlto = bottone.getBoundingClientRect().bottom + 300 > innerHeight; su = !su; };
  $effect(() => {
    if (!su) return;
    const via = (e) => { if (!tutto.contains(e.target)) su = false; };
    document.addEventListener('pointerdown', via);
    return () => document.removeEventListener('pointerdown', via);
  });
</script>
<div class="riga"><span class="chi"><strong>Lingua dei video</strong><span class="nota">{mie.length > 2 ? maiuscola(elenco(mie)) : 'Quella parlata nei video consigliati'}</span></span>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="menu" bind:this={tutto} onkeydown={(e) => { if (e.key === 'Escape' && su) { su = false; bottone.focus(); } }} onfocusout={(e) => { if (e.relatedTarget && !tutto.contains(e.relatedTarget)) su = false; }}>
    <button class="apri" bind:this={bottone} aria-haspopup="true" aria-expanded={su} aria-label="Lingua dei video consigliati: {testo}" onclick={apri}>{testo}<span class={['freccia', { su }]}><Icona nome="giu" lato={16} /></span></button>
    {#if su}<div class={['lista', { inAlto }]} role="group" aria-label="Lingue dei video consigliati" transition:sfuma>{#each voci as { l, nome, si } (l)}<button role="checkbox" aria-checked={si} onclick={() => cambia(l)}>{nome}<span class="segno"><Icona nome="fatto" lato={18} spesso={2.6} /></span></button>{/each}</div>{/if}
  </div>
</div>
<style>
  .riga { display: flex; align-items: center; justify-content: space-between; gap: 12px; border-top: 1px solid var(--riga); padding: 10px 0; }
  .chi { min-width: 0; }
  .chi strong, .chi .nota { display: block; }
  .menu { position: relative; flex: none; }
  .apri { display: flex; align-items: center; gap: 10px; min-height: 44px; border: 1px solid var(--bordo); border-radius: 10px; background: #fff; padding: 0 12px 0 14px; font-weight: 600; white-space: nowrap; }
  .apri:hover, .lista button:hover { background: var(--riquadro); }
  .freccia { display: flex; transition: transform .16s ease-out; }
  .freccia.su { transform: rotate(180deg); }
  .lista { position: absolute; right: 0; top: 50px; z-index: 5; width: 240px; max-height: 278px; overflow-y: auto; border-radius: 12px; background: #fff; box-shadow: 0 0 0 1px var(--riga), 0 12px 32px rgb(42 10 33 / .22); padding: 6px; }
  .inAlto { top: auto; bottom: 50px; }
  .lista button { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 44px; border-radius: 8px; padding: 0 12px; }
  .lista button[aria-checked=true] { font-weight: 600; }
  .segno { display: flex; color: var(--prugna3); opacity: 0; }
  [aria-checked=true] .segno { opacity: 1; }
</style>
