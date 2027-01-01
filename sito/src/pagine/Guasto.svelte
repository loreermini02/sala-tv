<script>
  import { sala } from '../lib/sala.svelte.js';
  import { prova } from '../lib/rete.js';
  import Copia from '../pezzi/Copia.svelte';
  import EntraEmail from '../pezzi/EntraEmail.svelte';
  const PAGINE = {
    rete: ['Manca la connessione', 'Appena torna, la Sala si riapre da sola.'],
    supabase: ['Il tuo Supabase non risponde', 'Di solito è in pausa: succede ai progetti gratuiti dopo una settimana di poco uso. I tuoi dati sono ancora lì.'],
    tabelle: ['Le tabelle sono da aggiornare', 'Questa versione della Sala usa tabelle più nuove di quelle nel tuo Supabase. Canali, interessi e video visti restano come sono.'],
    chiaveSb: ['Supabase non accetta più la chiave', 'Forse è stata cambiata o cancellata. Apri il progetto su supabase.com, premi Connect e copia la chiave pubblica.'],
    accesso: ['Rientra nella Sala', 'L’accesso su questo computer è scaduto. Ti mando per email un link nuovo e ritrovi tutto com’era.'],
    link: ['Questo link non vale più', 'Ogni link funziona una volta sola e per poco tempo. Te ne mando uno nuovo per email.'],
    altrove: ['Hai aperto il link in un altro browser', 'Qui la Sala non è ancora collegata al tuo Supabase. Torna nel browser dove hai chiesto l’email e apri il link da lì.'],
    altrui: ['Questa Sala è di un’altra persona', 'Ogni progetto Supabase ha una Sala sola, di chi è entrato per primo. Per averne una tua serve un progetto tuo.'],
    errore: ['La Sala si è fermata', 'È un errore della Sala, non tuo. Quello che avevi salvato è al sicuro nel tuo Supabase.']
  };
  let g = $derived(sala.internet ? sala.guasto : 'rete'), [titolo, testo] = $derived(PAGINE[g] || PAGINE.errore);
  let inviata = $state(false), chiave = $state(''), errore = $state(''), provo = $state(false);
  const riprova = async () => { provo = true; await sala.ricomincia(); provo = false; };
  async function nuova(e) {
    e.preventDefault(); errore = '';
    const k = chiave.trim();
    if (!/^sb_publishable_\S{4,}$/.test(k)) { errore = 'Questa non è la chiave pubblica: quella inizia con sb_publishable_.'; return; }
    provo = true;
    try { await prova({ url: sala.conf.url, chiave: k }); await sala.cambia({ ...sala.conf, chiave: k }); await sala.ricomincia(); } catch { errore = 'Supabase non accetta nemmeno questa chiave. Copiala di nuovo da Connect.'; }
    provo = false;
  }
</script>
<div class="guasto">
  <div class="testa"><div><span class="marchio">Sala</span>{#if g !== 'rete'}<button class="link" onclick={() => sala.esci()}>Esci ed entra con altri dati</button>{/if}</div></div>
  <div class="corpo entra">
    {#if !inviata}<h1>{titolo}</h1><p>{testo}</p>{/if}
    {#if g === 'rete'}<button class="tasto forte largo" onclick={() => { sala.internet = navigator.onLine; if (sala.internet) location.reload(); }}>Riprova</button>
    {:else if g === 'supabase'}
      <ol><li><div><h3>Apri il progetto</h3>Su <a href="https://supabase.com/dashboard" target="_blank" rel="noopener">supabase.com</a>, con il tuo account.</div></li><li><div><h3>Riattivalo</h3>Se è in pausa, premi «Resume project» e aspetta qualche minuto.</div></li><li><div><h3>Torna qui</h3>Quando il progetto è attivo, premi Riprova.</div></li></ol>
      <button class="tasto forte largo" disabled={provo} onclick={riprova}>{provo ? 'Provo…' : 'Riprova'}</button>
    {:else if g === 'tabelle'}
      <ol><li><div><h3>Copia l’aggiornamento</h3><Copia testo="Copia lo schema" fatto="Schema copiato" prendi={async () => { const r = await fetch('supabase/installa.sql'); if (!r.ok) throw new Error('schema'); return r.text(); }} /></div></li><li><div><h3>Avvialo in Supabase</h3>Su <a href="https://supabase.com/dashboard" target="_blank" rel="noopener">supabase.com</a>, nell’SQL Editor del progetto: incolla e premi Run.</div></li></ol>
      <button class="tasto forte largo" disabled={provo} onclick={riprova}>{provo ? 'Controllo…' : 'Fatto, controlla'}</button>
    {:else if g === 'chiaveSb'}
      <form onsubmit={nuova}><label class="etichetta" for="chiave">Chiave pubblica</label><input id="chiave" class="campo" type="text" autocomplete="off" spellcheck="false" bind:value={chiave} placeholder="sb_publishable_…">{#if errore}<div class="errore" role="alert">{errore}</div>{/if}<button class="tasto forte largo" disabled={provo}>{provo ? 'Provo…' : 'Prova e riapri'}</button></form>
    {:else if g === 'accesso' || g === 'link'}<EntraEmail bind:inviata />
    {:else if g === 'altrove'}<button class="tasto vuoto largo" onclick={() => { sala.guasto = null; sala.fase = 'avvio'; }}>Collega la Sala anche qui</button>
    {:else if g !== 'altrui'}<button class="tasto forte largo" onclick={() => location.reload()}>Ricarica la Sala</button>{/if}
  </div>
</div>
<style>
  .guasto { height: 100%; overflow-y: auto; }
  .testa { background: var(--prugna); border-bottom: 8px solid var(--arancio); color: #fff; }
  .testa div { max-width: 560px; margin: 0 auto; padding: 16px 20px 14px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
  .marchio { font: 700 26px/1.1 var(--titoli); }
  .testa .link { color: #F7EAF3; }
  .corpo { max-width: 560px; margin: 0 auto; padding: 44px 20px 40px; }
  p { margin: 10px 0 26px; font-size: 17px; color: var(--tenue); }
  ol { margin: 0 0 26px; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 18px; counter-reset: n; }
  li { display: flex; gap: 14px; counter-increment: n; color: var(--tenue); }
  li::before { content: counter(n); flex: none; width: 30px; height: 30px; border-radius: 15px; background: var(--prugna); color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; }
  li h3 { font-size: 19px; line-height: 30px; color: var(--testo); }
  form .tasto { margin-top: 20px; }
  .errore { margin-top: 14px; }
</style>
