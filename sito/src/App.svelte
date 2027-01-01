<script>
  import { tick } from 'svelte';
  import { sala } from './lib/sala.svelte.js';
  import { rotta, vai, palco, altezze, chiave } from './lib/rotta.svelte.js';
  import { sale } from './lib/moto.js';
  import { aggiunte, pezzo } from './lib/aggiunte.svelte.js';
  import Icona from './pezzi/Icona.svelte';
  import Home from './pagine/Home.svelte';
  import Video from './pagine/Video.svelte';
  import Canali from './pagine/Canali.svelte';
  import Canale from './pagine/Canale.svelte';
  import Archivio from './pagine/Archivio.svelte';
  import Cronologia from './pagine/Cronologia.svelte';
  import Impostazioni from './pagine/Impostazioni.svelte';
  import Regole from './pagine/Regole.svelte';
  import Interessi from './pagine/Interessi.svelte';
  import Guida from './pagine/Guida.svelte';
  import Analisi from './pagine/Analisi.svelte';
  import Statistiche from './pagine/Statistiche.svelte';
  import Playlist from './pagine/Playlist.svelte';
  import Foglio from './pezzi/Foglio.svelte';
  import TempoMenu from './pezzi/TempoMenu.svelte';
  import Uscita from './pezzi/Uscita.svelte';
  import FineTempo from './pezzi/FineTempo.svelte';
  import Avviso from './pezzi/Avviso.svelte';
  import Avvio from './pagine/Avvio.svelte';
  import Guasto from './pagine/Guasto.svelte';

  const VOCI = [['home', 'Home'], ['playlist', 'Playlist'], ['canali', 'Canali'], ['interessi', 'Interessi'], ['visti', 'Cronologia'], ['archivio', 'Archivio']];
  const RIGHE = {
    rete: ['Supabase non risponde.', 'Quello che cambi resta su questo computer e si salva da solo appena risponde.'],
    nonSalvato: ['Forse una modifica non è salvata.', 'Supabase ha dato un errore. Ricarica la pagina: se la modifica manca, rifalla.'],
    ytChiave: ['Google rifiuta la chiave di YouTube.', 'Finché non la cambi non arrivano video nuovi.', 'Cambia chiave'],
    ytFinite: ['Le richieste a YouTube sono finite per oggi.', 'Ricerche e video nuovi riprendono domani mattina.'],
    ytRete: ['YouTube non ha risposto all’ultimo controllo.', 'La Sala riprova da sola ogni ora.']
  };
  // Senza internet resta solo quello che un'aggiunta sa mostrare lo stesso, se ce n'è una.
  let ridotta = $derived(!sala.internet && sala.fase === 'dentro' ? aggiunte.senzaRete : null);
  let sue = $derived(aggiunte.voci.filter((v) => !ridotta || v.chiave === ridotta.voce).map((v) => [v.chiave, v.nome, v.forma])), voci = $derived(ridotta ? sue : [...VOCI.slice(0, 5), ...sue, ...VOCI.slice(5)]);
  let sua = $derived(aggiunte.voci.find((v) => v.chiave === (ridotta && !(rotta.pagina === 'video' && (sala.ultima || ridotta.video.has(rotta.id))) ? ridotta.voce : rotta.pagina)));
  let corpo = $state();
  // Tornando indietro ci si ritrova dov'era. Le altre pagine si aprono dall'alto.
  $effect(() => { const k = chiave(), a = altezze.get(k) || 0; if (corpo) tick().then(() => { corpo.scrollTop = a; }); return () => { if (corpo) altezze.set(k, rotta.pagina === 'video' || k.startsWith('home') || k.startsWith('canal') || k.startsWith('regole') || k.startsWith('playlist') ? ultimo : 0); }; });
  let ultimo = 0;
  $effect(() => { const v = rotta.pagina === 'video' && sala.perId.get(rotta.id); document.title = v ? v.titolo + ' · Sala' : 'Sala'; });
  // Il video sta sempre nello stesso posto della pagina, grande o piccolo: spostandolo il player ripartirebbe da capo.
  let grande = $derived(rotta.pagina === 'video' && !sua), mini = $derived(!!palco.id && rotta.pagina !== 'video');
  let riga = $derived(sala.riga && RIGHE[sala.riga]);
</script>

