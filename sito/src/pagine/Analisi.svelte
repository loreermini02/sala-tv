<script>
  // Quando si guarda YouTube, dal file di Google. Ci si arriva da Regole; di che cosa e quali canali sta in Interessi.
  // Nel primo avvio c'è tutto insieme, e "fine" dice dove andare dopo.
  import { untrack } from 'svelte';
  import { analisi } from '../lib/analisi.svelte.js';
  import { fatti, mappa, poco } from '../lib/abitudini.js';
  import { sala } from '../lib/sala.svelte.js';
  import { dataTxt } from '../lib/orari.js';
  import { conta, elenco } from '../lib/testi.js';
  import { indietro, rotta, vai } from '../lib/rotta.svelte.js';
  import Caricata from '../pezzi/Caricata.svelte';
  import CaricaCronologia from '../pezzi/CaricaCronologia.svelte';
  import Icona from '../pezzi/Icona.svelte';
  import Mappa from '../pezzi/Mappa.svelte';
  import Periodo from '../pezzi/Periodo.svelte';
  import Temi from '../pezzi/Temi.svelte';
  let { fine = null } = $props();
  let nuova = $state(rotta.id === 'nuova');
  analisi.apri();
  $effect(() => { if (analisi.letta && sala.temi.length && analisi.conti.fase === 'chiede') analisi.riconosci(); });

  let giorni = $derived(Math.min(analisi.periodo, analisi.giorni)), dati = $derived(fatti(analisi.nel, giorni, analisi.ultimo, analisi.pronti ? (t) => sala.temaDi.get(t)?.nome || t : null));
  let fuori = $derived.by(() => {
    const nel = (l) => (l || []).filter((g) => g < analisi.periodo).length;
    return [[analisi.short, 'Short', 'Short'], [nel(analisi.dati?.pubblicita), 'pubblicità', 'pubblicità'], [nel(analisi.dati?.musica), 'brano di YouTube Music', 'brani di YouTube Music']].filter(([n]) => n).map((x) => conta(...x));
  });
  const quando = $derived(analisi.dati ? dataTxt(analisi.dati.caricato) + ' ' + analisi.dati.caricato.slice(0, 4) : '');

  // gia: ce n'era un'altra. Da una regola o da Interessi si torna lì.
  let gia = false;
  $effect(() => { if (nuova && analisi.letta) gia = untrack(() => !!analisi.c); });
  function caricata() { if (gia) sala.avverti('Analisi aggiornata.'); if (['regole', 'interessi'].includes(rotta.da)) return indietro(); nuova = false; if (rotta.id) { history.replaceState(null, '', '#/analisi'); rotta.id = ''; } }
</script>
{#if !analisi.letta}<div class="pagina"></div>
{:else if !analisi.c || nuova}
  <div class="pagina entra"><div class="stretta">
    <button class="link torna" onclick={() => { if (nuova && !rotta.id) nuova = false; else indietro(); }}><Icona nome="sinistra" lato={16} spesso={2.4} />Indietro</button>
    <h1>{analisi.c ? 'Carica una nuova analisi' : 'Guarda le tue abitudini'}</h1><p class="sotto">{analisi.c ? 'Prende il posto di quella del ' + quando + '. Regole, interessi e canali che hai scelto restano come sono.' : 'Dal file della tua cronologia capisci quando guardi, che cosa e quali canali tornano. Poi scegli tu.'}</p>
    <CaricaCronologia fatto={caricata} />
  </div></div>
{:else}
  <div class="pagina entra">
    <button class="link torna" onclick={() => fine ? fine(null) : vai('regole')}><Icona nome="sinistra" lato={16} spesso={2.4} />{fine ? 'Torna al benvenuto' : 'Regole'}</button>
    <div class="capo"><div><h1>{fine ? 'Cosa guardi su YouTube' : 'Quando guardi YouTube'}</h1><p class="sotto">Dal file che hai scaricato da Google. {fine ? 'Guarda le tue abitudini, poi decidi tu cosa portare nella Sala.' : 'Quando crei o cambi una regola, la Sala ti mostra quanto cambierebbe.'}</p>
        <Caricata nuova={() => { nuova = true; }} cancellata={() => fine ? fine(null) : vai('regole')} /></div>
      <Periodo /></div>

    <section class="quando">{#if fine}<h2>Quando guardi</h2>{/if}<p>Più è scuro, più video hai aperto a quell’ora.{fine ? ' Quando crei o cambi una regola, la Sala ti mostra quanto cambierebbe.' : ''}</p>
      <div class="carta"><Mappa q={mappa(analisi.nel)} /><dl>{#each dati as [k, v] (k)}<div><dt>{k}</dt><dd>{v}</dd></div>{/each}</dl></div>
      <p class="nota">{poco(analisi.video) ? 'Nel file ci sono solo ' + conta(analisi.video.length) + ' in ' + conta(analisi.giorni, 'giorno', 'giorni') + ': per ora l’analisi dice poco. ' : ''}{fuori.length ? 'Lasciati fuori ' + elenco(fuori) + '.' : ''}</p></section>

    {#if fine}<Temi {fine} />
    {:else}<div class="riquadro altrove"><div><strong>Di cosa parlano i video, e quali canali tornano</strong><p>Li trovi in Interessi, dove scegli anche quanto conta ogni tema.</p></div><button class="tasto bianco" onclick={() => vai('interessi')}>Vai a Interessi</button></div>{/if}
  </div>
{/if}
<style>
  .stretta { max-width: 560px; }
  .torna { display: inline-flex; align-items: center; gap: 6px; text-decoration: none; }
  .sotto { margin-top: 8px; max-width: 60ch; color: var(--tenue); }
  .stretta .sotto { margin-bottom: 24px; }
  .capo { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px 24px; }
  .capo > div:first-child { flex: 1 1 520px; }
  .pagina :global(section) { margin-top: 44px; }
  .pagina .quando { margin-top: 28px; }
  h2 { font-size: 24px; }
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
