<script>
  // Importare le iscrizioni di YouTube: come avere il file, poi quali canali tenere. In Canali e nell'ultimo passo del primo avvio.
  import { sala } from '../lib/sala.svelte.js';
  import { leggiIscrizioni } from '../lib/iscrizioni.js';
  import { piano } from '../lib/testi.js';
  import Icona from './Icona.svelte';
  import Logo from './Logo.svelte';
  let { fatto } = $props();
  let righe = $state.raw(null), scelti = $state.raw(new Set()), q = $state(''), errore = $state('');
  let mancano = $derived((righe || []).filter((r) => !sala.canaleDi.get(r.id)?.seguito).sort((a, b) => a.nome.localeCompare(b.nome, 'it'))), gia = $derived((righe || []).length - mancano.length);
  let visti = $derived(mancano.filter((r) => (' ' + piano(r.nome)).includes(' ' + piano(q).trim()) || piano(r.nome).includes(piano(q).trim()))), tutti = $derived(scelti.size > 0 && scelti.size === mancano.length), n = $derived(scelti.size);
  async function leggi(e) {
    const f = e.target.files?.[0]; e.target.value = ''; errore = '';
    if (!f) return;
    if (/\.zip$/i.test(f.name)) { errore = 'Questo è lo zip intero. Aprilo e scegli il file delle iscrizioni che c’è dentro.'; return; }
    let l; try { l = leggiIscrizioni(await f.text()); } catch { errore = 'Non riesco a leggere questo file.'; return; }
    if (!l.length) { errore = 'In questo file non ci sono iscrizioni. Quello giusto finisce con .csv.'; return; }
    righe = l; scelti = new Set(); q = '';
  }
  const cambia = (id) => { const s = new Set(scelti); if (!s.delete(id)) s.add(id); scelti = s; };
  function aggiungi() { sala.importa(mancano.filter((r) => scelti.has(r.id))); fatto(); }
</script>
<h1>Importa da YouTube</h1>
{#if !righe}
  <p>Google ti fa scaricare l’elenco dei canali che segui. Poi scegli tu quali tenere.</p>
  <ol class="passi">
    <li><div><h3>Chiedi l’elenco a Google</h3><div>Su <a href="https://takeout.google.com" target="_blank" rel="noopener">Google Takeout</a> togli la spunta a tutto e lascia solo YouTube. Tra i dati di YouTube lascia solo le iscrizioni.</div></div></li>
    <li><div><h3>Scarica e apri lo zip</h3><div>Google ti scrive un’email quando è pronto. Di solito bastano pochi minuti.</div></div></li>
    <li><div><h3>Scegli il file delle iscrizioni</h3><div>È quello che finisce con .csv. Resta nella tua Sala.</div>
      <label class="tasto forte file">Scegli il file<input type="file" accept=".csv,text/csv,.zip" onchange={leggi} class="solo-voce"></label>
      {#if errore}<div class="errore" role="alert">{errore}</div>{/if}</div></li>
  </ol>
{:else}
  <p>{righe.length === 1 ? 'Nel file c’è 1 canale.' : 'Nel file ci sono ' + righe.length + ' canali.'}{gia ? (gia === 1 ? ' Uno lo segui già.' : ' ' + gia + ' li segui già.') : ''}</p>
  {#if !mancano.length}<strong>Li segui già tutti: non c’è niente da aggiungere.</strong>
  {:else}
    <div class="fila sopra">{#if mancano.length > 12}<input class="cerca" type="text" autocomplete="off" bind:value={q} aria-label="Cerca nell’elenco" placeholder="Cerca nell’elenco">{/if}<button class="tasto" onclick={() => { scelti = new Set(tutti ? [] : mancano.map((r) => r.id)); }}>{tutti ? 'Togli la spunta a tutti' : 'Spunta tutti'}</button></div>
    <div class="elenco">{#each visti.map((r) => ({ r, si: scelti.has(r.id) })) as { r, si } (r.id)}<button role="checkbox" aria-checked={si} onclick={() => cambia(r.id)}><span class={['spunta', { si }]}>{#if si}<Icona nome="fatto" lato={16} spesso={3} />{/if}</span><Logo c={r} lato={40} /><strong>{r.nome}</strong></button>{/each}</div>
    {#if !visti.length}<div class="vuoto">Nessun canale con questo nome nell’elenco.</div>{/if}
    <div class="giu">{#if n}<button class="tasto forte" onclick={aggiungi}>{n === 1 ? 'Aggiungi 1 canale' : 'Aggiungi ' + n + ' canali'}</button>{/if}<span>{n ? 'Di ognuno entrano gli ultimi 5 video, poi i prossimi.' : 'Spunta i canali da tenere. Gli altri restano fuori.'}</span></div>
  {/if}
{/if}
<style>
  h1 { font-size: 30px; line-height: 1.1; }
  p { margin: 8px 0 22px; color: var(--tenue); }
  .file { position: relative; margin-top: 12px; min-height: 48px; color: var(--testo); cursor: pointer; }
  .file:focus-within { outline: 3px solid var(--arancio); outline-offset: 2px; }
  .errore { margin-top: 12px; color: var(--testo); }
  .sopra { padding-bottom: 12px; gap: 10px 14px; }
  .cerca { flex: 1 1 200px; min-width: 0; height: 44px; border: 1px solid var(--bordo); border-radius: 22px; padding: 0 18px; background: #fff; }
  .elenco { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); column-gap: 28px; }
  .elenco button { display: flex; align-items: center; gap: 12px; min-width: 0; min-height: 60px; border-top: 1px solid var(--riga); padding: 7px 0; content-visibility: auto; contain-intrinsic-size: auto 60px; }
  .elenco strong { min-width: 0; font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
  .vuoto { border-top: 1px solid var(--riga); padding: 14px 0; color: var(--tenue); }
  .giu { position: sticky; bottom: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; margin-top: 10px; border-top: 1px solid var(--riga); padding: 14px 0 20px; background: var(--fondo); }
  .giu .tasto { min-height: 48px; }
  .giu span { flex: 1 1 220px; font-size: 15px; color: var(--tenue); }
</style>
