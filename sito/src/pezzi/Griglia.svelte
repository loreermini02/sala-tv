<script>
  import Scheda from './Scheda.svelte';
  // Si mostrano 48 video per volta: la pagina resta leggera e finisce davvero.
  let { video, chiave = '', primi = 0, ...resto } = $props();
  let quanti = $derived((chiave, 48));
</script>
<div class="griglia">{#each video.slice(0, quanti) as v, i (v.id)}<Scheda {v} subito={i < primi} {...resto} />{/each}</div>
{#if video.length > quanti}<button class="tasto altri" onclick={() => { quanti += 48; }}>Mostra altri {Math.min(48, video.length - quanti)}</button>{/if}
<style>.altri { margin-top: 28px; }</style>
