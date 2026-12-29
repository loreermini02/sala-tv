<script>
  // Il primo avvio: una cosa per schermata.
  import { sala } from '../lib/sala.svelte.js';
  import { prova } from '../lib/rete.js';
  import { conta } from '../lib/testi.js';
  import Icona from '../pezzi/Icona.svelte';
  import Logo from '../pezzi/Logo.svelte';
  import Copia from '../pezzi/Copia.svelte';
  import EntraEmail from '../pezzi/EntraEmail.svelte';
  import ChiaveYouTube from '../pezzi/ChiaveYouTube.svelte';
  import Interessi from '../pezzi/Interessi.svelte';
  import CercaCanale from '../pezzi/CercaCanale.svelte';
  const PASSI = 6, SITO = location.origin + location.pathname;
  let gia = $state(false), inviata = $state(false), errore = $state(''), provo = $state(false), cima = $state();
  let url = $state(sala.conf?.url || ''), chiave = $state(sala.conf?.chiave || '');
  const vai = (n) => { sala.passo = n; errore = ''; inviata = false; };
  $effect(() => { sala.passo; gia; inviata; cima?.scrollTo(0, 0); });

  async function controlla(e) {
    e.preventDefault(); errore = '';
    // Va bene anche senza https://, o copiato dalla barra mentre si è nel progetto.
    const ref = url.trim().toLowerCase().match(/^(?:https?:\/\/)?([a-z0-9-]+)\.supabase\.co(?:\/|$)|\/dashboard\/project\/([a-z0-9]+)/), u = ref && 'https://' + (ref[1] || ref[2]) + '.supabase.co', k = chiave.trim();
    if (!u) { errore = 'Scrivi l’indirizzo completo, per esempio https://abcd1234.supabase.co.'; return; }
    if (k.startsWith('sb_secret_')) { errore = 'Questa è la chiave segreta, che apre tutto il progetto. Usa quella pubblica, che inizia con sb_publishable_.'; return; }
    if (!/^sb_publishable_\S{4,}$/.test(k)) { errore = 'La chiave pubblica inizia con sb_publishable_.'; return; }
    provo = true;
    try {
      const v = await prova({ url: u, chiave: k });
      if (v < 2) errore = gia ? 'Il progetto risponde, ma dentro non c’è una Sala aggiornata. Torna indietro e tocca Comincia.' : 'Il progetto risponde, ma le tabelle non ci sono o sono vecchie. Copia lo schema del punto 2 e avvialo nell’SQL Editor.';
      else { await sala.cambia({ url: u, chiave: k }); gia = false; vai(3); }
    } catch (x) { errore = x.message === 'chiave' ? 'Supabase non accetta questa chiave. Copiala di nuovo dal pulsante Connect.' : 'Il progetto non risponde. Controlla l’indirizzo e, se è in pausa, riattivalo su supabase.com.'; }
    provo = false;
  }
  function apriSala() { localStorage.setItem('sala:avvio', 'fatto'); location.hash = '#/home'; sala.fase = 'dentro'; sala.lavora(); }
  const schema = async () => { const r = await fetch('supabase/installa.sql'); if (!r.ok) throw new Error('schema'); return r.text(); };
