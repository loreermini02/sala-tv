<script>
  import { sala } from '../lib/sala.svelte.js';
  import { apre } from '../lib/moto.js';
  import Icona from '../pezzi/Icona.svelte';
  import Interessi from '../pezzi/Interessi.svelte';
  import ChiaveYouTube from '../pezzi/ChiaveYouTube.svelte';
  const DOPO = [1, 2, 3, 5, 7, 10, 14, 21, 30, 60, 90, 0];
  let scelgo = $state(false), cambio = $state(false), esco = $state(false);
  let miei = $derived(sala.interessi.filter((i) => i.stato !== 'rifiutato').map((i) => ({ ...i, nome: sala.temaDi.get(i.tema)?.nome })).sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'it')));
  let soglia = $derived(sala.imp.soglia_visto), posto = $derived(Math.max(0, DOPO.indexOf(sala.imp.archivia_dopo)));
</script>
{#snippet passi(nome, nota, val, meno, piu, noMeno, noPiu)}
  <div class="voce"><span><strong>{nome}</strong><span class="nota">{nota}</span></span>
    <span class="conta"><button class="tondo" aria-label="{nome}: meno" disabled={noMeno} onclick={meno}><Icona nome="meno" lato={18} /></button><span class="val">{val}</span><button class="tondo" aria-label="{nome}: più" disabled={noPiu} onclick={piu}><Icona nome="piu" lato={18} /></button></span></div>
{/snippet}
<div class="pagina entra">
  <h1>Impostazioni</h1><p>Come si comporta la Sala. Ogni modifica vale subito.</p>
  <div class="colonne">
    <section>
      <h2>Interessi</h2>
      <p class="nota">Decidono quali video nuovi ti propone. Tocca un nome per spegnerlo o riaccenderlo, la × per toglierlo.</p>
      <div class="fila">
        {#each miei as i (i.tema)}<span class={['mio', { acceso: i.stato === 'acceso' }]}><button aria-pressed={i.stato === 'acceso'} onclick={() => sala.interesse(i.tema, i.stato === 'acceso' ? 'spento' : 'acceso')}>{i.nome}</button><button class="x" aria-label="Togli {i.nome}" onclick={() => sala.interesse(i.tema, null)}><Icona nome="via" lato={14} spesso={2.6} /></button></span>{/each}
        <button class="tasto vuoto" aria-expanded={scelgo} onclick={() => { scelgo = !scelgo; }}>{scelgo ? 'Fatto' : 'Aggiungi'}</button>
      </div>
      {#if !sala.accesi.length}<p class="nota sopra">Senza interessi accesi, «Per te» non appare in Home.</p>{/if}
      {#if scelgo}<div class="riquadro sopra" transition:apre><Interessi /></div>{/if}
    </section>
    <section>
      <h2>Video</h2>
      {@render passi('Conta come visto', 'Quando sei arrivato a questo punto', soglia + '%', () => sala.impostazione({ soglia_visto: soglia - 5 }), () => sala.impostazione({ soglia_visto: soglia + 5 }), soglia <= 50, soglia >= 100)}
      {@render passi('Archivia da sola', 'I video che non apri, fuori dalla Home', DOPO[posto] ? (DOPO[posto] === 1 ? '1 giorno' : DOPO[posto] + ' giorni') : 'Mai', () => sala.impostazione({ archivia_dopo: DOPO[posto - 1] }), () => sala.impostazione({ archivia_dopo: DOPO[posto + 1] }), posto === 0, posto === DOPO.length - 1)}
      <h2 class="stacco">Collegamenti</h2>
      <div class="voce"><span><strong>Supabase</strong><span class="nota">{sala.conf?.url.replace('https://', '')}</span></span></div>
      <div class="voce"><span><strong>Chiave di YouTube</strong><span class="nota">Finisce con {sala.imp.chiave_youtube_fine}</span></span><button class="tasto" aria-expanded={cambio} onclick={() => { cambio = !cambio; }}>{cambio ? 'Annulla' : 'Cambia'}</button></div>
      {#if cambio}<div class="riquadro" transition:apre><ChiaveYouTube fatto={() => { cambio = false; sala.avverti('Chiave cambiata.'); sala.rinfresca(true); }} /></div>{/if}
      <div class="voce"><span><strong>Esci</strong><span class="nota">Per entrare con altri dati. Canali e video restano nel tuo Supabase.</span></span><button class="tasto" onclick={() => { esco = !esco; }}>{esco ? 'Annulla' : 'Esci'}</button></div>
      {#if esco}<div class="riquadro fila" transition:apre><span>Esci dalla Sala su questo computer?</span><button class="tasto forte" onclick={() => sala.esci()}>Sì, esci</button></div>{/if}
      <p class="nota sopra">Le percentuali dei temi le calcola la Sala da titolo, descrizione e canale. Non sono dati di YouTube.</p>
    </section>
  </div>
</div>
<style>
  p { padding: 8px 0 24px; color: var(--tenue); }
  p.nota { padding: 4px 0 12px; }
  .sopra { margin-top: 14px; }
  .colonne { display: flex; flex-wrap: wrap; gap: 36px 48px; align-items: flex-start; }
  section { flex: 1 1 340px; min-width: 0; }
  .voce { display: flex; align-items: center; justify-content: space-between; gap: 12px; border-top: 1px solid var(--riga); padding: 10px 0; min-height: 65px; }
  h2 + .voce { margin-top: 8px; }
  .voce strong, .voce .nota { display: block; overflow-wrap: anywhere; }
  .stacco { padding-top: 24px; }
  .conta { flex: none; display: flex; align-items: center; }
  .conta .tondo { background: var(--riquadro); }
  .val { width: 86px; text-align: center; font-weight: 700; font-size: 17px; white-space: nowrap; }
  .mio { display: inline-flex; border: 1px solid var(--bordo); border-radius: 10px; background: #fff; color: var(--tenue); overflow: hidden; }
  .mio.acceso { background: var(--prugna); border-color: var(--prugna); color: #fff; }
  .mio button { min-height: 42px; padding: 0 2px 0 14px; font-weight: 600; }
  .mio .x { width: 38px; padding: 0; display: flex; align-items: center; justify-content: center; }
</style>
