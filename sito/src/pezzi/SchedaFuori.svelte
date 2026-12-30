<script>
  // Un video che è su YouTube e non nella Sala: prima si aggiunge, poi si guarda.
  import Copertina from './Copertina.svelte';
  import { sala } from '../lib/sala.svelte.js';
  import { aggiungi } from '../lib/fuori.svelte.js';
  import { quando } from '../lib/testi.js';
  let { x } = $props();
  let dentro = $derived(sala.schede.some((v) => v.id === x.id)), v = $derived({ ...x, stato: 'fuori', tinta: '#6B5264' }), aspetto = $state(false), errore = $state('');
  async function metti() { aspetto = true; errore = await aggiungi(x.id); aspetto = false; }
</script>
<article class={{ viva: dentro }}>
  {#if dentro}<a class="tutta" href="#/video/{x.id}" tabindex="-1" aria-hidden="true"><Copertina {v} /></a>{:else}<Copertina {v} />{/if}
  <svelte:element this={dentro ? 'a' : 'div'} class="righe3 titolo" href={dentro ? '#/video/' + x.id : undefined} tabindex={dentro ? -1 : undefined}>{x.titolo}</svelte:element>
  <div class="sotto">{x.nome}, {quando(x.pubblicato)}</div>
  {#if dentro}<a class="tasto forte" href="#/video/{x.id}" aria-label="Guarda {x.titolo}">Guarda</a>
  {:else}<button class="tasto vuoto" disabled={aspetto} aria-label="Aggiungi {x.titolo}" onclick={metti}>{aspetto ? 'Un momento…' : 'Aggiungi'}</button>{/if}
  {#if errore}<div class="errore" role="alert">{errore}</div>{/if}
</article>
<style>
  article { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; }
  article > :global(.cop), .tutta { width: 100%; }
  .titolo { padding-top: 10px; color: inherit; text-decoration: none; font-weight: 600; line-height: 1.32; }
  .sotto { padding: 4px 0 10px; font-size: 14px; color: var(--tenue); }
  .tasto { color: inherit; text-decoration: none; margin-top: auto; }
  .errore { margin-top: 8px; font-size: 15px; }
</style>
