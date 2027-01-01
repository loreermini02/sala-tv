<script>
  // Il calendario su cui scrivere: quelli che chi usa la Sala ha creato in Google Calendar, più uno nuovo solo per la Sala.
  import { untrack } from 'svelte';
  import { cal } from '../lib/calendario.svelte.js';
  import Icona from './Icona.svelte';
  import Tendina from './Tendina.svelte';
  let { scelto, cambia, destra = false } = $props();   // scelto: { id, nome, tinta }, senza id quello nuovo
  const NUOVO = { id: null, nome: 'Sala', tinta: '#4A1439' };
  let voci = $derived(cal.elenco || []), gia = $derived(voci.some((x) => x.nome === 'Sala'));   // se «Sala» c'è già non se ne fa un'altra
</script>
{#snippet voce(x, chiudi, nota = '')}<button role="radio" aria-checked={x.id === scelto.id} onclick={() => { cambia(x); chiudi(); }}><i style:background={x.tinta}></i><span class="nome">{x.nome}{#if nota}<span class="nota">{nota}</span>{/if}</span><span class="segno"><Icona nome="fatto" lato={18} spesso={2.6} /></span></button>{/snippet}
<Tendina voce="Calendario: {scelto.nome}" nome="Calendari" largo={310} alto={400} {destra}>{#snippet testo()}<i style:background={scelto.tinta || NUOVO.tinta}></i><span class="detto">{scelto.id ? scelto.nome : 'Nuovo calendario «Sala»'}</span>{/snippet}
  {#snippet children(chiudi)}
    <div {@attach () => untrack(() => { if (!cal.elenco) cal.chiediElenco(); })}>
    {#if cal.elenco}<div role="radiogroup" aria-label="Calendari">
      {#if !gia}{@render voce(NUOVO, chiudi, 'Nuovo, lo creo io')}{/if}
      <div class="etichetta">I tuoi calendari</div>
      {#each voci as x (x.id)}{@render voce(x, chiudi, x.principale ? 'Principale' : '')}{/each}</div>
      <p class="nota piede">Vedi solo i calendari creati da te, non quelli condivisi da altri.</p>
    {:else if cal.errore}<p class="nota" role="alert">{cal.errore}</p><button onclick={() => cal.chiediElenco()}>Riprova</button>
    {:else}<p class="nota" role="status">Chiedo a Google i tuoi calendari…</p>{/if}</div>
  {/snippet}
</Tendina>
<style>
  i { flex: none; width: 12px; height: 12px; border-radius: 4px; }
  .detto { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 220px; }
  .etichetta { padding: 10px 12px 2px; }
  button { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 44px; border-radius: 8px; padding: 4px 12px; }
  button:hover { background: var(--riquadro); }
  button[aria-checked=true] { font-weight: 600; }
  .nome { flex: 1; min-width: 0; overflow-wrap: anywhere; } .nome .nota { display: block; font-weight: 400; }
  .segno { display: flex; color: var(--prugna3); opacity: 0; }
  [aria-checked=true] .segno { opacity: 1; }
  p { margin: 0; padding: 10px 12px; }
  .piede { margin-top: 6px; border-top: 1px solid var(--riga); }
</style>
