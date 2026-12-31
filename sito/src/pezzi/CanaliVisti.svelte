<script>
  // I canali che si guardano davvero: tornano spesso e parlano dei temi che stanno sui ripiani. Si aggiornano mentre si spostano i temi.
  import { untrack } from 'svelte';
  import { analisi } from '../lib/analisi.svelte.js';
  import { ANNO, PERIODI, canali, spesso } from '../lib/abitudini.js';
  import { sfuma } from '../lib/moto.js';
  import { sala } from '../lib/sala.svelte.js';
  import { conta, piano } from '../lib/testi.js';
  import { DA, finitiDi } from '../lib/uso.js';
  import Icona from './Icona.svelte';
  import Logo from './Logo.svelte';
  import Scelta from './Scelta.svelte';
  // tema: da un identificativo a { nome, tinta }
  // nuovi: si comincia da quelli che non sono nella Sala.
  let { tema, nuovi = false } = $props();
  analisi.iscrizioni().catch((e) => console.warn('Iscrizioni:', e?.message || e));
  const PRIMI = 10, INCERTI = 6;
  let quali = $state(untrack(() => nuovi ? 'nuovi' : 'tutti')), cerca = $state(''), quanti = $state(PRIMI), tuttiNonso = $state(false);
  let giorni = $derived(Math.min(analisi.periodo, analisi.giorni)), segue = (id) => !!sala.canaleDi.get(id)?.seguito, restano = (id) => segue(id) || analisi.segui(id);
  let l = $derived(canali(analisi.nel, giorni, analisi.ripiani, analisi.pronti)), q = $derived(piano(cerca).trim()), solo = $derived(quali === 'nuovi' && sala.seguiti.length > 0);
  // Già nella Sala ma mai aperti nel periodo: in fondo, per poterli togliere.
  let fermi = $derived.by(() => { const ci = new Set(l.map((c) => c.id)), ultimo = new Map(analisi.video.map((v) => [v.canale, v.t])); return sala.seguiti.filter((c) => !ci.has(c.id)).map((c) => ({ id: c.id, ultimo: ultimo.get(c.id) || 0 })).sort((a, b) => b.ultimo - a.ultimo); });
  const trovato = (c) => (!solo || !segue(c.id)) && (!q || piano(analisi.nome(c.id)).includes(q));
  let tutti = $derived(l.filter((c) => trovato(c) && (q || c.si || c.nonso || restano(c.id))));
  let nonso = $derived(q ? [] : tutti.filter((c) => c.nonso && !segue(c.id))), righe = $derived(tutti.filter((c) => !nonso.includes(c)));
  let viste = $derived(righe.filter((c, i) => i < quanti || (!q && restano(c.id)))), mancano = $derived(righe.length - viste.length), vuoti = $derived(fermi.filter(trovato));
  let nonsoVisti = $derived(nonso.filter((c, i) => tuttiNonso || i < INCERTI || analisi.segui(c.id)));
  // Le iscrizioni di YouTube che non sono già qui sopra e non si seguono nella Sala.
  let tutteIscritte = $state(false), iscritte = $derived.by(() => { const ci = new Set(tutti.map((c) => c.id)), di = new Map(l.map((c) => [c.id, c])); return [...analisi.iscritti.keys()].filter((id) => !segue(id) && !ci.has(id) && (!q || piano(analisi.nome(id)).includes(q))).map((id) => ({ id, c: di.get(id) })).sort((a, b) => (b.c?.video || 0) - (a.c?.video || 0) || analisi.nome(a.id).localeCompare(analisi.nome(b.id), 'it')); });
  let iscritteViste = $derived(tutteIscritte || q ? iscritte : iscritte.filter((c, i) => i < INCERTI || analisi.segui(c.id))), tutteSi = $derived(iscritte.every((c) => analisi.segui(c.id)));
  $effect(() => { analisi.prendiLoghi([...viste, ...nonsoVisti, ...iscritteViste].map((c) => c.id)); });
  const MESE = new Intl.DateTimeFormat('it', { month: 'long', year: 'numeric' }), quando = (t) => { const m = t && MESE.format(new Date(t)); return !m ? (analisi.giorni > ANNO - 14 ? 'Mai aperto negli ultimi 12 mesi' : 'Mai aperto in questo file') : 'Ultimo video aperto ' + (/^[ao]/.test(m) ? 'ad ' : 'a ') + m; };
  // Passando su un canale: quanto lo si guardava su YouTube e quanto lo si guarda nella Sala.
  const NOMI = new Map(PERIODI), ALTO = 260;
  let su = $state(''), sopra = $state(false), attesa;
  function mostra(id, riga) { clearTimeout(attesa); attesa = setTimeout(() => { const r = riga.getBoundingClientRect(); sopra = r.bottom + ALTO > innerHeight - 70 && r.top > ALTO; su = id; }, su ? 0 : 160); }
  function nascondi() { clearTimeout(attesa); su = ''; }
  $effect(() => () => clearTimeout(attesa));
