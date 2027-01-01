<script>
  // Quali video fanno entrare un canale, oppure tutti i canali quando "canale" è vuoto.
  import { sala } from '../lib/sala.svelte.js';
  import { aGruppi } from '../lib/gruppi.js';
  import { LINGUE } from '../lib/testi.js';
  import Icona from './Icona.svelte';
  import Parole from './Parole.svelte';
  import SceltaTemi from './SceltaTemi.svelte';
  // generali: le regole per tutti i canali, a parole; apriGenerali le mostra.
  let { canale = null, generali = '', apriGenerali } = $props();
  const CAMPI = { titolo: ['Titolo', [['si', 'contiene'], ['no', 'non contiene']], ''], durata: ['Durata', [['piu', 'più di'], ['meno', 'meno di']], '10'], lingua: ['Lingua', [['si', 'è'], ['no', 'non è']], 'it'], formato: ['Formato', [['no', 'non è'], ['si', 'è']], 'short'], interesse: ['Tema', [['si', 'include'], ['no', 'non include']], ''] };
  const FORMATI = [['short', 'Short'], ['diretta', 'diretta'], ['video', 'video normale']], PERIODI = [['giorno', 'al giorno'], ['settimana', 'a settimana'], ['mese', 'al mese']];
  let c = $derived(sala.canaleDi.get(canale)), regole = $derived(sala.filtri.filter((f) => (f.canale || null) === canale));
  let cursore = $derived(c?.quanti || 21);
  let insieme = $derived(aGruppi(regole)), tanti = $derived(insieme.gruppi.length > 1);
  const cambia = (r, d) => sala.filtro({ ...r, ...d });
