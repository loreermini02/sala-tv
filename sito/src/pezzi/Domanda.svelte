<script>
  // Una cosa che la Sala propone: cambia solo con un sì.
  import { apre } from '../lib/moto.js';
  let { d } = $props();
</script>
<div class="domanda" role="status" transition:apre><strong>{d.txt}</strong><p>{d.nota}</p>
  <div class="fila"><button class="tasto forte" onclick={d.si}>{d.siTxt}</button><button class="tasto" onclick={d.no}>{d.noTxt}</button></div></div>
<style>
  .domanda { margin: 2px 0 12px; border-radius: 12px; background: var(--riquadro); padding: 14px 16px; }
  strong { display: block; font-weight: 600; }
  p { padding: 2px 0 12px; font-size: 15px; color: var(--tenue); }
</style>
