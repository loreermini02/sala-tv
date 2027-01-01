<script>
  // Cosa succede quando il tempo sta per finire e quando finisce.
  import { sala } from '../lib/sala.svelte.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { OGNI, PRIMA, avvisiDi, perCosa, suona } from '../lib/avvisi.js';
  import { momenti } from '../lib/conti.js';
  import { tanti } from '../lib/orari.js';
  import { elenco } from '../lib/testi.js';
  import { apre } from '../lib/moto.js';
  import Interruttore from './Interruttore.svelte';
  import Passi from './Passi.svelte';
  let a = $derived(avvisiDi(sala.imp)), m = $derived(momenti(a)), quali = $derived(OGNI.filter((x) => x < a.prima)), finisci = $derived(sala.imp.finisci_video !== false);
  let nota = $derived(!a.attivi ? 'Nessun avviso' : !a.fascia && !a.limite ? 'Scegli qui sotto per cosa avvisarti' : m.length === 1 ? 'A ' + tanti(m[0]) + ' dalla fine' : m.length <= 4 ? 'A ' + elenco([...m.slice(0, -1), tanti(m.at(-1))]) + ' dalla fine' : 'A ' + tanti(a.prima) + ' dalla fine, poi ogni ' + (a.ogni === 1 ? 'minuto' : tanti(a.ogni)));
  const metti = (d) => { tempo.chiusi = {}; sala.impostazione(d); }, passo = (l, x, d) => l[Math.max(0, Math.min(l.length - 1, l.indexOf(x) + d))];
  const primo = (d) => { const p = passo(PRIMA, a.prima, d); metti({ avviso_primo: p, avviso_ogni: a.ogni < p ? a.ogni : OGNI.filter((x) => x < p).at(-1) }); };
</script>
<h2>Quando il tempo finisce</h2>
<div class="riga"><Interruttore riga si={finisci} cambia={(si) => metti({ finisci_video: si })} testo="Lascia finire il video" nota={finisci ? 'A tempo scaduto finisci quello iniziato' : 'A tempo scaduto il video si ferma'} /></div>
<div class="riga"><Interruttore riga si={a.attivi} cambia={(si) => metti({ avvisi_accesi: si })} testo="Avvisami prima" {nota} /></div>
{#if a.attivi}<div class="dentro" transition:apre>
  <Passi nome="Primo avviso" nota="Prima della fine" val="{a.prima} min" noMeno={a.prima === PRIMA[0]} noPiu={a.prima === PRIMA.at(-1)} meno={() => primo(-1)} piu={() => primo(1)} />
  <Passi nome="Poi ripeti" nota={a.ogni ? 'Fino alla fine' : 'Un avviso solo'} val={a.ogni ? 'ogni ' + a.ogni + ' min' : 'mai'} noMeno={a.ogni === quali[0]} noPiu={a.ogni === quali.at(-1)} meno={() => metti({ avviso_ogni: passo(quali, a.ogni, -1) })} piu={() => metti({ avviso_ogni: passo(quali, a.ogni, 1) })} />
  <div class="scelte2">
    <Interruttore riga si={a.fascia} cambia={(si) => metti({ avviso_per: perCosa(si, a.limite) })} testo="Per la fine della fascia oraria" />
    <Interruttore riga si={a.limite} cambia={(si) => metti({ avviso_per: perCosa(a.fascia, si) })} testo="Per la fine del limite di tempo" />
    <Interruttore riga si={a.ferma} cambia={(si) => metti({ avviso_ferma: si })} testo="Ferma il video durante l’avviso" nota={a.ferma ? 'Riparte con Ok, o da solo dopo 5 secondi' : 'Il video continua sotto l’avviso'} />
    <Interruttore riga si={a.suono} cambia={(si) => metti({ avviso_suono: si })} testo="Suono dell’avviso" />
  </div>
  <button class="tasto bianco" onclick={() => { if (a.suono) suona(); tempo.prova = true; }}>Prova l’avviso</button>
</div>{/if}
<style>
  h2 { padding-bottom: 10px; }
  .riga { border-top: 1px solid var(--riga); padding: 10px 0; }
  .dentro { border-radius: 12px; background: var(--riquadro); padding: 6px 14px 14px; }
  .dentro :global(.voce) { border-color: #D9C6D3; }
  .dentro :global(.voce:first-child) { border: 0; }
  .dentro :global(.voce .tondo) { background: #fff; }
  .dentro :global(.voce .val) { width: 96px; }
  .scelte2 { border-top: 1px solid #D9C6D3; padding: 8px 0; }
  .scelte2 :global(button) { min-height: 48px; }
  .bianco { background: #fff; }
</style>
