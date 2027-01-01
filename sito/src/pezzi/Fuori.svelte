<script>
  // Sotto a quello che c'è nella Sala: canali e video di YouTube, ben separati. Entra solo quello che si sceglie.
  import { fuori } from '../lib/fuori.svelte.js';
  import Griglia from './Griglia.svelte';
  import SchedaFuori from './SchedaFuori.svelte';
  import VoceCanale from './VoceCanale.svelte';
  const PRIMI = 3;
  let tutti = $derived((fuori.per, false)), canali = $derived(tutti ? fuori.canali : fuori.canali.slice(0, PRIMI));
  let niente = $derived(!fuori.cerco && !fuori.errore && !fuori.canali.length && !fuori.video.length);
</script>
<section aria-label="Fuori dalla Sala">
  <h2>Fuori dalla Sala</h2><p class="nota">{niente ? 'Su YouTube non ho trovato altro per «' + fuori.per + '».' : 'Risultati di YouTube. Nella Sala entra solo quello che aggiungi tu.'}</p>
  {#if fuori.cerco}<div class="cerco nota" role="status"><span class="punto"></span>Cerco su YouTube…</div>{/if}
  {#if fuori.errore}<div class="errore" role="alert">{fuori.errore}</div>{/if}
  {#if fuori.canali.length}
    <h3>Canali</h3>
    <div class="canali entra">{#each canali as c (c.id)}<VoceCanale {c} />{/each}</div>
    {#if fuori.canali.length > canali.length}<button class="tasto vuoto" onclick={() => { tutti = true; }}>Mostra altri {fuori.canali.length - PRIMI}</button>{/if}
  {/if}
  {#if fuori.video.length}
    <h3>Video</h3>
    <div class="entra"><Griglia video={fuori.video} chiave={fuori.per} righe={2}>{#snippet scheda(x)}<SchedaFuori {x} />{/snippet}</Griglia></div>
    <p class="nota fine">Sono i primi risultati di YouTube. Se non c’è quello che cerchi, prova con altre parole.</p>
  {/if}
</section>
<style>
  section { margin: 36px calc(var(--lato) * -1) -40px; background: var(--riquadro); padding: 26px var(--lato) 40px; }
  h3 { padding: 22px 0 10px; font-size: 18px; }
  .cerco { display: flex; align-items: center; gap: 10px; padding-top: 18px; }
  .errore { margin-top: 16px; max-width: 720px; }
  .canali { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 0 32px; margin-bottom: 8px; }
  .canali :global(.voce) { border-color: #DCC9D6; }
  .fine { padding-top: 26px; }
</style>
