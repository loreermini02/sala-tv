<script>
  // I temi di una regola: prima quelli che ti interessano, il resto nella lista completa.
  import { sala } from '../lib/sala.svelte.js';
  import { SICURO, temaDi } from '../lib/orari.js';
  import { conta } from '../lib/testi.js';
  import SceltaTemi from './SceltaTemi.svelte';
  let { scelti, cambia } = $props();
  // L'ordine si decide aprendo la regola: premendo un tema le pillole restano ferme.
  // svelte-ignore state_referenced_locally
  const inizio = scelti;
  let accesi = $derived(new Set(sala.interessi.filter((i) => i.stato === 'acceso').map((i) => i.tema))), pillole = $derived(sala.temi.filter((t) => inizio.includes(t.id) || accesi.has(t.id) || scelti.includes(t.id)));
  let miei = $derived(sala.video.filter((v) => !v.tolto && scelti.includes(temaDi(v)))), canali = $derived(new Set(miei.map((v) => v.canale)).size);
</script>
<div class="capo"><strong>Temi</strong><span class="nota">{!scelti.length ? 'Premi i temi per cui vale la regola' : scelti.length === 1 ? '1 scelto' : scelti.length + ' scelti'}</span></div>
<div class="fila">{#each pillole as t (t.id)}{const si = $derived(scelti.includes(t.id))}<button class="scegli" aria-pressed={si} onclick={() => cambia(si ? scelti.filter((x) => x !== t.id) : [...scelti, t.id])}>{t.nome}</button>{/each}<SceltaTemi {scelti} {cambia} vuoto="Altri temi" fisso /></div>
{#if scelti.length}<div class="conta">{miei.length ? 'Adesso riguarda ' + conta(miei.length) + ' della Sala, di ' + (canali === 1 ? '1 canale' : canali + ' canali') + '.' : 'Adesso nella Sala non c’è nessun video di questo tema.'}</div>{/if}
<div class="riquadro"><strong>Si aggiunge alle altre regole</strong><div>Un video parte solo se lo permettono tutte le sue regole, e i suoi minuti contano in ognuna.</div>
  <div class="poi">Conta il tema che leggi sulla scheda del video. Se la Sala non ne è sicura (sotto il {SICURO}%) non lo scrive, e vale solo la regola del canale.</div></div>
<style>
  .capo { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding-bottom: 8px; }
  .conta { padding-top: 10px; font-weight: 600; }
  .riquadro { margin-top: 12px; }
  .poi { padding-top: 6px; font-size: 15px; color: var(--tenue); }
</style>
