<script>
  // A che punto è l'importazione. Continua anche cambiando pagina.
  import { sala } from '../lib/sala.svelte.js';
  import { elenco } from '../lib/testi.js';
  let i = $derived(sala.importo), quanti = (n) => n === 1 ? '1 canale' : n + ' canali';
  const PERCHE = { ytFinite: 'Le richieste a YouTube sono finite per oggi. Riprendi domani.', ytChiave: 'Google rifiuta la chiave di YouTube. Cambiala in Impostazioni, poi premi Riprendi.', rete: 'Supabase non risponde. Riprendi tra poco.' };
</script>
{#if i}<div class="riquadro" role="status">
  {#if i.va}<strong>Aggiungo i canali: {i.fatti} di {i.tot}</strong><span class="barra"><i style:width="{i.fatti / i.tot * 100}%"></i></span><span class="nota">Non chiudere la Sala finché non ho finito.</span>
  {:else}
    {#if i.messi}<strong>{i.messi === 1 ? 'Aggiunto 1 canale' : 'Aggiunti ' + i.messi + ' canali'}.</strong> Entrano gli ultimi 5 video di ognuno, poi i prossimi.{/if}
    {#if i.spariti.length}<div>{elenco(i.spariti.slice(0, 5))}{i.spariti.length > 5 ? ' e altri ' + (i.spariti.length - 5) : ''}: non {i.spariti.length === 1 ? 'esiste' : 'esistono'} più su YouTube.</div>{/if}
    {#if i.restano.length}<div>Mancano {quanti(i.restano.length)}. {PERCHE[i.perche] || 'C’è stato un errore: premi Riprendi.'}</div>{/if}
    <div class="fila">{#if i.restano.length}<button class="tasto forte" onclick={() => sala.importa(i.restano, i)}>Riprendi</button>{/if}<button class="tasto bianco" onclick={() => { sala.importo = null; }}>Ok</button></div>
  {/if}
</div>{/if}
<style>
  .riquadro { margin-bottom: 18px; }
  .barra { display: block; height: 6px; margin: 10px 0 6px; border-radius: 3px; background: #DCC9D6; overflow: hidden; }
  .barra i { display: block; height: 100%; background: var(--prugna3); transition: width .2s ease-out; }
  .fila { padding-top: 10px; }
  .bianco { background: #fff; }
</style>
