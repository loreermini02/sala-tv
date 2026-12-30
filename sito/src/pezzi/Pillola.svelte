<script>
  // Un interesse: la pillola dice quanto pesa adesso, toccandola si cambia.
  import { sala } from '../lib/sala.svelte.js';
  import { aSettimana, posti } from '../lib/abitudini.js';
  import Icona from './Icona.svelte';
  import Interruttore from './Interruttore.svelte';
  import Tendina from './Tendina.svelte';
  // Il peso vale anche coi Suggeriti spenti: dice dove stanno in Home i video dei canali che si seguono.
  // ora: quanto pesa in questo momento, se decide la Sala. quanti: quanti video suggeriti gli toccano.
  let { i, ora, quanti } = $props();
  let acceso = $derived(i.stato === 'acceso');
  // Quanti a settimana con ogni peso, lasciando gli altri interessi come sono.
  let altri = $derived(sala.accesi.filter((x) => x.tema !== i.tema).map((x) => x.peso));
  const aTema = (k) => acceso ? '. ' + aSettimana(k, posti(sala.imp.consigli_al_giorno, [...altri, k])).replace(' per tema', '') : '';
  let pesi = $derived([['automatico', 'Auto', 'Decide la Sala da quello che finisci' + (i.peso === 'automatico' ? '. Ora ' + ora : '')], ['molto', 'Molto', 'In alto nella Home' + aTema('molto')], ['normale', 'Normale', 'A metà della Home' + aTema('normale')], ['poco', 'Poco', 'In basso nella Home' + aTema('poco')]]);
  let modo = $derived((pesi.find((x) => x[0] === i.peso)?.[1] || 'Auto') + (acceso ? '' : ', Suggeriti spenti'));
  function togli() {
    const { tema, stato } = i;
    sala.interesse(tema, 'rimosso');
    sala.avverti('«' + i.nome + '» non è più tra i tuoi interessi.', () => sala.interesse(tema, stato));
  }
</script>
<Tendina voce="{i.nome}: {modo}" nome="Quanto pesa {i.nome}" classe={acceso ? 'scura' : 'chiara'} largo={290} alto={380}>{#snippet testo()}<strong>{i.nome}</strong><span class="modo">{modo}</span>{/snippet}
  {#snippet children(chiudi)}
    <div class="su"><Interruttore riga si={acceso} cambia={(si) => sala.interesse(i.tema, si ? 'acceso' : 'spento')} testo="Suggeriti" nota={acceso ? 'Ne vedi ' + quanti : 'Nessun video di canali che non segui'} /></div>
    <div class="pesi" role="radiogroup" aria-label="Quanto pesa">{#each pesi as [k, nome, nota] (k)}<button role="radio" aria-checked={i.peso === k} onclick={() => { sala.pesa(i.tema, k); chiudi(); }}><span><strong>{nome}</strong>{#if nota}<span class="nota">{nota}</span>{/if}</span><span class="segno"><Icona nome="fatto" lato={18} spesso={2.6} /></span></button>{/each}</div>
    <button class="togli" onclick={togli}>Togli dagli interessi</button>
  {/snippet}
</Tendina>
<style>
  strong { font-weight: 600; }
  .modo { border-radius: 6px; background: rgb(255 255 255 / .16); padding: 1px 8px; font-size: 14px; font-weight: 600; white-space: nowrap; }
  :global(.chiara) .modo { background: var(--soffice); }
  .su { padding: 4px 10px 8px; }
  .pesi { border-top: 1px solid var(--riga); padding: 6px 0; }
  .pesi button, .togli { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 44px; border-radius: 8px; padding: 5px 10px; line-height: 1.3; }
  .pesi button:hover, .togli:hover { background: var(--riquadro); }
  .pesi strong, .pesi .nota { display: block; }
  .segno { display: flex; color: var(--prugna3); opacity: 0; }
  [aria-checked=true] .segno { opacity: 1; }
  .togli { border-top: 1px solid var(--riga); border-radius: 0 0 8px 8px; color: var(--prugna3); font-weight: 600; }
</style>
