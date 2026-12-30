<script>
  // Cercare un canale costa una delle 100 ricerche al giorno: parte solo con Invio o con il pulsante.
  import Icona from './Icona.svelte';
  import VoceCanale from './VoceCanale.svelte';
  import { fai, tipoDi, DETTI } from '../lib/rete.js';
  import { eCanale, mettiInFila, videoDa } from '../lib/testi.js';
  import { apre } from '../lib/moto.js';
  let { testo = $bindable('') } = $props();
  let trovati = $state.raw(null), errore = $state(''), cerco = $state(false), per = $state('');
  async function cerca(e) {
    e?.preventDefault();
    const q = testo.trim();
    if (!q || cerco) return;
    errore = ''; trovati = null; per = q;
    if (!eCanale(q) && videoDa(q) && /[/.]/.test(q)) { errore = 'Questo è il link di un video. Per aggiungerlo usa «Aggiungi un video» in Home.'; return; }
    cerco = true;
    try {
      if (eCanale(q)) { const c = await fai('trova_canale', { p_testo: q }); trovati = c ? [c] : []; }
      else trovati = mettiInFila(await fai('cerca_canali', { p_parole: q }), q);
    } catch (x) { errore = DETTI[tipoDi(x)] || 'Qualcosa non ha funzionato. Riprova.'; }
    cerco = false;
  }
  const pulisci = () => { testo = ''; trovati = null; errore = ''; };
</script>
<form onsubmit={cerca}>
  <label for="cerca-canale" class="solo-voce">Cerca un canale o incolla il link</label>
  <span class="lente"><Icona nome="cerca" lato={20} /></span>
  <input id="cerca-canale" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" bind:value={testo} placeholder="Cerca un canale o incolla il link">
  {#if testo}<button type="button" class="tondo" aria-label="Cancella la ricerca" onclick={pulisci}><Icona nome="via" lato={18} /></button>{/if}
  <button class="tasto forte" disabled={!testo.trim() || cerco}>{cerco ? 'Cerco…' : 'Cerca'}</button>
</form>
{#if errore}<div class="errore" role="alert" transition:apre>{errore}</div>{/if}
{#if trovati}
  <div class="trovati entra">
    <h2>{trovati.length ? 'Su YouTube' : 'Nessun canale per «' + per + '»'}</h2>
    {#each trovati as c (c.id)}<VoceCanale {c} />{/each}
  </div>
{/if}
<style>
  form { position: relative; display: flex; align-items: center; gap: 8px; margin-bottom: 18px; }
  .lente { position: absolute; left: 14px; color: var(--prugna3); pointer-events: none; display: flex; }
  input { flex: 1; min-width: 0; height: 48px; border: 1px solid var(--bordo); border-radius: 24px; padding: 0 16px 0 44px; background: #fff; }
  .tondo { margin: 0 8px 0 -56px; }
  .errore { margin-bottom: 18px; }
  .trovati { padding-bottom: 24px; }
  h2 { font-size: 20px; padding-bottom: 8px; }
</style>
