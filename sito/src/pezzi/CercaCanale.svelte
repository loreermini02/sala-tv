<script>
  // Cercare un canale costa una delle 100 ricerche al giorno: parte solo con Invio o con il pulsante.
  import Icona from './Icona.svelte';
  import Logo from './Logo.svelte';
  import { sala } from '../lib/sala.svelte.js';
  import { fai, tipoDi } from '../lib/rete.js';
  import { iscritti, eCanale, videoDa } from '../lib/testi.js';
  import { apre } from '../lib/moto.js';
  let { testo = $bindable('') } = $props();
  let trovati = $state.raw(null), errore = $state(''), cerco = $state(false), per = $state('');
  const DETTI = { ytFinite: 'Per oggi le ricerche su YouTube sono finite. Tornano domani mattina; intanto puoi incollare il link di un canale.', ytChiave: 'Google rifiuta la chiave di YouTube. Puoi cambiarla nelle Impostazioni.', ytRete: 'YouTube non risponde. Riprova tra poco.', rete: 'Supabase non risponde. Riprova tra poco.' };
  async function cerca(e) {
    e?.preventDefault();
    const q = testo.trim();
    if (!q || cerco) return;
    errore = ''; trovati = null; per = q;
    if (!eCanale(q) && videoDa(q) && /[/.]/.test(q)) { errore = 'Questo è il link di un video. Per aggiungerlo usa «Aggiungi un video» in Home.'; return; }
    cerco = true;
    try {
      if (eCanale(q)) { const c = await fai('trova_canale', { p_testo: q }); trovati = c ? [c] : []; }
      else trovati = await fai('cerca_canali', { p_parole: q });
    } catch (x) { errore = DETTI[tipoDi(x)] || 'Qualcosa non ha funzionato. Riprova.'; }
    cerco = false;
  }
  async function segui(c) {
    errore = '';
    try { await sala.segui(c); } catch (x) { errore = DETTI[tipoDi(x)] || 'Non sono riuscita ad aggiungere ' + c.nome + '. Riprova.'; }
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
    {#each trovati as c (c.id)}
      <div class="voce"><Logo {c} lato={48} /><div class="chi"><strong>{c.nome}</strong><span class="nota">{c.indirizzo || ''}{c.indirizzo ? ', ' : ''}{iscritti(c.iscritti)}</span></div>
        {#if sala.canaleDi.get(c.id)?.seguito}<span class="nota" role="status">{sala.canaleDi.get(c.id).arriva ? 'Arrivano gli ultimi 5 video…' : 'Lo segui'}</span>{:else}<button class="tasto vuoto" aria-label="Segui {c.nome}" onclick={() => segui(c)}>Segui</button>{/if}</div>
    {/each}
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
  .voce { display: flex; align-items: center; gap: 12px; border-top: 1px solid var(--riga); padding: 10px 0; }
  .chi { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .chi strong { display: block; font: 700 18px/1.25 var(--titoli); }
</style>
