<script>
  // Il primo avvio: una cosa per schermata.
  import { sala, VERSIONE } from '../lib/sala.svelte.js';
  import { prova } from '../lib/rete.js';
  import { conta, elenco, maiuscola } from '../lib/testi.js';
  import Icona from '../pezzi/Icona.svelte';
  import Logo from '../pezzi/Logo.svelte';
  import Copia from '../pezzi/Copia.svelte';
  import EntraEmail from '../pezzi/EntraEmail.svelte';
  import ChiaveYouTube from '../pezzi/ChiaveYouTube.svelte';
  import ListaTemi from '../pezzi/ListaTemi.svelte';
  import CercaCanale from '../pezzi/CercaCanale.svelte';
  import CaricaCronologia from '../pezzi/CaricaCronologia.svelte';
  import Effetto from '../pezzi/Effetto.svelte';
  import Importa from '../pezzi/Importa.svelte';
  import Importo from '../pezzi/Importo.svelte';
  import Settimana from '../pezzi/Settimana.svelte';
  import Guida from './Guida.svelte';
  import { guida } from '../lib/guida.svelte.js';
  import { analisi } from '../lib/analisi.svelte.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { GIORNI, daSalvare, dataTxt } from '../lib/orari.js';
  import { tipoDi } from '../lib/rete.js';
  const PASSI = 8, SITO = location.origin + location.pathname;
  // Il file di Google arriva dopo minuti, ore o giorni: al passo 5 si chiede e si va avanti, poi ci pensa la Home.
  // Chi ce l'ha già fa subito la guida, e quello che sceglie lì non si chiede di nuovo.
  let guarda = $state(false), ho = $state(false), fatti = $state.raw([]);
  const SCELTI = { 6: 'gli orari', 7: 'gli interessi', 8: 'i canali' }, PASSO = { orari: 6, interessi: 7, canali: 8 };
  const avanti = () => { let n = sala.passo + 1; while (fatti.includes(n)) n++; vai(n); }, dietro = () => { let n = sala.passo - 1; while (fatti.includes(n)) n--; vai(n); };
  function scelte(l) { guarda = false; if (!l) return vai(5); fatti = l.map((p) => PASSO[p]); sala.passo = 5; avanti(); }
  $effect(() => { if (sala.passo >= 5) analisi.apri(); });
  let importa = $state(false), gia = $state(false), inviata = $state(false), errore = $state(''), provo = $state(false), cima = $state();
  let url = $state(sala.conf?.url || ''), chiave = $state(sala.conf?.chiave || '');
  const vai = (n) => { sala.passo = n; errore = ''; inviata = importa = ho = false; };
  $effect(() => { sala.passo; gia; inviata; importa; guarda; ho; cima?.scrollTo(0, 0); });

  async function controlla(e) {
    e.preventDefault(); errore = '';
    // Va bene anche senza https://, o copiato dalla barra mentre si è nel progetto.
    const ref = url.trim().toLowerCase().match(/^(?:https?:\/\/)?([a-z0-9-]+)\.supabase\.co(?:\/|$)|\/dashboard\/project\/([a-z0-9]+)/), u = ref && 'https://' + (ref[1] || ref[2]) + '.supabase.co', k = chiave.trim();
    if (!u) { errore = 'Scrivi l’indirizzo completo, per esempio https://abcd1234.supabase.co.'; return; }
    if (k.startsWith('sb_secret_')) { errore = 'Questa è la chiave segreta, che apre tutto il progetto. Usa quella pubblica, che inizia con sb_publishable_.'; return; }
    if (!/^sb_publishable_\S{4,}$/.test(k)) { errore = 'Questa non è la chiave pubblica: quella inizia con sb_publishable_.'; return; }
    provo = true;
    try {
      const v = await prova({ url: u, chiave: k });
      if (v < VERSIONE) errore = gia ? 'Il progetto risponde, ma dentro non c’è una Sala aggiornata. Torna indietro e premi Comincia: ti guida a crearla o aggiornarla.' : 'Il progetto risponde, ma le tabelle non ci sono o sono vecchie. Copia lo schema del punto 2, incollalo nell’SQL Editor e premi Run.';
      else { await sala.cambia({ url: u, chiave: k }); gia = false; vai(3); }
    } catch (x) { errore = x.message === 'chiave' ? 'Supabase non accetta questa chiave. Copiala di nuovo dal pulsante Connect.' : 'Il progetto non risponde. Controlla l’indirizzo e, se è in pausa, riattivalo su supabase.com.'; }
    provo = false;
  }
  // Quando si guarda: si parte da un'ora ogni sera tra le 21 e le 23. Se c'è già qualcosa di scelto, da quello.
  let settimana = $state.raw(null), storto = $state(-1), generale = $derived(tempo.scelte.ora.find((r) => r.generale));
  const limitata = (r) => r.giorni.some((g) => g.pausa || !g.tutto || g.conLimite);
  $effect(() => { if (sala.passo === 6 && !settimana && generale?.id) settimana = limitata(generale) ? generale.giorni : generale.giorni.map((g) => ({ ...g, tutto: false, fasce: [[1260, 1380]], conLimite: true, limite: 60 })); });
  async function orari(limiti) {
    errore = '';
    if (limiti && storto >= 0) { errore = maiuscola(GIORNI[storto]) + ' ha fasce che si sovrappongono. Correggile per continuare.'; return; }
    if (!limiti && !limitata(generale)) return avanti();
    provo = true;
    try { await tempo.salva([{ id: generale.id, nome: generale.nome, colore: generale.colore, versione: generale.versione, dati: daSalvare({ ...generale, giorni: limiti ? settimana : generale.giorni.map((g) => ({ ...g, pausa: false, tutto: true, conLimite: false, conExtra: false, conPerm: false })) }) }]); if (!limiti) settimana = null; avanti(); }
    catch (x) { errore = tipoDi(x) === 'rete' ? 'Supabase non risponde. Riprova tra poco.' : 'Non sono riuscita a salvare gli orari. Riprova.'; if (tipoDi(x) === 'cambiata') tempo.sincronizza().catch(() => {}); }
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
{#if guarda}<div class="avvio intera"><Guida fine={scelte} /></div>
{:else}
<div class="avvio" bind:this={cima}>
  <div class="testa"><div class="velo"><div class="colonna">
    {#if sala.passo === 1 && !gia}<div class="marchio">Sala</div>{/if}
    <div class="dove">{#if gia || (sala.passo > 1 && sala.passo !== 4 && (sala.passo !== 5 || ho))}<button class="tondo" aria-label="Indietro" onclick={() => { if (gia) { gia = false; errore = ''; } else if (inviata) inviata = false; else if (importa) importa = false; else if (ho) ho = false; else dietro(); }}><Icona nome="sinistra" lato={20} /></button>{/if}<span aria-live="polite">{gia ? 'Ho già una Sala' : sala.passo > PASSI ? 'Fatto' : 'Passo ' + sala.passo + ' di ' + PASSI + (sala.passo === 5 ? ', facoltativo' : '')}</span></div>
    {#if !gia}<div class="tacche" aria-hidden="true">{#each { length: PASSI } as _, i (i)}<span class={{ si: i < sala.passo }}></span>{/each}</div>{/if}
  </div></div></div>
  {#key sala.passo + (gia ? 10 : 0) + (inviata ? 20 : 0) + (importa ? 40 : 0) + (ho ? 80 : 0)}
  <div class="colonna corpo entra">
    {#if gia}
      <h1>Ritrova la tua Sala</h1><p>Canali, interessi e video visti sono già nel tuo Supabase. Per collegarti servono l’indirizzo e la chiave pubblica che hai usato la prima volta.</p>
      <form novalidate onsubmit={controlla}>{@render campi()}<div class="nota">Li trovi nel tuo progetto Supabase, premendo Connect.</div>{#if errore}<div class="errore" role="alert">{errore}</div>{/if}<button class="tasto forte largo" disabled={provo}>{provo ? 'Controllo…' : 'Continua'}</button></form>
    {:else if sala.passo === 1}
      <h1>I tuoi video, alle tue regole</h1><p>La Sala è un modo di guardare YouTube senza home infinita: trovi i video dei canali che scegli tu, più qualche suggerimento da altri canali sui temi che ti interessano.</p>
      <div class="riquadro due"><div>Per cominciare servono due cose, gratuite. Si creano una volta sola: ti guido nei prossimi passi.</div><div><strong>Un progetto Supabase</strong><div>È un database online: ci stanno i tuoi canali e i video visti, e li vedi solo tu.</div></div><div><strong>Una chiave di YouTube</strong><div>È un codice di Google: serve per cercare i canali e sapere quanto durano i video.</div></div></div>
      <div class="piede"><button class="tasto forte largo" onclick={() => vai(2)}>Comincia</button><button class="tasto vuoto largo" onclick={() => { gia = true; errore = ''; }}>Ho già una Sala</button></div>
    {:else if sala.passo === 2}
      <h1>Collega Supabase</h1><p>È il posto dove la Sala tiene i tuoi dati.</p>
      <form novalidate onsubmit={controlla}>
        <ol class="passi">
          <li><div><h3>Crea un progetto</h3><div>Su <a href="https://supabase.com/dashboard" target="_blank" rel="noopener">supabase.com</a>. È gratis.</div></div></li>
          <li><div><h3>Crea le tabelle</h3><div>Copia lo schema, incollalo nell’SQL Editor del progetto e premi Run.</div><Copia testo="Copia lo schema" fatto="Schema copiato" prendi={schema} /></div></li>
          <li><div><h3>Scrivi l’indirizzo della Sala</h3><div>Copialo, poi in Supabase apri Authentication, URL Configuration e incollalo in Site URL. Così il link dell’email di accesso ti riporta qui.</div><Copia testo="Copia {SITO.replace(/^https?:\/\//, '')}" fatto="Indirizzo copiato" prendi={() => SITO} /></div></li>
          <li><div><h3>Incolla qui indirizzo e chiave</h3><div>Nel progetto Supabase premi Connect: trovi tutti e due.</div>{@render campi()}</div></li>
        </ol>
        {#if errore}<div class="errore" role="alert">{errore}</div>{/if}
        <button class="tasto forte largo" disabled={provo}>{provo ? 'Controllo…' : 'Controlla e continua'}</button>
      </form>
    {:else if sala.passo === 3}
      {#if !inviata}<h1>Entra con la tua email</h1><p>Niente password: ti arriva un’email con un link che ti fa entrare.</p>{/if}
      <EntraEmail bind:inviata />
    {:else if sala.passo === 4}
      <h1>Collega YouTube</h1><p>Con una chiave tua la Sala cerca i canali e sa quanto durano i video. È gratis e si fa una volta sola, con il tuo account Google.</p>
      <ol class="passi">
        <li><div><h3>Crea un progetto</h3><div>Su <a href="https://console.cloud.google.com" target="_blank" rel="noopener">Google Cloud</a>.</div></div></li>
        <li><div><h3>Attiva YouTube</h3><div>In API e servizi, Libreria, cerca «YouTube Data API v3» e attivala.</div></div></li>
        <li><div><h3>Crea la chiave</h3><div>In Credenziali crea una chiave API e limitala a YouTube Data API v3. Poi incollala qui.</div><div class="campi"><ChiaveYouTube largo testo="Controlla e continua" fatto={() => vai(5)} /></div></div></li>
      </ol>
    {:else if sala.passo === 5}
      {#if analisi.c}<h1>Parti da quello che guardi già</h1><p>Dalla tua cronologia di YouTube ti propongo orari, interessi e canali. Poi scegli tu.</p>
        <div class="riquadro offri"><strong>La tua cronologia di YouTube è già qui</strong><div>Ultimo caricamento: {dataTxt(analisi.dati.caricato)} {analisi.dati.caricato.slice(0, 4)}. Resta in questo browser.</div><button class="tasto bianco" onclick={() => { guida.comincia(); guarda = true; }}>Vedi le proposte</button></div><div class="piede"><button class="tasto forte largo" onclick={avanti}>Continua</button></div>
      {:else if ho}<h1>Carica il file di Google</h1><p>Lo leggo qui, sul tuo computer, e ti propongo orari, interessi e canali.</p>
        <CaricaCronologia fatto={() => { ho = false; guida.comincia(); guarda = true; }} />
      {:else}<h1>Parti da quello che guardi già?</h1><p>Con la tua cronologia di YouTube ti propongo orari, interessi e canali su misura. Google ci mette un po’ a prepararla: chiedila adesso, e intanto vai avanti.</p>
        <ol class="passi">
          <li><div><h3>Chiedi il file a Google</h3><div>Su <a href="https://takeout.google.com" target="_blank" rel="noopener" onclick={() => guida.chiedi()}>Google Takeout</a> togli la spunta a tutto tranne YouTube, e di YouTube tieni cronologia e iscrizioni. Poi in «Più formati», alla voce Cronologia, scegli JSON.</div></div></li>
          <li><div><h3>Vai avanti senza aspettare</h3><div>Di solito il file arriva in giornata. Nei prossimi passi fai intanto le prime scelte a mano.</div></div></li>
          <li><div><h3>Caricalo quando arriva</h3><div>Te lo ricordo io in Home. Da lì vedi le proposte e correggi quello che vuoi.</div></div></li>
        </ol>
        <div class="piede"><button class="tasto forte largo" onclick={() => { guida.chiedi(); avanti(); }}>Ho chiesto il file, continua</button><button class="tasto vuoto largo" onclick={() => { ho = true; }}>Ho già il file</button><button class="link" onclick={() => { guida.lascia(); avanti(); }}>Continua senza</button></div>{/if}
    {:else if sala.passo === 6}
      <h1>Quando vuoi guardare?</h1><p>Premi un giorno per scegliere in quali ore e per quanto tempo puoi guardare, poi copialo sugli altri. {guida.chiesto ? 'Per ora basta un’idea: quando arriva il file ti propongo orari dalla tua routine.' : 'Li cambi quando vuoi, in Regole.'}</p>
      {#if settimana}<Settimana subito bind:storto giorni={settimana} cambia={(ii, d) => { settimana = settimana.map((g, i) => ii.includes(i) ? { ...g, ...d } : g); errore = ''; }} />
        <div class="effetto"><strong>Quanto guarderesti</strong><Effetto r={{ ...generale, giorni: settimana }} carica={() => vai(5)} /></div>{/if}
      <div class="piede fermo">{#if errore}<div class="errore" role="alert">{errore}</div>{/if}<button class="tasto forte largo" disabled={provo || !settimana} onclick={() => orari(true)}>{provo ? 'Salvo…' : 'Continua'}</button><button class="link" disabled={provo} onclick={() => orari(false)}>Salta, per ora nessun limite</button></div>
    {:else if sala.passo === 7}
      <h1>Che cosa ti interessa?</h1><p>Dai temi che scegli dipendono l’ordine dei video in Home e quelli che ti suggerisco da canali che non segui. {guida.chiesto ? 'Bastano due o tre temi: con il file ti propongo gli altri.' : 'Puoi cambiare idea quando vuoi, in Interessi.'}</p>
      <ListaTemi />
      <div class="piede fermo">{#if sala.miei.length}<button class="tasto forte largo" onclick={avanti}>Continua con {conta(sala.miei.length, 'interesse', 'interessi')}</button>{:else}<button class="link" onclick={avanti}>Lo faccio dopo</button>{/if}</div>
    {:else if sala.passo > PASSI}
      <h1>La tua Sala è pronta</h1><p>Dalla cronologia di YouTube hai già scelto {elenco(fatti.map((n) => SCELTI[n]))}: {fatti.length > 1 ? 'quei passi li ho saltati' : 'quel passo l’ho saltato'}. Puoi cambiare tutto quando vuoi.</p>
      <Importo />
      <div class="piede"><button class="tasto forte largo" disabled={sala.importo?.va} onclick={apriSala}>Apri la Sala con {conta(sala.seguiti.length, 'canale', 'canali')}</button></div>
    {:else if importa}<Importa fatto={() => { importa = false; }} />
    {:else}
      <h1>Scegli i primi canali</h1><p>Sono quelli di cui vedrai i video nuovi. Cercali per nome o incolla il link; ne aggiungi altri quando vuoi, in Canali.</p>
      <Importo />
      {#if !sala.importo}<div class="riquadro offri"><strong>Segui già dei canali su YouTube?</strong><div>Scarichi l’elenco da Google e scegli quali tenere, tutti in una volta.</div><button class="tasto bianco" onclick={() => { importa = true; }}>Importa da YouTube</button></div>{/if}
      <CercaCanale />
      {#if sala.seguiti.length}<h2>Canali scelti</h2>{#each sala.seguiti as c (c.id)}<div class="scelto"><Logo {c} /><strong>{c.nome}</strong><button class="tondo" aria-label="Togli {c.nome}" onclick={() => sala.canale(c.id, { seguito: false })}><Icona nome="via" lato={18} /></button></div>{/each}{/if}
      <div class="piede fermo">{#if sala.seguiti.length}<button class="tasto forte largo" disabled={sala.importo?.va} onclick={apriSala}>Apri la Sala con {conta(sala.seguiti.length, 'canale', 'canali')}</button>{:else}<button class="link" onclick={apriSala}>Lo faccio dopo</button>{/if}</div>
    {/if}
  </div>
  {/key}
</div>
{/if}
<style>
  .avvio { height: 100%; overflow-y: auto; }
  .intera :global(.pagina) { margin: 0 auto; }
  .effetto { margin-top: 24px; }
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
  li :global(.tasto) { margin-top: 8px; color: var(--testo); }
  .errore { margin-top: 18px; }
  .fermo .errore { margin: 0; align-self: stretch; }
  form > .tasto { margin-top: 20px; }
  .offri { margin-bottom: 18px; }
  .offri .tasto { margin-top: 10px; background: #fff; }
  .piede { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 24px; }
  .fermo { position: sticky; bottom: 0; z-index: 2; background: var(--fondo); padding: 14px 0 20px; }
  h2 { font-size: 20px; padding-bottom: 10px; }
  .scelto { display: flex; align-items: center; gap: 12px; border-top: 1px solid var(--riga); padding: 8px 0; }
  .scelto strong { flex: 1; min-width: 0; overflow-wrap: anywhere; }
</style>
