<script>
  // Un canale trovato su YouTube, con "Segui".
  import Logo from './Logo.svelte';
  import { sala } from '../lib/sala.svelte.js';
  import { tipoDi, DETTI } from '../lib/rete.js';
  import { iscritti } from '../lib/testi.js';
  let { c } = $props();
  let mio = $derived(sala.canaleDi.get(c.id)), errore = $state('');
  async function segui() { errore = ''; try { await sala.segui(c); } catch (x) { errore = DETTI[tipoDi(x)] || 'Non sono riuscita ad aggiungere ' + c.nome + '. Riprova.'; } }
</script>
<div class="voce"><Logo {c} lato={48} /><div class="chi">{#if mio?.seguito}<a href="#/canale/{c.id}">{c.nome}</a>{:else}<strong>{c.nome}</strong>{/if}<span class="nota">{c.indirizzo || ''}{c.indirizzo ? ', ' : ''}{iscritti(c.iscritti)}</span></div>
  {#if mio?.seguito}<span class="nota" role="status">{mio.arriva ? 'Arrivano gli ultimi 5 video…' : 'Lo segui'}</span>{:else}<button class="tasto vuoto" aria-label="Segui {c.nome}" onclick={segui}>Segui</button>{/if}
  {#if errore}<div class="errore" role="alert">{errore}</div>{/if}</div>
<style>
  .voce { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; border-top: 1px solid var(--riga); padding: 10px 0; }
  .chi { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .chi a, .chi strong { display: block; font: 700 18px/1.25 var(--titoli); color: inherit; text-decoration: none; }
  .chi a:hover { text-decoration: underline; text-underline-offset: 3px; }
  .errore { flex-basis: 100%; }
</style>