{#if sala.fase === 'avvio'}<Avvio />
{:else if sala.fase === 'guasto' || (!sala.internet && !ridotta && !(rotta.pagina === 'video' && sala.ultima))}<Guasto />
{:else}
  <div class="sala">
    <nav aria-label="Sezioni">
      <div class="marchio">Sala</div>
      {#each voci as [k, nome, forma] (k)}<a href="#/{k}" aria-current={rotta.pagina === k || ridotta ? 'page' : undefined}><Icona nome={k} {forma} />{nome}</a>{/each}
      {#if ridotta}<span class="fondo"></span>{:else}
      <a class="fondo" href="#/statistiche" aria-current={rotta.pagina === 'statistiche' ? 'page' : undefined}><Icona nome="statistiche" />Statistiche</a>
      <a href="#/regole" aria-current={rotta.pagina === 'regole' || rotta.pagina === 'analisi' ? 'page' : undefined}><Icona nome="regole" />Regole</a>
      <a href="#/impostazioni" aria-current={rotta.pagina === 'impostazioni' ? 'page' : undefined}><Icona nome="impostazioni" />Impostazioni</a>{/if}
      {#if sala.fase === 'dentro'}<TempoMenu />{/if}
      {#if !ridotta}<div class="uscita"><Uscita /></div>{/if}
    </nav>
    <div class="resto">
      {#if riga && sala.fase === 'dentro'}<div class="riga" role="status"><span><strong>{riga[0]}</strong> {riga[1]}</span>{#if riga[2]}<button class="link" onclick={() => vai('impostazioni')}>{riga[2]}</button>{/if}</div>{/if}
      {#if sala.altrove && !riga}<div class="riga" role="status"><span><strong>Questo computer è sull’ora di {sala.altrove.citta}.</strong> Le regole seguono ancora l’ora di {sala.altrove.la}.</span><button class="link" onclick={() => sala.cambiaFuso(sala.altrove.qui)}>Usa l’ora di {sala.altrove.citta} da domani</button><button class="link" onclick={() => sala.restaFuso()}>Tieni l’ora di {sala.altrove.la}</button></div>{/if}
      <main class={{ scuro: rotta.pagina === 'video', conmini: mini }} bind:this={corpo} onscroll={() => { ultimo = corpo.scrollTop; }}>
        {#if sala.fase === 'apre'}<div class="vuoti griglia" aria-label="La Sala si apre" role="status">{#each { length: 6 } as _, i (i)}<div><i></i><b></b></div>{/each}</div>
        {:else}
        {#if grande || mini}{#key palco.id}<Video id={palco.id} da={palco.da} {mini} />{/key}{/if}
        {#if sua}{#key sua}<div class="pagina entra" {@attach pezzo(sua.mostra)}></div>{/key}
        {:else if grande}
        {:else if rotta.pagina === 'canali'}<Canali />
        {:else if rotta.pagina === 'canale'}{#key rotta.id}<Canale id={rotta.id} />{/key}
        {:else if rotta.pagina === 'visti'}<Cronologia />
        {:else if rotta.pagina === 'archivio'}<Archivio />
        {:else if rotta.pagina === 'playlist'}{#key rotta.id}<Playlist id={rotta.id} />{/key}
        {:else if rotta.pagina === 'regole'}<Regole />
        {:else if rotta.pagina === 'interessi'}<Interessi />
        {:else if rotta.pagina === 'analisi'}<Analisi />
        {:else if rotta.pagina === 'guida'}{#key rotta.id}<Guida solo={rotta.id} />{/key}
        {:else if rotta.pagina === 'statistiche'}<Statistiche />
        {:else if rotta.pagina === 'impostazioni'}<Impostazioni />
        {:else}<Home />{/if}
        {/if}
      </main>
      {#if sala.fase === 'dentro'}<FineTempo />{/if}
    </div>
  </div>
  {#if sala.fase === 'dentro'}<Avviso />{#if sala.foglio}<Foglio />{/if}{/if}
{/if}
{#if sala.nota}
  <div class={['nota-giu', { conmini: mini }]} role="status" transition:sale><span>{sala.nota.testo}</span>{#if sala.nota.annulla}<button onclick={() => { const f = sala.nota.annulla; sala.nota = null; f(); }}>{sala.nota.nome}</button>{/if}</div>
{/if}

<style>
  .sala { display: flex; height: 100%; }
  nav { flex: none; width: 208px; display: flex; flex-direction: column; gap: 6px; padding: 22px 14px; background: var(--prugna); color: #F7EAF3; overflow-y: auto; }
  .marchio { padding: 0 12px 20px; font: 700 26px/1.45 var(--titoli); }
  nav a, nav :global(.esci) { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 44px; border-radius: 10px; padding: 0 12px; color: inherit; text-decoration: none; }
  nav a:hover, nav :global(.esci:hover) { background: #4E1A3F; }
  nav a[aria-current] { background: #6B2456; }
  .fondo { margin-top: auto; }
  .uscita { margin-top: 8px; border-top: 1px solid #6B2456; padding-top: 8px; }
  .resto { position: relative; flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
  main { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: #CDB2C4 transparent; }
  main.conmini { padding-bottom: 300px; }
  .scuro { background: #160811; scrollbar-color: #5C3A4D transparent; }
  .riga { flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0 18px; min-height: 48px; background: var(--avviso); padding: 4px 16px; }
  .riga .link { color: var(--testo); font-weight: 700; }
  .nota-giu { position: fixed; left: 50%; bottom: 24px; translate: -50% 0; z-index: 9; display: flex; align-items: center; gap: 8px; max-width: calc(100% - 32px); min-height: 52px; border: 1px solid #8A5F7B; border-radius: 14px; background: var(--testo); color: #fff; padding: 4px 20px; font-weight: 600; }
  .nota-giu.conmini { left: calc(50% - 212px); max-width: calc(100% - 456px); }
  .nota-giu button { min-height: 44px; padding: 0 4px 0 12px; color: #FFB08A; font-weight: 700; }
  .vuoti { padding: 86px var(--lato) 0; animation: respira 1.6s ease-in-out infinite; }
  .vuoti i { display: block; aspect-ratio: 16 / 9; border-radius: 12px; background: #EADDE6; }
  .vuoti b { display: block; width: 70%; height: 14px; margin-top: 12px; border-radius: 7px; background: #EADDE6; }
  @media (max-width: 860px) { .nota-giu.conmini { left: 50%; top: 24px; bottom: auto; max-width: calc(100% - 32px); } }
  @media (max-width: 760px) {
    .sala { flex-direction: column-reverse; }
    nav { width: auto; flex-direction: row; justify-content: space-between; padding: 6px; overflow-x: auto; }
    .marchio { display: none; }
    nav a, nav :global(.esci) { width: auto; flex-direction: column; justify-content: center; gap: 2px; min-height: 52px; padding: 0 8px; font-size: 13px; }
    .fondo, .uscita { margin: 0; }
    .uscita { border: 0; padding: 0; }
  }
</style>
