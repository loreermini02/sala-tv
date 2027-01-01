<script>
  // I giorni di una regola, uno per riga: si tocca un giorno per cambiarlo.
  // subito: senza "Salva" (primo avvio). Un giorno con le fasce sovrapposte resta da correggere, e intanto vale quello di prima.
  import { GIORNI, aperte, corto, fasceTxt, limiteTxt, oltre, ore, settimana, taglia, unisci } from '../lib/orari.js';
  import { doppie } from '../lib/compatibili.js';
  import { maiuscola } from '../lib/testi.js';
  import { apre } from '../lib/moto.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import EditorGiorno from './EditorGiorno.svelte';
  import Interruttore from './Interruttore.svelte';
  let { giorni, cambia, colore = '#7E2C66', subito = false, storto = $bindable(-1) } = $props();   // storto: il giorno da correggere
  let aperto = $state(-1), bozze = $state.raw({});
  const pezzi = (i) => unisci([...taglia(aperte(giorni[i])), ...(giorni[(i + 6) % 7].attivo ? oltre(aperte(giorni[(i + 6) % 7])) : [])]);
  function metti(i, d) {
    if (!subito) return cambia([i], d);
    const n = { ...giorni[i], ...bozze[i], ...d }, { [i]: _, ...resto } = bozze;
    if (doppie(n)) bozze = { ...resto, [i]: n }; else { bozze = resto; cambia([i], n); }
    storto = Number(Object.keys(bozze)[0] ?? -1);
  }
  const COPIE = [['Lun-Ven', [0, 1, 2, 3, 4]], ['Sab e Dom', [5, 6]], ['Tutti', [0, 1, 2, 3, 4, 5, 6]]];
  const copie = (i) => COPIE.map(([n, ii]) => [n, ii.filter((k) => giorni[k].attivo)]).filter(([, ii]) => ii.some((k) => k !== i));
  const copia = (i, ii) => { const { attivo, ...solo } = giorni[i]; cambia(ii, { ...solo, fasce: solo.fasce.map((f) => [...f]) }); };
</script>
<div class="ore" aria-hidden="true"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
{#each giorni as salvato, i (i)}{#if salvato.attivo}
  {@render giorno(bozze[i] || salvato, salvato, i)}
{/if}{/each}
{#snippet giorno(g, salvato, i)}
  <button class="riga" aria-expanded={aperto === i} aria-label="{maiuscola(GIORNI[i])}: {fasceTxt(unisci(aperte(salvato)))}{limiteTxt(salvato)}" onclick={() => { aperto = aperto === i ? -1 : i; }}>
    <span class={['nome', { oggi: settimana(tempo.giorno || '2026-01-01') === i }]}>{corto(i)}</span>
    <span class="barra">{#each pezzi(i) as f (f[0])}<span style:left="{f[0] / 14.4}%" style:width="{(f[1] - f[0]) / 14.4}%" style:background={colore}></span>{/each}</span>
    <span class="lim">{salvato.pausa ? 'pausa' : salvato.conLimite ? ore(salvato.limite) : 'senza limite'}</span>
  </button>
  {#if aperto === i}<div class="dentro" transition:apre>
    <Interruttore riga forte si={g.pausa} cambia={(pausa) => metti(i, { pausa })} testo="Giorno di pausa" nota="Niente video per tutto il giorno" />
    {#if !g.pausa}<EditorGiorno {g} metti={(d) => metti(i, d)} />{/if}
    {#if doppie(g)}<div class="errore" role="alert">{doppie(g)}.{subito ? ' Finché non le correggi vale l’orario di prima.' : ''}</div>
    {:else if copie(i).length}<div class="fila"><span class="nota">Copia questo giorno su</span>{#each copie(i) as [n, ii] (n)}<button class="tasto bianco" onclick={() => copia(i, ii)}>{n}</button>{/each}</div>{/if}
  </div>{/if}
{/snippet}
<style>
  .ore { display: flex; justify-content: space-between; padding: 0 104px 0 48px; font-size: 13px; color: var(--tenue2); }
  .riga { display: flex; align-items: center; gap: 12px; width: 100%; height: 44px; }
  .riga:hover .barra { box-shadow: 0 0 0 1px var(--bordo); }
  .nome { flex: none; width: 36px; font-weight: 500; }
  .oggi { font-weight: 700; }
  .barra { position: relative; flex: 1; height: 26px; border-radius: 6px; background: var(--soffice); overflow: hidden; }
  .barra span { position: absolute; top: 0; bottom: 0; border-radius: 4px; transition: left .18s, width .18s; }
  .lim { flex: none; width: 92px; text-align: right; font-size: 15px; font-weight: 600; white-space: nowrap; }
  .dentro { display: flex; flex-direction: column; gap: 16px; border-radius: 12px; background: var(--riquadro); padding: 14px; margin: 4px 0 14px; }
  .bianco { background: #fff; }
  .errore { font-size: 14px; }
</style>
