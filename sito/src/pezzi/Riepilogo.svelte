<script>
  // Prima di salvare: solo quello che cambia nella Sala. Un interesse nuovo si può togliere anche da qui.
  import { analisi } from '../lib/analisi.svelte.js';
  import { sala } from '../lib/sala.svelte.js';
  let { nome, salva, chiudi } = $props();
  const PESI = { automatico: 'Auto', poco: 'Poco', normale: 'Normale', molto: 'Molto' };
  let el = $state(), piena = $derived(sala.miei.length > 0 || sala.seguiti.length > 0);
  $effect(() => { el?.showModal(); });
  let nuovi = $derived(analisi.cambiati.filter((t) => !analisi.inSala(t))), suoi = $derived(analisi.cambiati.filter((t) => analisi.inSala(t)));
  let via = $derived(suoi.filter((t) => analisi.ripiani[t] === 'rimossi')), cambiano = $derived(suoi.filter((t) => analisi.ripiani[t] !== 'rimossi'));
  const come = (t) => { const i = analisi.riga.get(t), r = analisi.ripiani[t], no = analisi.spento(t); return [r !== i.peso && 'da ' + PESI[i.peso] + ' a ' + PESI[r], no !== (i.stato === 'spento') && (no ? 'Suggeriti spenti' : 'Suggeriti accesi')].filter(Boolean).join(', '); };
  function togli(t) { analisi.sposta(t, 'rimossi'); if (!analisi.cambiati.length && !analisi.aggiunti.length && !analisi.tolti.length) el.close(); }
</script>
{#snippet elenco(titolo, righe)}{#if righe.length}<h3>{titolo}</h3><ul>{#each righe as r (r)}<li>{r}</li>{/each}</ul>{/if}{/snippet}
<dialog bind:this={el} aria-labelledby="titolo-riepilogo" onclose={chiudi} onclick={(e) => { if (e.target === el) el.close(); }}>
  <div class="dentro">
    <h2 id="titolo-riepilogo">Salvo queste scelte nella Sala?</h2>
    {#if nuovi.length}<h3>{piena ? 'Interessi nuovi' : 'Interessi'}</h3><ul class="nuovi">{#each nuovi as t (t)}<li><span>{nome(t)}: {PESI[analisi.ripiani[t]]}{analisi.spento(t) ? ', Suggeriti spenti' : ''}</span><button aria-label="Rimuovi {nome(t)}" title="Rimuovi" onclick={() => togli(t)}>×</button></li>{/each}</ul>{/if}
    {@render elenco('Interessi che cambiano', cambiano.map((t) => nome(t) + ': ' + come(t)))}
    {@render elenco('Interessi che rimuovi', via.map(nome))}
    {@render elenco('Canali da seguire', analisi.aggiunti.map((id) => analisi.nome(id)))}
    {@render elenco('Canali che non segui più', analisi.tolti.map((id) => analisi.nome(id)))}
    {#if piena}<p class="nota">Il resto della Sala rimane com’è.</p>{/if}
    <div class="fila"><button class="tasto forte" onclick={() => { el.close(); salva(); }}>Salva</button><button class="tasto" onclick={() => el.close()}>Torna indietro</button></div>
  </div>
</dialog>
<style>
  .dentro { padding: 24px; }
  h2 { font-size: 24px; }
  h3 { margin-top: 16px; font-size: 18px; }
  ul { margin: 6px 0 0; padding-left: 20px; }
  li { overflow-wrap: anywhere; }
  .nuovi { list-style: none; padding: 0; }
  .nuovi li { display: flex; align-items: center; justify-content: space-between; border-top: 1px solid var(--riga); }
  .nuovi button { width: 44px; height: 44px; color: var(--tenue2); font-size: 22px; text-align: center; }
  .nuovi button:is(:hover, :focus-visible) { color: var(--prugna3); }
  .nota { margin-top: 14px; }
  .fila { position: sticky; bottom: 0; margin: 18px -24px -24px; background: var(--fondo); box-shadow: 0 -1px var(--riga); padding: 14px 24px; }
</style>
