<script>
  // Gli orari proposti dalla routine. Di partenza è scelto "com'è adesso": non cambia niente finché non lo si dice.
  // giorni: i sette giorni scelti, per chi salva; vuoto se restano quelli di adesso. nome: come si chiama la scelta.
  import { analisi } from '../lib/analisi.svelte.js';
  import { MESI3 } from '../lib/abitudini.js';
  import { apre } from '../lib/moto.js';
  import { extraDi } from '../lib/orari.js';
  import { aSettimana, detto, lasciati, orari } from '../lib/proposte.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import Effetto from './Effetto.svelte';
  import Settimana from './Settimana.svelte';
  let { giorni = $bindable(null), nome = $bindable(''), storto = $bindable(-1), carica } = $props();
  let scelta = $state('adesso'), mie = $state.raw(null), ritocco = $state(false);
  let regole = $derived(tempo.scelte.ora), generale = $derived(regole.find((r) => r.generale)), limitata = $derived(generale.giorni.some((g) => g.pausa || !g.tutto || g.conLimite)), durata = $derived(Math.min(MESI3, analisi.giorni));
  let idee = $derived(orari(analisi.recenti, durata, generale, regole)), ora = $derived(aSettimana(lasciati(analisi.recenti, generale, regole).filter((v) => v.resta), durata));
  let voci = $derived([{ id: 'adesso', titolo: limitata ? 'Lascia gli orari di adesso' : 'Per ora nessun limite', perche: limitata ? 'Restano quelli che hai già in Regole.' : 'Puoi sempre guardare. Le regole le aggiungi quando vuoi.', giorni: generale.giorni, dopo: ora },
    ...idee, ...(mie ? [{ id: 'mie', titolo: 'I tuoi orari', perche: 'Quelli che hai ritoccato qui sotto.', giorni: mie, dopo: aSettimana(lasciati(analisi.recenti, { ...generale, giorni: mie }, regole).filter((v) => v.resta), durata) }] : [])]);
  let v = $derived(voci.find((x) => x.id === scelta) || voci[0]);
  $effect(() => { giorni = v.id === 'adesso' ? null : v.giorni; nome = v.titolo; });
  function cambia(ii, d) { mie = v.giorni.map((g, i) => ii.includes(i) ? { ...g, ...d } : g); scelta = 'mie'; }
</script>
<div class="due">
  <div>
    <div role="radiogroup" aria-label="Quali orari">{#each voci as x (x.id)}<button role="radio" aria-checked={x.id === v.id} onclick={() => { scelta = x.id; }}><span class="punto"></span><span class="testo"><strong>{x.titolo}</strong><span class="nota">{x.perche}</span></span>
      <span class="n"><strong>{detto(x.dopo)}</strong><span class="nota">video a settimana</span></span></button>{/each}</div>
    {#if idee.length && v.giorni.some((g) => g.attivo && !g.pausa && extraDi(g))}<p class="nota conto">Il conto comprende i Time Extra delle tue regole: con quelli guardi anche fuori orario.</p>{/if}
    {#if !idee.length}<p class="nota">Nel file ci sono troppo pochi video per proporti degli orari: sceglili tu qui sotto.</p>{/if}
    <button class="link" aria-expanded={ritocco} onclick={() => { ritocco = !ritocco; }}>{ritocco ? 'Chiudi i giorni' : 'Ritocca giorno per giorno'}</button>
    {#if ritocco}<div class="giorni" transition:apre><Settimana subito bind:storto giorni={v.giorni} {cambia} /></div>{/if}
  </div>
  <div class="carta"><Effetto r={{ ...generale, giorni: v.giorni }} {regole} {carica} /></div>
</div>
<style>
  .due { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 28px; align-items: start; }
  [role=radiogroup] { display: flex; flex-direction: column; gap: 10px; }
  [role=radio] { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 78px; border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1px #DCC9D6; padding: 12px 18px; transition: box-shadow .15s; }
  [role=radio]:hover { background: var(--riquadro); }
  [aria-checked=true] { box-shadow: inset 0 0 0 2.5px var(--prugna3); }
  .punto { flex: none; width: 22px; height: 22px; border-radius: 50%; box-shadow: inset 0 0 0 2px #8A6F82; }
  [aria-checked=true] .punto { box-shadow: inset 0 0 0 7px var(--prugna3); }
  .testo { flex: 1; min-width: 0; }
  .testo strong, .testo .nota, .n strong, .n .nota { display: block; }
  .testo strong { font: 700 18px/1.25 var(--titoli); }
  .testo .nota { margin-top: 2px; }
  .n { flex: none; width: 82px; text-align: right; }
  .n strong { font: 700 24px/1.1 var(--titoli); }
  .n .nota { font-size: 13px; line-height: 1.2; }
  .conto { margin-top: 12px; }
  .link { margin-top: 10px; }
  .giorni { margin-top: 6px; }
  .carta { border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1px #DCC9D6; padding: 12px 20px 20px; }
  @media (max-width: 1000px) { .due { grid-template-columns: minmax(0, 1fr); } }
</style>
