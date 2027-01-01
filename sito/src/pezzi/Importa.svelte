<script>
  // Importare le iscrizioni di YouTube: come avere il file, poi quali canali tenere. In Canali e nell'ultimo passo del primo avvio.
  // Il file è lo stesso della cronologia: se si è già caricato di là si va dritti all'elenco, e se la cronologia arriva da qui la usa anche Interessi.
  import { sala } from '../lib/sala.svelte.js';
  import { analisi } from '../lib/analisi.svelte.js';
  import { dataTxt } from '../lib/orari.js';
  import { piano } from '../lib/testi.js';
  import CaricaCronologia from './CaricaCronologia.svelte';
  import Icona from './Icona.svelte';
  import Logo from './Logo.svelte';
  let { fatto, titolo = 'h1' } = $props();
  let righe = $state.raw(null), scelti = $state.raw(new Set()), q = $state(''), errore = $state(''), cerco = $state(true), da = $state('');
  analisi.iscrizioni().then((l) => { if (l.length && !righe) { righe = l; da = analisi.dati.caricato; } }, (e) => console.warn('Iscrizioni:', e?.message || e)).finally(() => { cerco = false; });
  let mancano = $derived((righe || []).filter((r) => !sala.canaleDi.get(r.id)?.seguito).sort((a, b) => a.nome.localeCompare(b.nome, 'it'))), gia = $derived((righe || []).length - mancano.length);
  let visti = $derived(mancano.filter((r) => (' ' + piano(r.nome)).includes(' ' + piano(q).trim()) || piano(r.nome).includes(piano(q).trim()))), tutti = $derived(scelti.size > 0 && scelti.size === mancano.length), n = $derived(scelti.size);
  const mostra = (l) => { righe = l; scelti = new Set(); q = ''; };
  // Nel file c'era anche la cronologia: la usa Interessi, qui servono le iscrizioni.
  async function caricata() {
    const l = await analisi.iscrizioni().catch(() => []);
    if (l.length) { da = analisi.dati.caricato; mostra(l); } else errore = 'Ho letto la cronologia di YouTube, ma nel file non ci sono iscrizioni. Su Takeout, tra i dati di YouTube, spunta anche quelle.';
  }
  const cambia = (id) => { const s = new Set(scelti); if (!s.delete(id)) s.add(id); scelti = s; };
  function aggiungi() { sala.importa(mancano.filter((r) => scelti.has(r.id))); fatto(); }
</script>
<svelte:element this={titolo} class="titolo">Porta qui i canali di YouTube</svelte:element>
{#if !righe && cerco}<p role="status">Un momento…</p>
{:else if !righe}
  <p>Con il file di Google vedi i canali che guardi e quelli delle tue iscrizioni, e scegli tu quali tenere. Lo stesso file serve anche in Interessi.</p>
  {#if errore}<div class="errore" role="alert">{errore}</div>{/if}
  <CaricaCronologia fatto={caricata} iscrizioni={(l) => { da = ''; mostra(analisi.iscrivi(l)); }} />
{:else}
  <p>{righe.length === 1 ? 'Nel file c’è 1 canale.' : 'Nel file ci sono ' + righe.length + ' canali.'}{gia ? (gia === 1 ? ' Uno lo segui già.' : ' ' + gia + ' li segui già.') : ''}{da ? ' È lo stesso file di Interessi, caricato il ' + dataTxt(da) + ' ' + da.slice(0, 4) + '.' : ''} <button class="link" onclick={() => { righe = null; errore = ''; }}>Carica un file nuovo</button></p>
  {#if !mancano.length}<strong>Li segui già tutti: non c’è niente da aggiungere.</strong>
  {:else}
    <div class="fila sopra">{#if mancano.length > 12}<input class="cerca" type="text" autocomplete="off" bind:value={q} aria-label="Cerca nell’elenco" placeholder="Cerca nell’elenco">{/if}<button class="tasto" onclick={() => { scelti = new Set(tutti ? [] : mancano.map((r) => r.id)); }}>{tutti ? 'Togli la spunta a tutti' : 'Spunta tutti'}</button></div>
    <div class="elenco">{#each visti.map((r) => ({ r, si: scelti.has(r.id) })) as { r, si } (r.id)}<button role="checkbox" aria-checked={si} onclick={() => cambia(r.id)}><span class={['spunta', { si }]}>{#if si}<Icona nome="fatto" lato={16} spesso={3} />{/if}</span><Logo c={{ ...r, logo: analisi.loghi[r.id] }} lato={40} /><strong>{r.nome}</strong></button>{/each}</div>
    {#if !visti.length}<div class="vuoto">Nessun canale con questo nome nell’elenco.</div>{/if}
    <div class="giu">{#if n}<button class="tasto forte" onclick={aggiungi}>{n === 1 ? 'Aggiungi 1 canale' : 'Aggiungi ' + n + ' canali'}</button>{/if}<span>{n ? 'Di ognuno entrano gli ultimi 5 video, poi i prossimi.' : 'Spunta i canali da tenere. Gli altri restano fuori.'}</span></div>
  {/if}
{/if}
<style>
  .titolo { font-size: 30px; line-height: 1.1; }
  h2.titolo { font-size: 24px; }
  p { margin: 8px 0 22px; color: var(--tenue); }
  .errore { margin-bottom: 18px; }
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
