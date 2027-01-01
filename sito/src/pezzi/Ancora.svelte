<script>
  // Un po' di tempo in più. Il Time Extra si usa dentro la fascia a limite finito, il permesso fuori dalle fasce. Stesse voci, conti separati.
  import { apre } from '../lib/moto.js';
  import { conta } from '../lib/testi.js';
  import { extraTxt, quanto } from '../lib/orari.js';
  import Interruttore from './Interruttore.svelte';
  import Passi from './Passi.svelte';
  import Scelta from './Scelta.svelte';
  let { g, metti, tipo } = $props();
  const LISTE = { Min: [5, 10, 15, 20, 25, 30, 45, 60], Video: [1, 2, 3, 4, 5], Tetto: [0, 10, 15, 20, 30, 45, 60, 90], Volte: [1, 2, 3, 4, 5, 6], Attesa: [0, 10, 15, 30, 45, 60, 90, 120, 180] };
  let perm = $derived(tipo === 'permesso'), k = $derived(perm ? 'pe' : 'ex'), su = $derived(perm ? 'conPerm' : 'conExtra'), v = $derived((n) => g[k + n]);
  let volte = $derived(v('Volte') === 1 ? 'una volta' : 'fino a ' + v('Volte') + ' volte'), detto = $derived(extraTxt(quanto(g, k)));
  let nota = $derived(perm ? (g[su] ? 'Fuori orario, ' + volte + ' al giorno: ' + detto + '. Non toglie minuti al limite' : 'Per guardare qualcosa anche fuori orario, quando lo chiedi')
    : g[su] ? 'A limite finito, ' + volte + ' al giorno: ' + detto + '. Solo dentro l’orario' : 'Per continuare un po’ quando il limite è finito');
  let passi = $derived([...(v('Tipo') === 'video' ? [['Quanti video', 'Ogni video conta appena parte', 'Video', conta(v('Video'))], ['Minuti al massimo', v('Tetto') ? 'Vale il primo che arriva tra video e minuti' : 'Contano solo i video', 'Tetto', v('Tetto') ? v('Tetto') + ' min' : 'nessuno']] : [['Quanto dura', 'Contano i minuti guardati', 'Min', v('Min') + ' min']]),
    ['Quante volte', 'Al giorno', 'Volte', String(v('Volte'))], ...(v('Volte') > 1 ? [['Attesa tra l’uno e l’altro', v('Attesa') ? 'Dalla fine del precedente' : 'Nessuna: puoi usarli uno dopo l’altro', 'Attesa', v('Attesa') ? v('Attesa') + ' min' : 'nessuna']] : [])]);
  const passo = (n, d) => { const l = LISTE[n]; metti({ [k + n]: l[Math.max(0, Math.min(l.length - 1, l.indexOf(v(n)) + d))] }); };
</script>
<Interruttore riga forte si={g[su]} cambia={(x) => metti({ [su]: x })} testo={perm ? 'Permesso' : 'Time Extra'} {nota} />
{#if g[su]}<div class="ancora" transition:apre>
  <Scelta nome="Come si misura" opzioni={[['minuti', 'A minuti'], ['video', 'A video']]} ora={v('Tipo')} scegli={(x) => metti({ [k + 'Tipo']: x })} />
  {#each passi as [nome, sotto, n, val] (n)}<Passi {nome} nota={sotto} {val} noMeno={v(n) === LISTE[n][0]} noPiu={v(n) === LISTE[n].at(-1)} meno={() => passo(n, -1)} piu={() => passo(n, 1)} />{/each}
</div>{/if}
<style>
  .ancora { padding-top: 10px; }
  .ancora :global(.voce) { border-color: #D9C6D3; }
  .ancora :global(.voce:nth-of-type(2)) { border: 0; }
  .ancora :global(.tondo) { background: #fff; }
</style>