</script>
<div class="riquadro">
  {#if c}
    <div class="quanti"><div class="fila tra"><strong>Quanti video al massimo</strong><span class="limite">{cursore > 20 ? 'Nessun limite' : cursore + ' ' + PERIODI.find((p) => p[0] === c.ogni)[1]}</span></div>
      <input type="range" min="1" max="21" step="1" value={cursore} aria-label="Quanti video, da 1 a nessun limite" aria-valuetext={cursore > 20 ? 'Nessun limite' : String(cursore)} oninput={(e) => { cursore = +e.currentTarget.value; }} onchange={() => sala.canale(c.id, { quanti: cursore > 20 ? 0 : cursore })}>
      {#if cursore <= 20}<div class="gruppo" role="group" aria-label="Ogni quanto">{#each PERIODI as [k, nome] (k)}<button aria-pressed={c.ogni === k} onclick={() => sala.canale(c.id, { ogni: k })}>{nome}</button>{/each}</div><p class="nota">Se ne escono di più, entrano i più vicini ai tuoi interessi. Un video più adatto può prendere il posto di uno già entrato, ma non di quelli che hai aperto o messo in una playlist.</p>{/if}
    </div>
  {/if}
  <strong>Quali video entrano</strong>
  {#each insieme.gruppi as g, i (g.n)}
    {#if i}{@render unione(insieme.tra, i === 1, (tra) => sala.unisci(canale, { tra }), 'i gruppi', insieme.gruppi.length)}{/if}
    <div class={['gruppone', { tanti }]} role="group" aria-label={tanti ? 'Gruppo ' + (i + 1) : 'Regole'}>
      {#each g.regole as r, k (r.id)}
        {#if k}{@render unione(g.lega, k === 1, (lega) => sala.unisci(canale, { lega }, g.n), 'le regole', g.regole.length)}{/if}
        {@render una(r)}
      {/each}
      <button class="tasto vuoto" onclick={() => sala.altraRegola(canale, g.n)}><Icona nome="piu" lato={16} spesso={2.6} />Aggiungi regola</button>
    </div>
  {:else}<p class="nota">{canale ? 'Nessuna regola solo per questo canale.' : 'Nessuna regola: entrano tutti i video.'}</p>{/each}
  <button class="tasto vuoto" onclick={() => sala.altraRegola(canale)}><Icona nome="piu" lato={16} spesso={2.6} />{regole.length ? 'Aggiungi gruppo di regole' : 'Aggiungi regola'}</button>
  {#if generali}<p class="nota">In più valgono le regole per tutti i canali: {generali}. <button class="link" onclick={apriGenerali}>Cambiale</button></p>{/if}
  {#if regole.some((r) => r.campo === 'interesse')}<p class="nota">La percentuale dice quanto il video parla di quei temi, sommati. Se la Sala non riconosce il tema, il video entra.</p>{/if}
  <p class="nota">Valgono per i video che arrivano da adesso. Quelli già nella Sala restano.</p>
</div>
{#snippet unione(ora, primo, scegli, cosa, quante)}
  <div class="unione">{#if primo}<div class="gruppo" role="group" aria-label="Come si uniscono {cosa}">{#each [['e', 'e'], ['o', 'oppure']] as [k, nome] (k)}<button aria-pressed={ora === k} onclick={() => { if (ora !== k) scegli(k); }}>{nome}</button>{/each}</div>
    <span class="nota">{cosa === 'i gruppi' ? ora === 'o' ? 'Basta che valga un gruppo' : quante === 2 ? 'Devono valere tutti e due i gruppi' : 'Devono valere tutti i gruppi' : ora === 'o' ? 'Basta che ne valga una' : quante === 2 ? 'Devono valere tutte e due' : 'Devono valere tutte'}</span>
  {:else}<span class="parola">{ora === 'e' ? 'e' : 'oppure'}</span>{/if}</div>
{/snippet}
{#snippet una(r)}
    <div class="regola">
      <div class="fila">
        <select aria-label="Che cosa guardare" value={r.campo} onchange={(e) => { const k = e.currentTarget.value; cambia(r, { campo: k, verso: CAMPI[k][1][0][0], valore: CAMPI[k][2] }); }}>{#each Object.entries(CAMPI) as [k, [nome]] (k)}<option value={k}>{nome}</option>{/each}</select>
        <div class="gruppo" role="group" aria-label="Condizione">{#each CAMPI[r.campo][1] as [k, nome] (k)}<button aria-pressed={r.verso === k} onclick={() => cambia(r, { verso: k })}>{nome}</button>{/each}</div>
        {#if r.campo === 'titolo'}<Parole parole={r.valore.split(',').map((x) => x.trim()).filter(Boolean)} cambia={(l) => cambia(r, { valore: l.join(', ') })} />
        {:else if r.campo === 'durata'}<label class="fila"><input class="minuti" type="number" min="1" max="999" value={r.valore} aria-label="Minuti" onchange={(e) => cambia(r, { valore: String(Math.min(999, Math.max(1, Math.round(+e.currentTarget.value) || 1))) })}>min</label>
        {:else if r.campo === 'interesse'}<SceltaTemi scelti={r.valore.split(',').filter(Boolean)} cambia={(l) => cambia(r, { valore: l.join(',') })} />
          <label class="fila">almeno <input class="minuti" type="number" min="5" max="100" step="5" value={r.quota ?? 40} aria-label="Percentuale minima" onchange={(e) => { const q = Math.min(100, Math.max(5, Math.round(+e.currentTarget.value) || 40)); e.currentTarget.value = q; cambia(r, { quota: q }); }}>%</label>
        {:else}<select aria-label={CAMPI[r.campo][0]} value={r.valore} onchange={(e) => cambia(r, { valore: e.currentTarget.value })}>{#each r.campo === 'lingua' ? Object.entries(LINGUE) : FORMATI as [k, nome] (k)}<option value={k}>{nome}</option>{/each}</select>{/if}
      </div>
      <button class="tondo" aria-label="Togli la regola" onclick={() => sala.togliFiltro(r.id)}><Icona nome="via" lato={18} /></button>
    </div>
{/snippet}
<style>
  .riquadro { margin: 4px 0 12px; }
  .quanti { padding-bottom: 18px; }
  .tra { justify-content: space-between; }
  .limite { font: 700 19px/1.3 var(--titoli); }
  input[type=range] { display: block; width: 100%; height: 44px; margin: 0; accent-color: var(--prugna3); cursor: pointer; }
  .regola { display: flex; align-items: flex-start; gap: 4px; border-radius: 10px; background: var(--fondo); padding: 10px 2px 10px 10px; }
  .gruppone { margin-top: 10px; }
  .tanti { border: 1.5px solid var(--bordo); border-radius: 14px; padding: 12px; }
  .unione { display: flex; align-items: center; gap: 12px; min-height: 48px; padding-left: 12px; }
  .unione .gruppo button { min-height: 32px; padding: 0 14px; }
  .unione + .gruppone { margin-top: 0; }
  .parola { padding-left: 14px; font-size: 15px; font-weight: 700; color: var(--prugna3); }
  .regola > .fila { flex: 1; min-width: 0; align-items: flex-start; }   /* se le parole vanno a capo, il resto resta in cima */
  .regola label { min-height: 44px; }
  select, .minuti { height: 44px; border: 1px solid var(--bordo); border-radius: 10px; padding: 0 10px; background: #fff; }
  .minuti { width: 72px; text-align: center; font-weight: 700; }
  .gruppo { display: inline-flex; border: 1px solid var(--bordo); border-radius: 10px; overflow: hidden; background: #fff; }
  .gruppo button { min-height: 42px; padding: 0 12px; font-size: 15px; font-weight: 600; }
  .gruppo button[aria-pressed=true] { background: var(--prugna3); color: #fff; }
  .tasto { gap: 7px; margin-top: 10px; }
  .tanti + .tasto, .gruppone + .tasto { margin-top: 12px; }
  p { padding-top: 10px; }
</style>
