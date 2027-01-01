<script>
  import Copertina from './Copertina.svelte';
  import Segnalibro from './Segnalibro.svelte';
  import Stato from './Stato.svelte';
  import { quando } from '../lib/testi.js';
  let { v, subito = false, conCanale = true, lungo = false } = $props();
</script>
<article class={{ spenta: v.stato === 'visto' && !lungo }}><div class="viva">
  <a class="tutta" href="#/video/{v.id}" tabindex="-1" aria-hidden="true"><Copertina {v} {subito} /></a>
  <div class="riga"><div class="testo"><a class="righe3 titolo" href="#/video/{v.id}">{v.titolo}</a>
  <div class="sotto">{#if conCanale}<a class="canale" href="#/canale/{v.canale}">{v.nome}</a>{', '}{/if}{quando(v.pubblicato)}</div>
  <div class="fila">{#if v.tema}<span class="tema" title="{v.tema}: {v.quota}% del video, secondo la Sala">{v.tema}</span>{/if}<Stato {v} {lungo} /></div></div><Segnalibro {v} /></div>
</div></article>
<style>
  /* Il margine in più lascia posto all'ombra: content-visibility taglia ciò che esce dalla scheda. */
  article { min-width: 0; margin: -16px; padding: 16px; content-visibility: auto; contain-intrinsic-size: auto 290px; }
  .tutta { display: block; }
  .riga { display: flex; align-items: flex-start; gap: 6px; padding-top: 10px; }
  .riga > :global(span) { margin: -9px -10px 0 0; }
  .testo { flex: 1; min-width: 0; }
  .titolo { margin-top: -10px; padding-top: 10px; color: inherit; font-weight: 600; line-height: 1.32; text-decoration: none; }
  .sotto { padding-top: 4px; font-size: 14px; color: var(--tenue); }
  .canale { color: var(--testo); text-decoration: none; }
  .canale:hover { text-decoration: underline; text-underline-offset: 3px; }
  .fila { padding-top: 7px; gap: 4px 12px; }
  .tema { border-radius: 6px; background: var(--soffice); padding: 2px 8px; font-size: 14px; font-weight: 600; }
  .spenta :global(img) { opacity: .55; }
</style>
