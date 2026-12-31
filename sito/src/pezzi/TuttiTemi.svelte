<script>
  // La lista fissa di tutti i temi, per aggiungere quelli che non stanno ancora sui ripiani.
  import { analisi } from '../lib/analisi.svelte.js';
  import { dentro } from '../lib/abitudini.js';
  import ListaTemi from './ListaTemi.svelte';
  import PesoGruppo from './PesoGruppo.svelte';
  let { chiudi } = $props();
  let el = $state();
  $effect(() => { el?.showModal(); });
</script>
<dialog bind:this={el} aria-labelledby="titolo-temi" onclose={chiudi} onclick={(e) => { if (e.target === el) el.close(); }}>
  <div class="dentro">
    <h2 id="titolo-temi">Tutti i temi</h2><p class="nota">Tocca un tema per aggiungerlo o toglierlo. I nuovi partono da Auto, poi li sposti dove vuoi.</p>
    <ListaTemi ha={(t) => dentro(analisi.ripiani[t])} premi={(t) => analisi.scegli(t)}>{#snippet accanto(nome, temi)}<PesoGruppo {nome} {temi} />{/snippet}</ListaTemi>
    <div class="fila"><button class="tasto forte" onclick={() => el.close()}>Fatto</button></div>
  </div>
</dialog>
<style>
  dialog { width: min(780px, calc(100vw - 32px)); }
  .dentro { padding: 24px; }
  h2 { font-size: 24px; }
  .nota { margin-top: 4px; }
  .fila { position: sticky; bottom: 0; margin: 22px -24px -24px; background: var(--fondo); box-shadow: 0 -1px var(--riga); padding: 14px 24px; }
</style>