</script>
{#snippet campi()}
  <div class="campi">
    <div><label class="etichetta" for="url">Indirizzo del progetto</label><input id="url" class="campo" type="url" autocomplete="off" autocapitalize="off" spellcheck="false" bind:value={url} placeholder="https://abcd1234.supabase.co"></div>
    <div><label class="etichetta" for="chiave">Chiave pubblica</label><input id="chiave" class="campo" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" bind:value={chiave} placeholder="sb_publishable_…"></div>
  </div>
{/snippet}
<div class="avvio" bind:this={cima}>
  <div class="testa"><div class="velo"><div class="colonna">
    {#if sala.passo === 1 && !gia}<div class="marchio">Sala</div>{/if}
    <div class="dove">{#if gia || (sala.passo > 1 && sala.passo !== 4 && sala.passo !== 5)}<button class="tondo" aria-label="Indietro" onclick={() => { if (gia) { gia = false; errore = ''; } else if (inviata) inviata = false; else vai(sala.passo - 1); }}><Icona nome="sinistra" lato={20} /></button>{/if}<span aria-live="polite">{gia ? 'Ho già una Sala' : 'Passo ' + sala.passo + ' di ' + PASSI}</span></div>
    {#if !gia}<div class="tacche" aria-hidden="true">{#each { length: PASSI } as _, i (i)}<span class={{ si: i < sala.passo }}></span>{/each}</div>{/if}
  </div></div></div>
  {#key sala.passo + (gia ? 10 : 0) + (inviata ? 20 : 0)}
  <div class="colonna corpo entra">
    {#if gia}
      <h1>Ritrova la tua Sala</h1><p>Canali, interessi e video visti sono già nel tuo Supabase. Bastano i dati che hai usato la prima volta.</p>
      <form novalidate onsubmit={controlla}>{@render campi()}<div class="nota">Li trovi in Supabase con il pulsante Connect.</div>{#if errore}<div class="errore" role="alert">{errore}</div>{/if}<button class="tasto forte largo" disabled={provo}>{provo ? 'Controllo…' : 'Continua'}</button></form>
    {:else if sala.passo === 1}
      <h1>I tuoi video, alle tue regole</h1><p>Qui trovi solo i video dei canali che scegli tu, più qualcuno nuovo in tema con i tuoi interessi. Niente home infinita.</p>
      <div class="riquadro due"><div>Prima servono due cose tue. Si creano una volta sola, e ti guido nei prossimi passi.</div><div><strong>Un progetto Supabase</strong><div>La Sala non ha un archivio suo: canali e video visti stanno lì, e li vedi solo tu.</div></div><div><strong>Una chiave di YouTube</strong><div>Serve per cercare i canali e sapere quanto durano i video.</div></div></div>
      <div class="piede"><button class="tasto forte largo" onclick={() => vai(2)}>Comincia</button><button class="tasto vuoto largo" onclick={() => { gia = true; errore = ''; }}>Ho già una Sala</button></div>
    {:else if sala.passo === 2}
      <h1>Collega Supabase</h1><p>È il posto dove la Sala tiene i tuoi dati.</p>
      <form novalidate onsubmit={controlla}>
        <ol>
          <li><div><h3>Crea un progetto</h3><div>Su <a href="https://supabase.com/dashboard" target="_blank" rel="noopener">supabase.com</a>. È gratis.</div></div></li>
          <li><div><h3>Crea le tabelle</h3><div>Copia lo schema, incollalo nell’SQL Editor del progetto e avvialo.</div><Copia testo="Copia lo schema" fatto="Schema copiato" prendi={schema} /></div></li>
          <li><div><h3>Scrivi l’indirizzo della Sala</h3><div>In Authentication, URL Configuration, incollalo in Site URL. Serve per tornare qui dall’email di accesso.</div><Copia testo="Copia {SITO.replace(/^https?:\/\//, '')}" fatto="Indirizzo copiato" prendi={() => SITO} /></div></li>
          <li><div><h3>Incolla qui i suoi dati</h3><div>Li trovi con il pulsante Connect.</div>{@render campi()}</div></li>
        </ol>
        {#if errore}<div class="errore" role="alert">{errore}</div>{/if}
        <button class="tasto forte largo" disabled={provo}>{provo ? 'Controllo…' : 'Controlla e continua'}</button>
      </form>
    {:else if sala.passo === 3}
      {#if !inviata}<h1>Entra con la tua email</h1><p>Niente password: ti arriva un link da toccare.</p>{/if}
      <EntraEmail bind:inviata />
    {:else if sala.passo === 4}
      <h1>Collega YouTube</h1><p>Con una chiave tua la Sala cerca i canali e sa quanto durano i video. È gratis e si fa una volta sola, con il tuo account Google.</p>
      <ol>
        <li><div><h3>Crea un progetto</h3><div>Su <a href="https://console.cloud.google.com" target="_blank" rel="noopener">Google Cloud</a>.</div></div></li>
        <li><div><h3>Attiva YouTube</h3><div>In API e servizi, Libreria, cerca «YouTube Data API v3» e attivala.</div></div></li>
        <li><div><h3>Crea la chiave</h3><div>In Credenziali crea una chiave API e limitala a YouTube Data API v3. Poi incollala qui.</div><div class="campi"><ChiaveYouTube largo testo="Controlla e continua" fatto={() => vai(5)} /></div></div></li>
      </ol>
    {:else if sala.passo === 5}
      <h1>Che cosa ti interessa?</h1><p>Decide quali video nuovi ti propone «Per te» in Home. Puoi cambiare idea quando vuoi, in Impostazioni.</p>
      <Interessi />
      <div class="piede fermo">{#if sala.accesi.length}<button class="tasto forte largo" onclick={() => vai(6)}>Continua con {conta(sala.accesi.length, 'interesse', 'interessi')}</button>{:else}<button class="link" onclick={() => vai(6)}>Lo faccio dopo</button>{/if}</div>
    {:else}
      <h1>Scegli i primi canali</h1><p>Cercali per nome o incolla il link. Se ne aggiungono altri quando vuoi, in Canali.</p>
      <CercaCanale />
      {#if sala.seguiti.length}<h2>Canali scelti</h2>{#each sala.seguiti as c (c.id)}<div class="scelto"><Logo {c} /><strong>{c.nome}</strong><button class="tondo" aria-label="Togli {c.nome}" onclick={() => sala.canale(c.id, { seguito: false })}><Icona nome="via" lato={18} /></button></div>{/each}{/if}
      <div class="piede fermo">{#if sala.seguiti.length}<button class="tasto forte largo" onclick={apriSala}>Apri la Sala con {conta(sala.seguiti.length, 'canale', 'canali')}</button>{:else}<button class="link" onclick={apriSala}>Lo faccio dopo</button>{/if}</div>
    {/if}
  </div>
  {/key}
</div>
<style>
  .avvio { height: 100%; overflow-y: auto; }
  .testa { background: repeating-linear-gradient(90deg, #4A1439 0, #7E2C66 16px, #5C1A49 30px, #4A1439 40px); }
  .velo { background: rgba(42, 10, 33, .45); border-bottom: 8px solid var(--arancio); color: #fff; }
  .colonna { max-width: 560px; margin: 0 auto; padding: 6px 20px 14px; }
  .marchio { padding: 24px 0 22px; text-align: center; font: 700 44px/1.1 var(--titoli); }
  .dove { display: flex; align-items: center; min-height: 44px; font-weight: 600; }
  .dove .tondo { margin-left: -12px; }
  .tacche { display: flex; gap: 6px; }
  .tacche span { flex: 1; height: 5px; border-radius: 3px; background: rgba(255, 255, 255, .32); }
  .tacche .si { background: var(--arancio); }
  .corpo { padding: 26px 20px 48px; }
  h1 { font-size: 30px; line-height: 1.1; }
  .corpo > p { margin: 8px 0 24px; color: var(--tenue); }
  .due { display: flex; flex-direction: column; gap: 12px; }
  .campi { display: flex; flex-direction: column; gap: 14px; padding-top: 12px; }
  .nota { padding-top: 8px; }
  ol { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 22px; counter-reset: n; }
  li { display: flex; gap: 14px; counter-increment: n; }
  li::before { content: counter(n); flex: none; width: 30px; height: 30px; border-radius: 15px; background: var(--prugna); color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; }
  li > div { flex: 1; min-width: 0; color: var(--tenue); }
  li h3 { font-size: 19px; line-height: 30px; color: var(--testo); }
  li :global(.tasto) { margin-top: 8px; color: var(--testo); }
  .errore { margin-top: 18px; }
  form > .tasto { margin-top: 20px; }
  .piede { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 24px; }
  .fermo { position: sticky; bottom: 0; background: var(--fondo); padding: 14px 0 20px; }
  h2 { font-size: 20px; padding-bottom: 10px; }
  .scelto { display: flex; align-items: center; gap: 12px; border-top: 1px solid var(--riga); padding: 8px 0; }
  .scelto strong { flex: 1; min-width: 0; overflow-wrap: anywhere; }
</style>
