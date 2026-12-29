<script>
  import Copertina from './Copertina.svelte';
  import Stato from './Stato.svelte';
  import { quando } from '../lib/testi.js';
  let { v, subito = false, conCanale = true, lungo = false } = $props();
</script>
<article class={{ spenta: v.stato === 'visto' && !lungo }}>
  <a class="tutta" href="#/video/{v.id}"><Copertina {v} {subito} /><span class="righe3 titolo">{v.titolo}</span></a>
  <div class="sotto">{#if conCanale}<a class="canale" href="#/canale/{v.canale}">{v.nome}</a>{', '}{/if}{quando(v.pubblicato)}</div>
  <div class="fila">{#if v.tema}<span class="tema" title="{v.tema} {v.quota}%, secondo la Sala">{v.tema}</span>{/if}<Stato {v} {lungo} /></div>
</article>
<style>
  article { min-width: 0; content-visibility: auto; contain-intrinsic-size: auto 290px; }
  .tutta { display: block; color: inherit; text-decoration: none; }
  .titolo { margin-top: 10px; font-weight: 600; line-height: 1.32; }
  .tutta:hover .titolo { color: var(--prugna3); }
  .sotto { padding-top: 4px; font-size: 14px; color: var(--tenue); }
  .canale { color: var(--testo); text-decoration: none; }
  .canale:hover { text-decoration: underline; text-underline-offset: 3px; }
  .fila { padding-top: 7px; gap: 4px 12px; }
  .tema { border-radius: 6px; background: var(--soffice); padding: 2px 8px; font-size: 14px; font-weight: 600; }
  .spenta :global(img) { opacity: .55; }
</style>
