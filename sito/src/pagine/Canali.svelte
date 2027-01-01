<script>
  import { sala } from '../lib/sala.svelte.js';
  import { rotta, vai } from '../lib/rotta.svelte.js';
  import { piano, conta, elenco, minuscola, LINGUE } from '../lib/testi.js';
  import { aParole } from '../lib/gruppi.js';
  import { tick } from 'svelte';
  import { apre } from '../lib/moto.js';
  import Icona from '../pezzi/Icona.svelte';
  import Logo from '../pezzi/Logo.svelte';
  import Interruttore from '../pezzi/Interruttore.svelte';
  import CercaCanale from '../pezzi/CercaCanale.svelte';
  import DaYouTube from '../pezzi/DaYouTube.svelte';
  import Importo from '../pezzi/Importo.svelte';
  import Scelta from '../pezzi/Scelta.svelte';
  import Regole from '../pezzi/Regole.svelte';
  let testo = $state(''), aperto = $state(rotta.id || null), su = $derived(rotta.id === 'youtube' || rotta.id === 'importa');
  let miei = $derived(sala.seguiti.filter((c) => piano(c.nome).includes(piano(testo.trim()))));
  let quanti = $derived(Object.groupBy(sala.schede, (v) => v.canale));
  const PLURALE = { short: 'Short', diretta: 'dirette', video: 'video normali' }, OGNI = { giorno: 'al giorno', settimana: 'a settimana', mese: 'al mese' };
  const detta = (r) => r.campo === 'titolo' ? (r.valore ? 'titolo ' + (r.verso === 'si' ? 'con ' : 'senza ') + r.valore.split(',').map((x) => x.trim()).filter(Boolean).join(' o ') : '') : r.campo === 'durata' ? (r.verso === 'piu' ? 'più di ' : 'meno di ') + r.valore + ' min'
    : r.campo === 'interesse' ? (r.valore ? (r.verso === 'si' ? 'solo su ' : 'niente su ') + elenco(r.valore.split(',').map((t) => minuscola(sala.temaDi.get(t)?.nome || t))) : '')
    : r.campo === 'lingua' ? (r.verso === 'si' ? 'solo in ' : 'non in ') + (LINGUE[r.valore] || r.valore) : (r.verso === 'si' ? 'solo ' : 'niente ') + PLURALE[r.valore];
  const regoleDi = (id) => aParole(sala.filtri.filter((f) => (f.canale || null) === id), detta);
  const nota = (id, c) => [c?.quanti ? conta(c.quanti) + ' ' + OGNI[c.ogni] : '', regoleDi(id)].filter(Boolean).join(', ').replace(/^\(?./, (x) => x.toUpperCase()) || (!id ? 'Nessuna regola: entrano tutti i video' : regoleDi(null) ? 'Valgono solo le regole di tutti i canali' : 'Entrano tutti i video');
  let generali = $state();
  async function apriGenerali() { aperto = 'tutti'; await tick(); generali?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
</script>
<div class={['pagina entra', { larga: su }]}>
  <div class="capo"><h1>Canali</h1></div>
  <p>I canali che segui, e quelli di YouTube che puoi portare qui.</p>
  <Importo />
  <CercaCanale bind:testo />
  {#if !testo.trim()}<div class="dove"><Scelta nome="Quali canali" opzioni={[['', 'Nella Sala' + (sala.seguiti.length ? ' (' + sala.seguiti.length + ')' : '')], ['youtube', 'Su YouTube']]} ora={su ? 'youtube' : ''} scegli={(k) => vai('canali' + (k && '/' + k))} /></div>{/if}
  {#if su && !testo.trim()}<DaYouTube fatto={() => vai('canali')} />
  {:else if sala.seguiti.length}
    {#if testo.trim() && miei.length}<h2>Li segui già</h2>{/if}
    {#if !testo.trim()}{@render voce(null, null)}<h2>I tuoi canali</h2>{/if}
    {#each miei as c (c.id)}{@render voce(c.id, c)}{/each}
  {:else if !testo}<p class="nota">Non segui ancora nessun canale. Cercane uno qui sopra, o <a href="#/canali/youtube">portali da YouTube</a>: entrano subito gli ultimi 5 video, poi i prossimi.</p>{/if}
</div>
{#snippet voce(id, c)}
  <div class={['voce', { spento: c && !c.attivo, generali: !c }]} {@attach (e) => { if (!c) generali = e; }}>
    <div class="riga">
      {#if c}<a href="#/canale/{id}" tabindex="-1" aria-hidden="true"><Logo {c} /></a>{:else}<span class="tutti"><Icona nome="tutti" lato={20} pieno /></span>{/if}
      <div class="chi">
        {#if c}<a class="nome" href="#/canale/{id}">{c.nome}</a> <span class="n">{conta(quanti[id]?.length || 0)}</span>{:else}<h2 class="nome">Regole di ingresso per tutti i canali</h2><p>Decidono quali video entrano nella Sala da ogni canale che segui. In più, ogni canale può avere le sue.</p>{/if}
        <button class="regole nota" aria-expanded={aperto === (id || 'tutti')} aria-label="Regole di ingresso di {c ? c.nome : 'tutti i canali'}" onclick={() => { aperto = aperto === (id || 'tutti') ? null : id || 'tutti'; }}>{c?.arriva ? 'Arrivano gli ultimi 5 video…' : c?.problema === 'vuoto' ? 'Non trovo più i suoi video su YouTube' : nota(id, c)}<Icona nome={aperto === (id || 'tutti') ? 'su' : 'giu'} lato={14} spesso={3} /></button>
      </div>
      {#if c}<Interruttore si={c.attivo} cambia={(si) => sala.canale(id, { attivo: si })} testo="Fai entrare i video nuovi di {c.nome}" nascosto />{/if}
    </div>
    {#if aperto === (id || 'tutti')}<div transition:apre><Regole canale={id} generali={id && regoleDi(null)} {apriGenerali} />{#if c}<button class="link via" onclick={() => sala.nonSeguire(c)}>Non seguire più {c.nome}</button>{/if}</div>{/if}
  </div>
{/snippet}
<style>
  .pagina { max-width: 824px; }
  .larga { max-width: none; }
  .larga :global(form) { max-width: 760px; }
  .dove { margin-bottom: 20px; }
  .capo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; }
  p { padding: 8px 0 20px; color: var(--tenue); }
  h2 { font-size: 20px; padding-bottom: 10px; }
  .voce { border-top: 1px solid var(--riga); padding: 6px 0; }
  .generali { border: 0; border-radius: 16px; background: var(--riquadro); padding: 16px; margin-bottom: 28px; }
  .generali .riga { align-items: flex-start; }
  .generali .tutti { background: #fff; }
  .generali h2, .generali .chi p { padding: 0; }
  .generali .chi p { margin: 4px 0; }
  .generali .regole { font-weight: 600; color: var(--prugna3); }
  .generali :global(.riquadro) { margin: 10px 0 0; border-top: 1px solid var(--riga); border-radius: 0; padding: 16px 0 0; }
  .riga { display: flex; align-items: center; gap: 12px; min-height: 60px; }
  .spento :global(img), .spento .nome { opacity: .55; }
  .tutti { flex: none; width: 44px; height: 44px; border-radius: 22px; background: var(--riquadro); color: var(--prugna3); display: flex; align-items: center; justify-content: center; }
  .chi { flex: 1; min-width: 0; }
  .nome { font: 700 19px/1.2 var(--titoli); color: inherit; text-decoration: none; overflow-wrap: anywhere; }
  a.nome:hover { text-decoration: underline; text-underline-offset: 3px; }
  .n { font-size: 14px; font-weight: 600; color: var(--prugna3); white-space: nowrap; }
  .regole { display: flex; align-items: center; gap: 6px; max-width: 100%; padding: 4px 0; }
  .regole :global(svg) { color: var(--prugna3); }
  .via { margin-bottom: 8px; }
</style>
