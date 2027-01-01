<script>
  // I temi che non sono ancora tra gli interessi. Un tocco e vanno in Auto. Restano in lista finché è aperta, così un altro tocco li toglie.
  import { analisi } from '../lib/analisi.svelte.js';
  import { dentro } from '../lib/abitudini.js';
  import ListaTemi from './ListaTemi.svelte';
  import { sala } from '../lib/sala.svelte.js';
  let { chiudi } = $props();
  let el = $state(), indietro = {};
  const ha = (t) => dentro(analisi.ripiani[t]), liberi = sala.temi.filter((t) => !ha(t.id));
  function premi(t) { if (ha(t)) indietro[t]?.(); else indietro[t] = analisi.aggiungi(t); }
  $effect(() => { el?.showModal(); });
</script>
<dialog bind:this={el} aria-labelledby="titolo-temi" onclose={chiudi} onclick={(e) => { if (e.target === el) el.close(); }}>
  <div class="dentro">
    <h2 id="titolo-temi">Aggiungi un tema</h2><p class="nota">{liberi.length ? 'Premi quelli che ti interessano: partono da Auto, poi li sposti dove vuoi.' : 'Hai già aggiunto tutti i temi.'}</p>
    <ListaTemi temi={liberi} {ha} {premi} />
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
