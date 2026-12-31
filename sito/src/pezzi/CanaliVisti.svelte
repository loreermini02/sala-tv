<script>
  // I canali che si guardano davvero: tornano spesso e parlano dei temi che stanno sui ripiani. Si aggiornano mentre si spostano i temi.
  import { analisi } from '../lib/analisi.svelte.js';
  import { ANNO, canali } from '../lib/abitudini.js';
  import { sala } from '../lib/sala.svelte.js';
  import { conta, piano } from '../lib/testi.js';
  import Icona from './Icona.svelte';
  import Logo from './Logo.svelte';
  import Scelta from './Scelta.svelte';
  // tema: da un identificativo a { nome, tinta }
  let { tema } = $props();
  const PRIMI = 10, INCERTI = 6;
  let quali = $state('tutti'), cerca = $state(''), quanti = $state(PRIMI), tuttiNonso = $state(false);
  let giorni = $derived(Math.min(analisi.periodo, analisi.giorni)), segue = (id) => !!sala.canaleDi.get(id)?.seguito, restano = (id) => segue(id) || analisi.segui(id);
  let l = $derived(canali(analisi.nel, giorni, analisi.ripiani, analisi.pronti)), q = $derived(piano(cerca).trim()), solo = $derived(quali === 'nuovi' && sala.seguiti.length > 0);
  // Già nella Sala ma mai aperti nel periodo: in fondo, per poterli togliere.
  let fermi = $derived.by(() => { const ci = new Set(l.map((c) => c.id)), ultimo = new Map(analisi.video.map((v) => [v.canale, v.t])); return sala.seguiti.filter((c) => !ci.has(c.id)).map((c) => ({ id: c.id, ultimo: ultimo.get(c.id) || 0 })).sort((a, b) => b.ultimo - a.ultimo); });
  const trovato = (c) => (!solo || !segue(c.id)) && (!q || piano(analisi.nome(c.id)).includes(q));
  let tutti = $derived(l.filter((c) => trovato(c) && (q || c.si || c.nonso || restano(c.id))));
  let nonso = $derived(q ? [] : tutti.filter((c) => c.nonso && !segue(c.id))), righe = $derived(tutti.filter((c) => !nonso.includes(c)));
  let viste = $derived(righe.filter((c, i) => i < quanti || (!q && restano(c.id)))), mancano = $derived(righe.length - viste.length), vuoti = $derived(fermi.filter(trovato));
  let nonsoVisti = $derived(nonso.filter((c, i) => tuttiNonso || i < INCERTI || analisi.segui(c.id)));
  $effect(() => { analisi.prendiLoghi([...viste, ...nonsoVisti].map((c) => c.id)); });
  const MESE = new Intl.DateTimeFormat('it', { month: 'long', year: 'numeric' }), quando = (t) => { const m = t && MESE.format(new Date(t)); return !m ? (analisi.giorni > ANNO - 14 ? 'Mai aperto negli ultimi 12 mesi' : 'Mai aperto in questo file') : 'Ultimo video aperto ' + (/^[ao]/.test(m) ? 'ad ' : 'a ') + m; };
</script>
{#snippet riga(id, c, nota)}
  {const si = $derived(analisi.segui(id))}
  <button role="checkbox" aria-checked={si} data-canale={id} onclick={() => analisi.spunta(id)}><span class={['spunta', { si }]}>{#if si}<Icona nome="fatto" lato={16} spesso={3} />{/if}</span><Logo c={analisi.canale(id)} lato={40} />
    <span class="testo"><strong>{analisi.nome(id)}{#if segue(id)}{#if si}<span class="insala">In Sala</span>{:else}<span class="via">Non lo seguirai più</span>{/if}{/if}</strong>
      {#if c && analisi.pronti}<span class="temi">{#each c.temi as [t, p] (t)}<span><i style:background={tema(t).tinta}></i>{tema(t).nome}{c.temi.length > 1 ? ' ' + Math.round(p * 100) + '%' : ''}</span>{:else}<span>{analisi.abituali.has(id) ? 'Tema incerto' : 'Lo apri di rado'}</span>{/each}</span>{/if}
      <span class="nota">{nota}</span></span></button>
{/snippet}
{#snippet abituale(c)}{@render riga(c.id, c, conta(c.video) + ', in ' + conta(c.settimane, 'settimana', 'settimane') + ' su ' + c.su)}{/snippet}
<section>
  <div class="capo"><h2>Canali che guardi</h2>{#if sala.seguiti.length}<Scelta nome="Quali canali vedere" opzioni={[['tutti', 'Tutti'], ['nuovi', 'Non in Sala']]} ora={quali} scegli={(k) => { quali = k; quanti = PRIMI; }} />{/if}</div>
  <p>Spunta quelli da seguire nella Sala. Qui ci sono quelli che guardi spesso e che parlano dei tuoi interessi: più un tema ti interessa, più in alto stanno i suoi canali.</p>
  <div class="carta">
    {#if l.length > 12 || l.some((c) => !c.si && !restano(c.id))}<input class="campo" type="search" autocomplete="off" bind:value={cerca} oninput={() => { quanti = PRIMI; }} placeholder="Cerca un canale" aria-label="Cerca un canale">{/if}
    <div class="canali">{#each viste as c (c.id)}{@render abituale(c)}{/each}{#each vuoti as c (c.id)}{@render riga(c.id, null, quando(c.ultimo))}{/each}</div>
    {#if !viste.length && !vuoti.length}<p class="nota">{q ? 'Nessun canale con questo nome tra quelli che hai aperto.' : solo ? 'Segui già tutti i canali che guardi spesso.' : 'Nessun canale che guardi spesso parla dei temi che hai scelto.'}</p>{/if}
    {#if mancano}<button class="tasto" onclick={() => { quanti += PRIMI; }}>Mostra altri {Math.min(PRIMI, mancano)} canali</button>{/if}
    {#if nonso.length}<h3>Li guardi spesso, ma non so di cosa parlano</h3><div class="canali">{#each nonsoVisti as c (c.id)}{@render abituale(c)}{/each}</div>
      {#if nonsoVisti.length < nonso.length}<button class="tasto" onclick={() => { tuttiNonso = true; }}>Mostra tutti ({nonso.length})</button>{/if}{/if}
  </div>
</section>
<style>
  .capo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 20px; }
  p { margin: 6px 0 18px; max-width: 68ch; color: var(--tenue); }
  .carta { border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1px #DCC9D6; padding: 20px; }
  .campo { max-width: 320px; height: 44px; margin-bottom: 14px; }
  .canali { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr)); column-gap: 32px; }
  .canali button { display: flex; align-items: center; gap: 12px; min-width: 0; min-height: 66px; border-top: 1px solid var(--riga); padding: 10px 0; }
  .testo { flex: 1; min-width: 0; }
  strong { display: block; font-weight: 600; overflow-wrap: anywhere; }
  .insala, .via { margin-left: 8px; vertical-align: 1px; }
  .via { display: inline-block; border-radius: 7px; background: var(--avviso); padding: 1px 8px; font-size: 13px; white-space: nowrap; }
  .temi { display: flex; flex-wrap: wrap; gap: 1px 12px; font-size: 14px; }
  .temi i { display: inline-block; width: 9px; height: 9px; margin-right: 6px; border-radius: 3px; }
  .testo > .nota { display: block; }
  h3 { margin: 26px 0 8px; font-size: 18px; }
  .carta > .tasto { margin-top: 14px; }
  p.nota { margin: 0; }
</style>
