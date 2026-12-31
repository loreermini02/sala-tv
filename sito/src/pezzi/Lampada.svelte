<script>
  // I Suggeriti di un tema: lampadina accesa, arrivano; spenta e barrata, no.
  import { chiara } from '../lib/colori.js';
  let { spenta = false, tinta = '#7E2C66' } = $props();
</script>
<span class={['lampada', { spenta, scura: !spenta && chiara(tinta) }]} style:--tinta={tinta} aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path class="vetro" d="M9 17.5V16.2C7.2 15.1 6 13.1 6 10.8A6 6 0 0 1 18 10.8C18 13.1 16.8 15.1 15 16.2V17.5Z" /><path d="M10 21H14" />{#if spenta}<path d="M4 3.5L20 20.5" />{/if}</svg></span>
<style>
  .lampada { flex: none; display: inline-grid !important; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: var(--tinta); color: #fff; }
  .vetro { fill: currentColor; }
  .scura { color: #2A0A21; }
  .spenta { background: #fff; box-shadow: inset 0 0 0 1.5px #8A6F82; color: var(--tenue2); }
  .spenta .vetro { fill: none; }
</style>
