<script>
  // Quando si guarda YouTube, dal file di Google. Ci si arriva da Regole; di che cosa sta in Interessi, quali canali in Canali.
  // Da qui si carica anche il file: la prima volta, poi, parte la guida.
  import { untrack } from 'svelte';
  import { analisi } from '../lib/analisi.svelte.js';
  import { fatti, mappa, poco } from '../lib/abitudini.js';
  import { sala } from '../lib/sala.svelte.js';
  import { dataTxt } from '../lib/orari.js';
  import { conta, elenco } from '../lib/testi.js';
  import { guida } from '../lib/guida.svelte.js';
  import { indietro, rotta, vai } from '../lib/rotta.svelte.js';
  import Caricata from '../pezzi/Caricata.svelte';
  import CaricaCronologia from '../pezzi/CaricaCronologia.svelte';
  import Icona from '../pezzi/Icona.svelte';
  import Mappa from '../pezzi/Mappa.svelte';
  import Periodo from '../pezzi/Periodo.svelte';
  let nuova = $state(rotta.id === 'nuova');
  analisi.apri();
  $effect(() => { if (analisi.letta && sala.temi.length && analisi.conti.fase === 'chiede') analisi.riconosci(); });

  let giorni = $derived(Math.min(analisi.periodo, analisi.giorni)), dati = $derived(fatti(analisi.nel, giorni, analisi.ultimo, analisi.pronti ? (t) => sala.temaDi.get(t)?.nome || t : null));
  let fuori = $derived.by(() => {
    const nel = (l) => (l || []).filter((g) => g < analisi.periodo).length;
    return [[analisi.short, 'Short', 'Short'], [nel(analisi.dati?.pubblicita), 'pubblicità', 'pubblicità'], [nel(analisi.dati?.musica), 'brano di YouTube Music', 'brani di YouTube Music']].filter(([n]) => n).map((x) => conta(...x));
  });
  const quando = $derived(analisi.dati ? dataTxt(analisi.dati.caricato) + ' ' + analisi.dati.caricato.slice(0, 4) : '');

  // gia: ce n'era un'altra. Da una regola, da Interessi o da Canali si torna lì.
  let gia = false;
  $effect(() => { if (nuova && analisi.letta) gia = untrack(() => !!analisi.c); });
  function caricata() {
    if (rotta.da === 'regole' || rotta.da === 'canali') return indietro();
    if (!gia) { guida.comincia(); return vai('guida'); }
    sala.avverti('Cronologia di YouTube aggiornata.');
    if (rotta.da === 'interessi') return indietro();
    nuova = false; if (rotta.id) { history.replaceState(null, '', '#/analisi'); rotta.id = ''; }
  }
</script>
{#if !analisi.letta}<div class="pagina"></div>
{:else if !analisi.c || nuova}
  <div class="pagina entra"><div class="stretta">
    <button class="link torna" onclick={() => { if (nuova && !rotta.id) nuova = false; else indietro(); }}><Icona nome="sinistra" lato={16} spesso={2.4} />Indietro</button>
    <h1>{analisi.c ? 'Carica un file nuovo' : 'Parti da quello che guardi'}</h1><p class="sotto">{analisi.c ? 'Prende il posto di quello del ' + quando + '. Regole, interessi e canali che hai scelto restano come sono.' : 'Dalla tua cronologia di YouTube ti propongo orari, interessi e canali. Poi scegli tu.'}</p>
    <CaricaCronologia fatto={caricata} iscrizioni={rotta.da === 'canali' ? (l) => { analisi.iscrivi(l); caricata(); } : undefined} />
  </div></div>
{:else}
  <div class="pagina entra">
    <button class="link torna" onclick={() => vai('regole')}><Icona nome="sinistra" lato={16} spesso={2.4} />Regole</button>
    <div class="capo"><div><h1>Quando guardi YouTube</h1><p class="sotto">Dal file che hai scaricato da Google. Quando crei o cambi una regola, la Sala ti mostra quanti video in meno guarderesti.</p>
        <Caricata nuova={() => { nuova = true; }} cancellata={() => vai('regole')} /></div>
      <Periodo /></div>

    <section class="quando"><p>Più è scuro, più video hai aperto a quell’ora.</p>
      <div class="carta"><Mappa q={mappa(analisi.nel)} /><dl>{#each dati as [k, v] (k)}<div><dt>{k}</dt><dd>{v}</dd></div>{/each}</dl></div>
      <p class="nota">{poco(analisi.video) ? 'Nel file ci sono solo ' + conta(analisi.video.length) + ' in ' + conta(analisi.giorni, 'giorno', 'giorni') + ': sono pochi per farsi un’idea. ' : ''}{fuori.length ? 'Non conto ' + elenco(fuori) + '.' : ''}</p></section>

    <div class="riquadro altrove"><div><strong>Di cosa parlano i video, e quali canali apri spesso</strong><p>I temi sono in Interessi, i canali in Canali.</p></div><span class="fila"><button class="tasto bianco" onclick={() => vai('interessi')}>Vai a Interessi</button><button class="tasto bianco" onclick={() => vai('canali/youtube')}>Vai a Canali</button></span></div>
  </div>
{/if}
<style>
  .stretta { max-width: 560px; }
  .torna { display: inline-flex; align-items: center; gap: 6px; text-decoration: none; }
  .sotto { margin-top: 8px; max-width: 60ch; color: var(--tenue); }
  .stretta .sotto { margin-bottom: 24px; }
  .capo { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px 24px; }
  .capo > div:first-child { flex: 1 1 520px; }
  .quando { margin-top: 28px; }
  section > p { margin: 6px 0 14px; max-width: 68ch; color: var(--tenue); }
  section > .nota { margin: 12px 0 0; font-size: 14px; color: var(--tenue2); }
  .carta { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr); gap: 28px; border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1px #DCC9D6; padding: 20px; }
  dl { display: flex; flex-direction: column; justify-content: space-between; margin: 0; }
  dl div { border-top: 1px solid var(--riga); padding: 11px 0; }
  dl div:first-child { border: 0; padding-top: 0; }
  dt { font-size: 15px; color: var(--tenue); }
  dd { margin: 1px 0 0; font: 700 19px/1.25 var(--titoli); }
  .altrove { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; margin-top: 28px; }
  .altrove div { flex: 1 1 320px; }
  .altrove strong { font-weight: 600; }
  .altrove p { color: var(--tenue); }
  .bianco { background: #fff; }
  @media (max-width: 900px) { .carta { grid-template-columns: minmax(0, 1fr); } }
</style>
