<script>
  // In Canali: quelli che si guardano su YouTube o a cui si è iscritti, da portare nella Sala. Il file è lo stesso di Interessi: si carica, si cambia e si cancella da tutte e due le pagine.
  import { analisi } from '../lib/analisi.svelte.js';
  import { sala } from '../lib/sala.svelte.js';
  import { vai } from '../lib/rotta.svelte.js';
  import { conta } from '../lib/testi.js';
  import Caricata from './Caricata.svelte';
  import Importa from './Importa.svelte';
  import Periodo from './Periodo.svelte';
  import Temi from './Temi.svelte';
  let { fatto } = $props();
  analisi.apri();
  let nuovi = $derived(analisi.aggiunti.length), via = $derived(analisi.tolti.length);
  let cima = $state();
  // Dei canali nuovi si vede in cima alla pagina a che punto è.
  function salva() { const n = nuovi; analisi.salva({ temi: false }); if (n) cima.closest('.pagina').scrollIntoView({ behavior: 'smooth' }); else sala.avverti('Salvato nella Sala.'); }
</script>
{#if analisi.letta}
  {#if analisi.c}
    <div class="file" bind:this={cima}><Caricata breve detto="Dal file di Google del" nuova={() => vai('analisi/nuova/canali')} /><Periodo /></div>
    <Temi solo="canali" nuovi />
    {#if nuovi || via}<div class="salva"><button class="tasto forte" onclick={salva}>{nuovi && !via ? 'Segui ' + conta(nuovi, 'canale', 'canali') : 'Salva i canali'}</button><span class="nota">{nuovi && via ? conta(nuovi, 'da seguire', 'da seguire') + ', ' + conta(via, 'da togliere', 'da togliere') : via ? conta(via, 'canale', 'canali') + ' da togliere' : 'Di ognuno entrano gli ultimi 5 video, poi i prossimi.'}</span><button class="link" onclick={() => { analisi.spunte = {}; }}>Annulla</button></div>{/if}
  {:else}<div class="stretta"><Importa titolo="h2" {fatto} /></div>{/if}
{/if}
<style>
  .file { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 18px; margin-bottom: 26px; border-top: 1px solid var(--riga); border-bottom: 1px solid var(--riga); padding: 6px 0; }
  .stretta { max-width: 760px; }
  .file :global(.fila) { margin: 0; }
  .salva { position: sticky; bottom: 0; z-index: 4; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; margin: 28px calc(-1 * var(--lato)) -48px; border-image: linear-gradient(#DCC9D6 1px, #fff 1px) fill 0 / 0 / 0 100vw; padding: 12px var(--lato); }
</style>
