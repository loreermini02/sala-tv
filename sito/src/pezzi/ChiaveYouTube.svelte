<script>
  import { fai, tipoDi } from '../lib/rete.js';
  import { sala } from '../lib/sala.svelte.js';
  let { fatto, testo = 'Prova e salva', largo = false } = $props();
  let chiave = $state(''), errore = $state(''), provo = $state(false);
  // La chiave va dritta nella cassaforte di Supabase. Per sapere se funziona si chiede a YouTube un canale.
  async function salva(e) {
    e.preventDefault();
    const k = chiave.trim(); errore = '';
    if (k.length < 20 || /\s/.test(k)) { errore = 'La chiave non è completa: incollala tutta, senza spazi.'; return; }
    provo = true;
    try {
      await fai('salva_chiave_youtube', { p_chiave: k });
      await fai('trova_canale', { p_testo: '@youtube' });
      sala.imp = { ...sala.imp, chiave_youtube_fine: k.slice(-4), errore_youtube: null };
      chiave = ''; fatto();
    } catch (x) {
      errore = { ytChiave: 'Google rifiuta la chiave. Controlla di averla copiata intera e che «YouTube Data API v3» sia attiva nel progetto.', ytRete: 'YouTube non risponde. Riprova tra poco.', ytFinite: 'Le richieste di questa chiave sono finite per oggi. Riprova domani mattina.', rete: 'Supabase non risponde. Riprova tra poco.' }[tipoDi(x)] || 'Non sono riuscita a controllare la chiave. Riprova.';
    }
    provo = false;
  }
</script>
<form onsubmit={salva}>
  <label class="etichetta" for="chiave-yt">Chiave di YouTube</label>
  <input id="chiave-yt" class="campo" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" bind:value={chiave} placeholder="AIza…">
  <div class="nota">Resta cifrata nel tuo Supabase: da qui non si può più rileggere.</div>
  {#if errore}<div class="errore" role="alert">{errore}</div>{/if}
  <button class={['tasto forte', { largo }]} disabled={provo || !chiave.trim()}>{provo ? 'Controllo…' : testo}</button>
</form>
<style>
  .nota { padding: 4px 0 12px; }
  .errore { margin-bottom: 12px; }
</style>
