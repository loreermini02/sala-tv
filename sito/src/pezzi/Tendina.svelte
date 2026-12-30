<script>
  // Un pulsante che apre un riquadro lì accanto. Si chiude toccando fuori, con Esc o passando oltre.
  import { sfuma } from '../lib/moto.js';
  import Icona from './Icona.svelte';
  // testo: quello che c'è sul pulsante, uno snippet. children: il riquadro, che riceve la funzione per chiudersi.
  let { testo, children, voce, nome, classe = '', largo = 240, alto = 300, destra = false } = $props();
  let su = $state(false), inAlto = $state(false), aDestra = $state(false), tutto = $state(), bottone = $state();
  const apri = () => { const r = bottone.getBoundingClientRect(); inAlto = r.bottom + alto > innerHeight && r.top > alto; aDestra = destra || r.left + largo > innerWidth - 24; su = !su; };
  const chiudi = () => { su = false; bottone.focus(); };
  $effect(() => {
    if (!su) return;
    const via = (e) => { if (!tutto.contains(e.target)) su = false; };
    document.addEventListener('pointerdown', via);
    return () => document.removeEventListener('pointerdown', via);
  });
</script>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="menu" bind:this={tutto} onkeydown={(e) => { if (e.key === 'Escape' && su) chiudi(); }} onfocusout={(e) => { if (e.relatedTarget && !tutto.contains(e.relatedTarget)) su = false; }}>
  <button class={['apri', classe, { su }]} bind:this={bottone} aria-haspopup="true" aria-expanded={su} aria-label={voce} onclick={apri}>{@render testo()}<span class="freccia"><Icona nome="giu" lato={16} /></span></button>
  {#if su}<div class={['lista', { inAlto, aDestra }]} style:width="{largo}px" style:max-height="{alto}px" role="group" aria-label={nome} transition:sfuma>{@render children(chiudi)}</div>{/if}
</div>
<style>
  .menu { position: relative; flex: none; max-width: 100%; }
  .apri { display: flex; align-items: center; gap: 10px; min-height: 44px; max-width: 100%; border: 1px solid var(--bordo); border-radius: 10px; background: #fff; padding: 0 12px 0 14px; font-weight: 600; }
  .apri:hover { background: var(--riquadro); }
  .freccia { display: flex; transition: transform .16s ease-out; }
  .su .freccia { transform: rotate(180deg); }
  .lista { position: absolute; left: 0; top: calc(100% + 6px); z-index: 5; max-width: calc(100vw - 32px); overflow-y: auto; border-radius: 12px; background: #fff; box-shadow: 0 0 0 1px var(--riga), 0 12px 32px rgb(42 10 33 / .22); padding: 6px; }
  .inAlto { top: auto; bottom: calc(100% + 6px); }
  .aDestra { left: auto; right: 0; }
  .scura { background: var(--prugna); border-color: var(--prugna); color: #fff; }
  .scura:hover, .scura.su { background: var(--prugna2); }
  .chiara { border-style: dashed; color: var(--tenue); }
</style>
