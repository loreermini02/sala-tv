<script>
  import { durata } from '../lib/testi.js';
  import { tempo } from '../lib/tempo.svelte.js';
  // grande: la copertina in alta definizione; se YouTube non ce l'ha si usa quella normale, che c'è sempre.
  let { v, grande = false, subito = false, soloFoto = false } = $props();
  let misura = $derived(grande ? 'hq720' : 'hqdefault'), rotta = $state(false), arrivata = $state(false);
  const no = () => { if (misura === 'hq720') misura = 'hqdefault'; else rotta = true; };
  // Quando manca, YouTube manda una figurina grigia larga 120.
  const si = (e) => { if (e.currentTarget.naturalWidth <= 120) no(); else arrivata = true; };
  let ferma = $derived(tempo.breve(v));   // "Dalle 21:00", quando la sua regola è chiusa e altre no
  let perc = $derived(v.stato === 'iniziato' && v.durata ? Math.min(100, v.vista.punto / v.durata * 100) : 0);
</script>
<span class="cop" style:background={v.tinta}>
  {#if rotta}<span class="nome">{v.nome}</span>
  {:else}<img class={{ arrivata }} src="https://i.ytimg.com/vi/{v.id}/{misura}.jpg" alt="" width="480" height="270" loading={subito ? 'eager' : 'lazy'} decoding="async" fetchpriority={subito ? 'high' : 'auto'} onload={si} onerror={no}>{/if}
  {#if soloFoto}{:else}{#if ferma}<span class="ferma">{ferma}</span>{/if}
  {#if v.durata}<span class={['dur', { su: perc }]}>{durata(v.durata)}</span>{/if}
  {#if perc}<span class="barra"><span style:width="{perc}%"></span></span>{/if}{/if}
</span>
<style>
  .cop { position: relative; display: block; width: 100%; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 12px; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .2s ease-out, transform .18s ease-out; }
  .arrivata { opacity: 1; }
  .nome { position: absolute; left: 14px; top: 12px; right: 14px; color: #fff; font: 700 20px/1.2 var(--titoli); }
  .ferma { position: absolute; left: 8px; bottom: 8px; border-radius: 5px; background: var(--avviso); color: var(--testo); padding: 2px 7px; font-size: 14px; font-weight: 600; }
  .dur { position: absolute; right: 8px; bottom: 8px; border-radius: 5px; background: rgba(15, 4, 11, .86); color: #fff; padding: 2px 7px; font-size: 14px; font-weight: 600; }
  .su { bottom: 12px; }
  .barra { position: absolute; inset: auto 0 0; height: 5px; background: rgba(15, 4, 11, .6); }
  .barra span { display: block; height: 100%; background: var(--arancio); }
</style>