</script>
{#snippet riga(id, c, ultimo)}
  {const si = $derived(analisi.segui(id))}{const aperto = $derived(su === id)}
  <div class="riga" role="presentation" onpointerenter={(e) => { if (e.pointerType === 'mouse') mostra(id, e.currentTarget); }} onpointerleave={nascondi} onfocusin={(e) => { if (e.target.matches(':focus-visible')) mostra(id, e.currentTarget); }} onfocusout={nascondi}>
    <button role="checkbox" aria-checked={si} aria-describedby={aperto ? 'quanto-' + id : undefined} data-canale={id} onclick={() => analisi.spunta(id)}><span class={['spunta', { si }]}>{#if si}<Icona nome="fatto" lato={16} spesso={3} />{/if}</span><Logo c={analisi.canale(id)} lato={40} />
      <span class="testo"><strong>{analisi.nome(id)}{#if segue(id)}{#if si}<span class="insala">In Sala</span>{:else}<span class="via">Non lo seguirai più</span>{/if}{/if}</strong>
        {#if c && analisi.pronti}<span class="temi">{#each c.temi as [t, p] (t)}<span><i style:background={tema(t).tinta}></i>{tema(t).nome}{c.temi.length > 1 ? ' ' + Math.round(p * 100) + '%' : ''}</span>{:else}<span>{analisi.abituali.has(id) ? 'Tema incerto' : 'Lo apri di rado'}</span>{/each}</span>{/if}</span></button>
    {#if aperto}<div class={['velo', { sopra }]} id="quanto-{id}" role="tooltip" transition:sfuma>
      {#if c}{const max = $derived(Math.max(...c.tratti))}<span class="dove">Su YouTube, {analisi.giorni < analisi.periodo ? 'in ' + conta(giorni, 'giorno', 'giorni') : 'ultimi ' + NOMI.get(analisi.periodo)}</span>
        <strong>{conta(c.video, 'video aperto', 'video aperti')}</strong><span class="ritmo">{spesso(c.settimane, c.su)}</span>
        <span class="barre" aria-hidden="true">{#each c.tratti as n, i (i)}<i style:height="{n ? Math.max(8, 100 * n / max) : 0}%" style:background={c.temi[0] ? tema(c.temi[0][0]).tinta : undefined}></i>{/each}</span>
        <span class="assi" aria-hidden="true"><span>{giorni > 120 ? conta(c.tratti.length, 'mese', 'mesi') : conta(giorni, 'giorno', 'giorni')} fa</span><span>Adesso</span></span>
      {:else}<span class="dove">Su YouTube</span><span class="ritmo">{quando(ultimo)}</span>{/if}
      {#if segue(id)}{const n = $derived(finitiDi(id, sala.video, sala.visioni, Date.now()))}<span class="qui"><span class="dove">Nella Sala, ultimi {DA} giorni</span><strong>{n ? conta(n, 'video finito', 'video finiti') : 'Nessun video finito'}</strong></span>{/if}
    </div>{/if}
  </div>
{/snippet}
<section>
  <div class="capo"><h2>Canali che guardi su YouTube</h2>{#if sala.seguiti.length}<Scelta nome="Quali canali vedere" opzioni={[['tutti', 'Tutti'], ['nuovi', 'Non in Sala']]} ora={quali} scegli={(k) => { quali = k; quanti = PRIMI; }} />{/if}</div>
  <p>Spunta quelli da seguire nella Sala. Qui ci sono quelli a cui torni spesso e che parlano dei tuoi interessi: più un tema ti interessa, più in alto stanno i suoi canali.</p>
  <div class="carta">
    {#if l.length > 12 || l.some((c) => !c.si && !restano(c.id))}<input class="campo" type="search" autocomplete="off" bind:value={cerca} oninput={() => { quanti = PRIMI; }} placeholder="Cerca un canale" aria-label="Cerca un canale">{/if}
    <div class="canali">{#each viste as c (c.id)}{@render riga(c.id, c)}{/each}{#each vuoti as c (c.id)}{@render riga(c.id, null, c.ultimo)}{/each}</div>
    {#if !viste.length && !vuoti.length}<p class="nota">{q ? 'Nessun canale con questo nome tra quelli che hai aperto.' : solo ? 'Segui già tutti i canali che guardi spesso e parlano dei tuoi interessi.' : 'Nessun canale che guardi spesso parla dei temi che hai scelto.'}</p>{/if}
    {#if mancano}<button class="tasto" onclick={() => { quanti += PRIMI; }}>Mostra altri {Math.min(PRIMI, mancano)} canali</button>{/if}
    {#if nonso.length}<h3>Li guardi spesso, ma non so di cosa parlano</h3><div class="canali">{#each nonsoVisti as c (c.id)}{@render riga(c.id, c)}{/each}</div>
      {#if nonsoVisti.length < nonso.length}<button class="tasto" onclick={() => { tuttiNonso = true; }}>Mostra tutti ({nonso.length})</button>{/if}{/if}
    {#if iscritte.length}<div class="capo iscritte"><h3>Le tue iscrizioni che guardi poco</h3><button class="link" onclick={() => { analisi.spuntaTutti(iscritte.map((c) => c.id), !tutteSi); }}>{tutteSi ? 'Togli la spunta a tutti' : 'Spunta tutti'}</button></div><div class="canali">{#each iscritteViste as { id, c } (id)}{@render riga(id, c, 0)}{/each}</div>
      {#if iscritteViste.length < iscritte.length}<button class="tasto" onclick={() => { tutteIscritte = true; }}>Mostra tutti ({iscritte.length})</button>{/if}{/if}
  </div>
</section>
<style>
  .capo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 20px; }
  p { margin: 6px 0 18px; max-width: 68ch; color: var(--tenue); }
  .carta { border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1px #DCC9D6; padding: 20px; }
  .campo { max-width: 320px; height: 44px; margin-bottom: 14px; }
  .canali { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr)); column-gap: 32px; }
  .riga { position: relative; min-width: 0; border-top: 1px solid var(--riga); }
  .riga button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 66px; padding: 10px 0; }
  .testo { flex: 1; min-width: 0; }
  strong { display: block; font-weight: 600; overflow-wrap: anywhere; }
  .insala, .via { margin-left: 8px; vertical-align: 1px; }
  .via { display: inline-block; border-radius: 7px; background: var(--avviso); padding: 1px 8px; font-size: 13px; white-space: nowrap; }
  .temi { display: flex; flex-wrap: wrap; gap: 1px 12px; font-size: 14px; }
  .temi i { display: inline-block; width: 9px; height: 9px; margin-right: 6px; border-radius: 3px; }
  .velo { position: absolute; top: calc(100% - 4px); left: 90px; z-index: 6; width: 270px; border-radius: 12px; background: #fff; box-shadow: 0 0 0 1px #C9B0C1, 0 12px 32px rgb(42 10 33 / .26); padding: 14px 16px; line-height: 1.35; pointer-events: none; }
  .velo.sopra { top: auto; bottom: calc(100% - 4px); }
  .velo > span, .dove { display: block; }
  .velo strong { font: 700 19px/1.3 var(--titoli); }
  .dove { font-size: 13.5px; color: var(--tenue); }
  .ritmo { font-size: 15px; }
  .velo .barre { display: flex; align-items: flex-end; gap: 3px; height: 44px; margin-top: 10px; border-bottom: 1px solid var(--riga); }
  .barre i { flex: 1; border-radius: 3px 3px 0 0; background: var(--tenue2); }
  .velo .assi { display: flex; justify-content: space-between; margin-top: 3px; font-size: 12.5px; color: var(--tenue); }
  .qui { margin-top: 10px; border-top: 1px solid var(--riga); padding-top: 9px; }
  h3 { margin: 26px 0 8px; font-size: 18px; }
  .iscritte { margin: 26px 0 4px; }
  .iscritte h3 { margin: 0; }
  .carta > .tasto { margin-top: 14px; }
  p.nota { margin: 0; }
</style>
