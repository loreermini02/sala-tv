<script>
  // Quali video fanno entrare un canale, oppure tutti i canali quando "canale" è vuoto.
  import { sala } from '../lib/sala.svelte.js';
  import { LINGUE } from '../lib/testi.js';
  import Icona from './Icona.svelte';
  import SceltaTemi from './SceltaTemi.svelte';
  let { canale = null } = $props();
  const CAMPI = { titolo: ['Titolo', [['si', 'contiene'], ['no', 'non contiene']], ''], durata: ['Durata', [['piu', 'più di'], ['meno', 'meno di']], '10'], lingua: ['Lingua', [['si', 'è'], ['no', 'non è']], 'it'], formato: ['Formato', [['no', 'non è'], ['si', 'è']], 'short'], interesse: ['Interesse', [['si', 'include'], ['no', 'non include']], ''] };
  const FORMATI = [['short', 'Short'], ['diretta', 'diretta'], ['video', 'video normale']], PERIODI = [['giorno', 'al giorno'], ['settimana', 'a settimana'], ['mese', 'al mese']];
  let c = $derived(sala.canaleDi.get(canale)), regole = $derived(sala.filtri.filter((f) => (f.canale || null) === canale));
  let cursore = $derived(c?.quanti || 21);
  const cambia = (r, d) => sala.filtro({ ...r, ...d });
</script>
<div class="riquadro">
  {#if c}
    <div class="quanti"><div class="fila tra"><strong>Quanti video</strong><span class="limite">{cursore > 20 ? 'Nessun limite' : cursore + ' ' + PERIODI.find((p) => p[0] === c.ogni)[1]}</span></div>
      <input type="range" min="1" max="21" step="1" value={cursore} aria-label="Quanti video, da 1 a nessun limite" aria-valuetext={cursore > 20 ? 'Nessun limite' : String(cursore)} oninput={(e) => { cursore = +e.currentTarget.value; }} onchange={() => sala.canale(c.id, { quanti: cursore > 20 ? 0 : cursore })}>
      {#if cursore <= 20}<div class="gruppo" role="group" aria-label="Ogni quanto">{#each PERIODI as [k, nome] (k)}<button aria-pressed={c.ogni === k} onclick={() => sala.canale(c.id, { ogni: k })}>{nome}</button>{/each}</div><p class="nota">Se ne escono di più, entrano i più vicini ai tuoi interessi. Uno più adatto prende il posto di un altro, se non l’hai aperto né messo in una playlist.</p>{/if}
    </div>
  {/if}
  <strong>Quali video</strong>
  {#each regole as r (r.id)}
    <div class="regola">
      <div class="fila">
        <select aria-label="Che cosa guardare" value={r.campo} onchange={(e) => { const k = e.currentTarget.value; cambia(r, { campo: k, verso: CAMPI[k][1][0][0], valore: CAMPI[k][2] }); }}>{#each Object.entries(CAMPI) as [k, [nome]] (k)}<option value={k}>{nome}</option>{/each}</select>
        <div class="gruppo" role="group" aria-label="Condizione">{#each CAMPI[r.campo][1] as [k, nome] (k)}<button aria-pressed={r.verso === k} onclick={() => cambia(r, { verso: k })}>{nome}</button>{/each}</div>
        {#if r.campo === 'titolo'}<input class="parole" value={r.valore} aria-label="Parole, separate da una virgola" placeholder="Parole, separate da virgola" onchange={(e) => cambia(r, { valore: e.currentTarget.value.trim() })}>
        {:else if r.campo === 'durata'}<label class="fila"><input class="minuti" type="number" min="1" max="999" value={r.valore} aria-label="Minuti" onchange={(e) => cambia(r, { valore: String(Math.min(999, Math.max(1, Math.round(+e.currentTarget.value) || 1))) })}>min</label>
        {:else if r.campo === 'interesse'}<SceltaTemi scelti={r.valore.split(',').filter(Boolean)} cambia={(l) => cambia(r, { valore: l.join(',') })} />
          <label class="fila">almeno <input class="minuti" type="number" min="5" max="100" step="5" value={r.quota ?? 40} aria-label="Percentuale minima" onchange={(e) => { const q = Math.min(100, Math.max(5, Math.round(+e.currentTarget.value) || 40)); e.currentTarget.value = q; cambia(r, { quota: q }); }}>%</label>
        {:else}<select aria-label={CAMPI[r.campo][0]} value={r.valore} onchange={(e) => cambia(r, { valore: e.currentTarget.value })}>{#each r.campo === 'lingua' ? Object.entries(LINGUE) : FORMATI as [k, nome] (k)}<option value={k}>{nome}</option>{/each}</select>{/if}
      </div>
      <button class="tondo" aria-label="Togli la regola" onclick={() => sala.togliFiltro(r.id)}><Icona nome="via" lato={18} /></button>
    </div>
  {:else}<p class="nota">{canale ? 'Entrano tutti, tranne quelli fermati dalle regole per tutti i canali.' : 'Nessuna regola: entrano tutti.'}</p>{/each}
  <button class="tasto vuoto" onclick={() => sala.filtro({ id: crypto.randomUUID(), canale, campo: 'titolo', verso: 'si', valore: '' })}>{regole.length ? 'Aggiungi un’altra regola' : 'Aggiungi una regola'}</button>
  {#if regole.some((r) => r.campo === 'interesse')}<p class="nota">Con più temi si sommano le percentuali. Se la Sala non capisce di cosa parla un video, lo fa entrare.</p>{/if}
  <p class="nota">Valgono per i video che arrivano da adesso. Quelli già nella Sala restano.</p>
</div>
<style>
  .riquadro { margin: 4px 0 12px; }
  .quanti { padding-bottom: 18px; }
  .tra { justify-content: space-between; }
  .limite { font: 700 19px/1.3 var(--titoli); }
  input[type=range] { display: block; width: 100%; height: 44px; margin: 0; accent-color: var(--prugna3); cursor: pointer; }
  .regola { display: flex; align-items: flex-start; gap: 4px; margin-top: 10px; border-radius: 10px; background: var(--fondo); padding: 10px 2px 10px 10px; }
  .regola > .fila { flex: 1; min-width: 0; }
  select, .parole, .minuti { height: 44px; border: 1px solid var(--bordo); border-radius: 10px; padding: 0 10px; background: #fff; }
  .parole { flex: 1 1 200px; min-width: 0; }
  .minuti { width: 72px; text-align: center; font-weight: 700; }
  .gruppo { display: inline-flex; border: 1px solid var(--bordo); border-radius: 10px; overflow: hidden; background: #fff; }
  .gruppo button { min-height: 42px; padding: 0 12px; font-size: 15px; font-weight: 600; }
  .gruppo button[aria-pressed=true] { background: var(--prugna3); color: #fff; }
  .tasto { margin-top: 10px; }
  p { padding-top: 10px; }
</style>
