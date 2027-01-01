<script>
  // Lo stesso per un giorno della settimana e per un'eccezione: fasce orarie, limite di tempo, Time Extra.
  import { apre } from '../lib/moto.js';
  import { conta } from '../lib/testi.js';
  import { extraDi, extraTxt, hh, incrocio, lunghe, minutiDa, oltre, ore, taglia, unisci } from '../lib/orari.js';
  import Icona from './Icona.svelte';
  import Interruttore from './Interruttore.svelte';
  import Passi from './Passi.svelte';
  import Scelta from './Scelta.svelte';
  let { g, metti } = $props();
  const LIBERE = [[1260, 1320], [780, 840], [540, 600], [1080, 1140], [900, 960], [420, 480], [1380, 1440], [660, 720], [0, 60]];
  const LISTE = { exMin: [5, 10, 15, 20, 25, 30, 45, 60], exVideo: [1, 2, 3, 4, 5], exTetto: [0, 10, 15, 20, 30, 45, 60, 90], exVolte: [1, 2, 3, 4, 5, 6], exAttesa: [0, 10, 15, 30, 45, 60, 90, 120, 180] };
  let libera = $derived(LIBERE.find((n) => !incrocio(taglia(g.fasce), [n]).length));
  const con = (k, f) => metti({ fasce: g.fasce.map((x, j) => j === k ? f : x) });
  const daAlle = (k, t) => { const m = minutiDa(t), f = g.fasce[k]; if (m !== null) con(k, [m, f[1] > m && f[1] - m <= 1440 ? f[1] : m + f[1] - f[0]]); };
  // Una fine prima delle 6 è la notte dopo; più tardi, si sposta indietro anche l'inizio.
  const alle = (k, t) => { const m = minutiDa(t), f = g.fasce[k]; if (m !== null) con(k, m > f[0] ? [f[0], m] : m <= 360 ? [f[0], m + 1440] : [Math.max(0, m - Math.min(f[1] - f[0], 60)), m]); };
  let lungo = $derived(g.conLimite && !g.tutto && g.limite > lunghe(unisci(taglia(g.fasce))) + lunghe(oltre(g.fasce)));
  let video = $derived(g.exTipo === 'video'), extra = $derived(extraDi({ ...g, pausa: false, conExtra: true, conLimite: true }));
  let passi = $derived([...(video ? [['Quanti video', 'Ogni video conta appena parte', 'exVideo', conta(g.exVideo)], ['Minuti al massimo', g.exTetto ? 'Vale il primo che arriva tra video e minuti' : 'Contano solo i video', 'exTetto', g.exTetto ? g.exTetto + ' min' : 'nessuno']] : [['Quanto dura', 'Contano i minuti guardati', 'exMin', g.exMin + ' min']]),
    ['Quante volte', 'Al giorno', 'exVolte', String(g.exVolte)], ...(g.exVolte > 1 ? [['Attesa tra l’uno e l’altro', g.exAttesa ? 'Dalla fine del precedente' : 'Nessuna: puoi usarli uno dopo l’altro', 'exAttesa', g.exAttesa ? g.exAttesa + ' min' : 'nessuna']] : [])]);
  const passo = (k, d) => { const l = LISTE[k]; metti({ [k]: l[Math.max(0, Math.min(l.length - 1, l.indexOf(g[k]) + d))] }); };
</script>
<div class="parte">
  <strong>Puoi guardare</strong><span class="nota">In queste fasce orarie. Nelle altre ore i video non partono</span>
  <Interruttore riga si={g.tutto} cambia={(tutto) => metti({ tutto })} testo="Tutto il giorno" />
  {#if !g.tutto}<div class="fasce" transition:apre>
    {#each g.fasce as f, k (k)}
      <div><div class="fascia"><input class="campo" type="time" value={hh(f[0])} onchange={(e) => daAlle(k, e.target.value)} aria-label="Dalle"><span aria-hidden="true">–</span><input class="campo" type="time" value={hh(f[1] % 1440)} onchange={(e) => alle(k, e.target.value)} aria-label="Alle">
        {#if g.fasce.length > 1}<button class="tondo" aria-label="Togli la fascia" onclick={() => metti({ fasce: g.fasce.filter((_, j) => j !== k) })}><Icona nome="via" lato={18} /></button>{/if}</div>
        {#if f[1] > 1440}<span class="nota">Finisce il giorno dopo.</span>{/if}</div>
    {/each}
    <button class="tasto bianco" disabled={!libera} onclick={() => metti({ fasce: [...g.fasce, libera] })}>Aggiungi fascia</button>
  </div>{/if}
</div>
<div class="parte">
  <Interruttore riga forte si={g.conLimite} cambia={(conLimite) => metti({ conLimite })} testo="Limite di tempo" nota="Quanto puoi guardare in un giorno" />
  {#if g.conLimite}<div transition:apre>
    <div class="quanto">{ore(g.limite)}</div>
    <input type="range" min="5" max="240" step="5" value={g.limite} oninput={(e) => metti({ limite: Number(e.target.value) })} aria-label="Minuti al giorno" aria-valuetext={ore(g.limite)}>
    <div class="estremi" aria-hidden="true"><span>5 min</span><span>4 h</span></div>
    {#if lungo}<div class="nota">Il limite è più lungo delle fasce orarie: il tempo finisce comunque con la fascia.</div>{/if}
  </div>{/if}
</div>
{#if !g.tutto || g.conLimite}<div class="parte" transition:apre>
  <Interruttore riga forte si={g.conExtra} cambia={(conExtra) => metti({ conExtra })} testo="Time Extra" nota={g.conExtra ? 'A tempo finito, ' + (g.exVolte === 1 ? 'una volta' : 'fino a ' + g.exVolte + ' volte') + ' al giorno: ' + extraTxt(extra) : 'Un po’ di tempo in più da usare quando il tempo è finito'} />
  {#if g.conExtra}<div class="extra" transition:apre>
    <Scelta nome="Come si misura" opzioni={[['minuti', 'A minuti'], ['video', 'A video']]} ora={g.exTipo} scegli={(exTipo) => metti({ exTipo })} />
    {#each passi as [nome, nota, k, val] (k)}<Passi {nome} {nota} {val} noMeno={g[k] === LISTE[k][0]} noPiu={g[k] === LISTE[k].at(-1)} meno={() => passo(k, -1)} piu={() => passo(k, 1)} />{/each}
  </div>{/if}
</div>{/if}
<style>
  .parte { border-top: 1px solid #D9C6D3; padding-top: 12px; }
  .parte > strong, .nota { display: block; }
  .fasce { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding-top: 6px; }
  .fasce > div { width: 100%; }
  .fascia { display: flex; align-items: center; gap: 8px; }
  .fascia .campo { flex: 1 1 0; min-width: 0; max-width: 150px; height: 44px; padding: 0 9px; font-weight: 600; }
  .bianco { background: #fff; }
  .quanto { padding-top: 8px; font: 700 22px/1.2 var(--titoli); }
  input[type=range] { display: block; width: 100%; height: 44px; margin: 0; accent-color: var(--prugna3); cursor: pointer; }
  .estremi { display: flex; justify-content: space-between; margin-top: -8px; font-size: 13px; color: var(--tenue2); }
  .estremi + .nota { padding-top: 6px; }
  .extra { padding-top: 10px; }
  .extra :global(.voce) { border-color: #D9C6D3; }
  .extra :global(.voce:nth-of-type(2)) { border: 0; }
  .extra :global(.tondo) { background: #fff; }
</style>
