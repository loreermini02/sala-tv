<script>
  import Scheda from './Scheda.svelte';
  // Si mostrano 48 video per volta: la pagina resta leggera e finisce davvero. Con "righe" se ne vedono poche, perché sotto c'è dell'altro.
  let { video, chiave = '', primi = 0, righe = 0, scheda, ...resto } = $props();
  let larga = $state(0), base = $derived(righe ? Math.max(2, righe * Math.floor((larga + 20) / 290)) : 48);
  let piu = $derived((chiave, righe, 0)), quanti = $derived(base + piu), altri = $derived(Math.min(48, video.length - quanti));
</script>
<div class="griglia" bind:clientWidth={larga}>{#each video.slice(0, quanti) as v, i (v.id)}{#if scheda}{@render scheda(v)}{:else}<Scheda {v} subito={i < primi} {...resto} />{/if}{/each}</div>
{#if altri > 0}<button class="tasto altri" onclick={() => { piu += 48; }}>{altri === 1 ? 'Mostrane un altro' : 'Mostra altri ' + altri}</button>{/if}
<style>.altri { margin-top: 28px; }</style>
