<script>
  // Il link di accesso via email: chiederlo, rimandarlo, cambiare indirizzo.
  import { sala } from '../lib/sala.svelte.js';
  import { mandaLink, collega } from '../lib/rete.js';
  import { aggiunte, pezzo } from '../lib/aggiunte.svelte.js';
  let { inviata = $bindable(false) } = $props();
  let errore = $state(''), mando = $state(false), tra = $state(0), orologio;
  const ERRORI = { email_address_not_authorized: 'Supabase manda email solo a chi fa parte del progetto. Usa quella del tuo account Supabase.', email_address_invalid: 'Questa email non è valida.', signup_disabled: 'Nel tuo Supabase le iscrizioni sono spente. Riaccendile in Authentication, Sign In / Providers.', email_provider_disabled: 'Nel tuo Supabase l’accesso con email è spento. Riaccendilo in Authentication, Sign In / Providers.' };
  function conta(s) { tra = s; clearInterval(orologio); orologio = setInterval(() => { if (--tra <= 0) clearInterval(orologio); }, 1000); }
  $effect(() => () => clearInterval(orologio));
  async function manda(e) {
    e?.preventDefault(); errore = '';
    const a = sala.email.trim();
    if (!/^\S+@\S+\.\S+$/.test(a)) { errore = 'Scrivi un’email valida, per esempio nome@esempio.it.'; return; }
    mando = true;
    try { await collega(sala.conf, (che, s) => sala.cambiaAccesso(che, s)); await mandaLink(a); inviata = true; conta(60); }
    catch (x) {
      if (x.codice === 'over_email_send_rate_limit' || x.stato === 429) { errore = inviata ? 'Per quest’ora le email sono finite: Supabase gratis ne manda poche. Intanto vale ancora l’ultima che ti è arrivata.' : 'Supabase ne ha appena mandata una. Aspetta un minuto e riprova.'; }
      else errore = ERRORI[x.codice] || (x.stato ? 'Supabase ha risposto: ' + x.message : 'Supabase non risponde. Riprova tra poco.');
    }
    mando = false;
  }
</script>
{#if inviata}
  {#if aggiunte.accesso}<div {@attach pezzo(aggiunte.accesso)}></div>{:else}
  <h1>Apri il link nell’email</h1>
  <p>L’ho mandata a <strong>{sala.email.trim()}</strong>. Aprila su questo computer, con questo browser: il link ti riporta qui, già dentro.</p>
  <div class="riquadro"><strong>Non arriva?</strong><div>Guarda nello spam e controlla che sia l’email del tuo account Supabase. Se il link apre un’altra pagina, rivedi il Site URL in Supabase (Authentication, URL Configuration).</div></div>{/if}
  <div class="fila">{#if tra > 0}<span class="nota">Puoi chiederne un’altra tra {tra} s</span>{:else}<button class="link" disabled={mando} onclick={manda}>Manda un’altra email</button>{/if}<button class="link" onclick={() => { inviata = false; errore = ''; }}>Cambia email</button></div>
  {#if errore}<div class="errore" role="alert">{errore}</div>{/if}
{:else}
  <form novalidate onsubmit={manda}>
    <label class="etichetta" for="email">La tua email</label>
    <input id="email" class="campo" type="email" autocomplete="email" autocapitalize="off" spellcheck="false" bind:value={sala.email} placeholder="nome@esempio.it">
    <div class="nota">Usa quella del tuo account Supabase: alle altre l’email non arriva.</div>
    {#if errore}<div class="errore" role="alert">{errore}</div>{/if}
    <button class="tasto forte largo" disabled={mando}>{mando ? 'Un momento…' : 'Mandami il link'}</button>
  </form>
{/if}
<style>
  h1 { font-size: 30px; line-height: 1.1; }
  p { margin: 8px 0 24px; color: var(--tenue); }
  p strong { color: var(--testo); overflow-wrap: anywhere; }
  .fila { gap: 0 24px; padding-top: 10px; }
  .nota { padding-top: 4px; }
  .errore { margin-top: 14px; }
  .tasto { margin-top: 24px; }
</style>
