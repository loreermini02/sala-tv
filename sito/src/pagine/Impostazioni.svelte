<script>
  import { sala } from '../lib/sala.svelte.js';
  import { apre } from '../lib/moto.js';
  import { aggiunte, pezzo } from '../lib/aggiunte.svelte.js';
  import Consigli from '../pezzi/Consigli.svelte';
  import Passi from '../pezzi/Passi.svelte';
  import OraRegole from '../pezzi/OraRegole.svelte';
  import Sottotitoli from '../pezzi/Sottotitoli.svelte';
  import ChiaveYouTube from '../pezzi/ChiaveYouTube.svelte';
  const DOPO = [1, 2, 3, 5, 7, 10, 14, 21, 30, 60, 90, 0];
  let cambio = $state(false);
  let soglia = $derived(sala.imp.soglia_visto), posto = $derived(Math.max(0, DOPO.indexOf(sala.imp.archivia_dopo)));
</script>
<div class="pagina entra">
  <h1>Impostazioni</h1><p>Come si comporta la Sala. Ogni modifica vale subito, tranne il fuso orario, che cambia da domani.</p>
  <Consigli />
  <div class="colonne">
    <section>
      <h2>Video</h2>
      <Passi nome="Conta come visto" nota="Quanto devi andare avanti perché un video risulti visto" val={soglia + '%'} meno={() => sala.impostazione({ soglia_visto: soglia - 5 })} piu={() => sala.impostazione({ soglia_visto: soglia + 5 })} noMeno={soglia <= 50} noPiu={soglia >= 100} />
      <Passi nome="Archivia i video non aperti" nota="Dopo quanto tempo passano dalla Home all’Archivio" val={DOPO[posto] ? (DOPO[posto] === 1 ? '1 giorno' : DOPO[posto] + ' giorni') : 'Mai'} meno={() => sala.impostazione({ archivia_dopo: DOPO[posto - 1] })} piu={() => sala.impostazione({ archivia_dopo: DOPO[posto + 1] })} noMeno={posto === 0} noPiu={posto === DOPO.length - 1} />
      <div class="altro"><Sottotitoli /></div>
      <div class="altro"><OraRegole /></div>
    </section>
    <section>
      <h2>Collegamenti</h2>
      <div class="opzione"><span><strong>Supabase</strong><span class="nota">{sala.conf?.url.replace('https://', '')}</span></span></div>
      <div class="opzione"><span><strong>Chiave di YouTube</strong><span class="nota">Finisce con {sala.imp.chiave_youtube_fine}</span></span><button class="tasto" aria-expanded={cambio} onclick={() => { cambio = !cambio; }}>{cambio ? 'Annulla' : 'Cambia'}</button></div>
      {#if cambio}<div class="riquadro" transition:apre><ChiaveYouTube fatto={() => { cambio = false; sala.avverti('Chiave di YouTube cambiata.'); sala.rinfresca(true); }} /></div>{/if}
      <p class="nota sopra">I temi e le percentuali li calcola la Sala leggendo le informazioni del video, come titolo e descrizione. Non sono dati di YouTube.</p>
    </section>
    {#each aggiunte.impostazioni as f (f)}<section {@attach pezzo(f)}></section>{/each}
  </div>
</div>
<style>
  p { padding: 8px 0 24px; color: var(--tenue); }
  p.nota { padding: 4px 0 12px; }
  .sopra { margin-top: 14px; }
  .colonne { display: flex; flex-wrap: wrap; gap: 36px 48px; align-items: flex-start; }
  section { flex: 1 1 340px; min-width: 0; }
  h2, .altro :global(h2) { padding-bottom: 8px; }
  .altro { padding-top: 28px; }
</style>
