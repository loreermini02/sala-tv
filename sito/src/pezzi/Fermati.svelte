<script>
  // I video di un canale che non sono entrati, col perché. Si possono far entrare a mano.
  import { sala } from '../lib/sala.svelte.js';
  import { conta, minuscola, quando } from '../lib/testi.js';
  import Copertina from './Copertina.svelte';
  let { canale } = $props();
  let video = $state.raw([]), errore = $state(false);
  const PERCHE = { titolo: () => 'Escluso dalla regola sul titolo', durata: () => 'Escluso dalla regola sulla durata', lingua: () => 'Escluso dalla regola sulla lingua', formato: (v) => v.formato === 'short' ? 'Escluso perché è uno Short' : 'Escluso dalla regola sul formato',
    interesse: (v) => { const [t, q] = Object.entries(v.temi || {}).sort((a, b) => b[1] - a[1])[0] || []; return 'Escluso dalla regola sul tema' + (t ? ': parla di ' + minuscola(sala.temaDi.get(t)?.nome || '') + ' al ' + q + '%' : ''); },
    regole: () => 'Non rispetta le tue regole di ingresso', limite: () => 'Oltre il massimo di video: sono entrati quelli più vicini ai tuoi interessi', superato: () => 'Sostituito da un video più vicino ai tuoi interessi' };
  const attesa = (v) => v.fuori === 'attesa' || v.fuori === 'primi';
  // Si rilegge quando i dati della Sala cambiano: un video può essere entrato, o rimasto fuori.
  $effect(() => { sala.canali; sala.fermati(canale).then((l) => { video = l; errore = false; }, () => { errore = true; }); });
  let fermi = $derived(video.filter((v) => !attesa(v))), aspettano = $derived(video.length - fermi.length);
  function entra(v) { video = video.filter((x) => x !== v); sala.faiEntrare(v); }
</script>
{#if aspettano}<p class="nota" role="status">{aspettano === 1 ? 'Un video è' : aspettano + ' video sono'} in attesa: sto riconoscendo il tema per decidere se {aspettano === 1 ? 'entra' : 'entrano'}.</p>{/if}
{#if errore && !video.length}<p class="nota">Non riesco a caricare i video rimasti fuori. Riprova tra poco.</p>{/if}
{#if fermi.length}
  <details><summary>Rimasti fuori: {conta(fermi.length)}</summary>
    {#each fermi as v (v.id)}<div class="uno"><span class="mini"><Copertina v={{ ...v, tinta: '#6B5264' }} /></span>
      <div class="testo"><strong class="righe2">{v.titolo}</strong><span class="nota">{PERCHE[v.fuori]?.(v)}, {quando(v.pubblicato)}</span></div>
      <button class="tasto vuoto" aria-label="Fai entrare {v.titolo}" onclick={() => entra(v)}>Fai entrare</button></div>{/each}
  </details>
{/if}
<style>
  p { padding: 12px 0 0; }
  details { margin-top: 28px; border-top: 1px solid var(--riga); padding-top: 6px; max-width: 824px; }
  summary { display: flex; align-items: center; min-height: 44px; cursor: pointer; font-weight: 600; color: var(--prugna3); }
  .uno { display: flex; align-items: center; gap: 14px; border-top: 1px solid var(--riga); padding: 10px 0; }
  .mini { flex: none; width: 128px; }
  .testo { flex: 1; min-width: 0; }
  .testo .nota { display: block; padding-top: 3px; }
  strong { font-weight: 600; line-height: 1.32; }
  .tasto { flex: none; }
</style>
