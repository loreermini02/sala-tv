<script>
  // In fondo al menu: quanto tempo resta. Con più regole una riga per ognuna, al massimo quattro.
  import { tempo } from '../lib/tempo.svelte.js';
  import { rigaTempo, tempo as tempoDi } from '../lib/conti.js';
  import { colore } from '../lib/orari.js';
  const MAX = 4, PESO = (x) => x.t.aperta ? 0 : x.t.corta ? 2 : 1;
  let k = $derived(tempo.k), g = $derived(k.generale), poi = $derived(g.fuori ? g.fasce.find((f) => f[0] > k.adesso) : null), t = $derived(tempoDi(g, k.adesso, poi ? poi[0] : null));
  let tutte = $derived(k.righe.length > 1 ? k.righe.map(({ r, c }) => ({ r, t: rigaTempo(c, k.adesso, c?.chiusa ? k.riapreRegola(r, c) : null) })) : []);
  // Se sono tante restano le più utili: quella di base sempre, poi prima le aperte, poi quelle che riaprono, poi quelle in pausa. L'ordine è quello del calendario.
  let tieni = $derived(new Set([...tutte].sort((a, b) => b.r.generale - a.r.generale || PESO(a) - PESO(b)).slice(0, MAX))), altre = $derived(tutte.length - tieni.size);
</script>
{#if tutte.length}
  <div class="tempo righe" role="group" aria-label="Tempo rimasto"><div class="tenue">Tempo rimasto</div>
    {#each tutte.filter((x) => tieni.has(x)) as { r, t } (r.id)}
      <div><div class={['nome', { tenue: !t.aperta }]}><i style:background={colore(r)}></i><span>{k.nome(r)}</span>{#if t.corta}<em>{t.corta}</em>{/if}</div>
        {#if t.sx}<div class={['dati', { tenue: !t.aperta }]}><span class={{ poco: t.pocoSx }}>{t.sx}</span><span class={{ poco: t.pocoDx }}>{t.dx}</span></div>{/if}
        {#if t.barra != null}<div class="barra" aria-hidden="true"><span class={{ poco: t.poco }} style:width="{t.barra * 100}%"></span></div>{/if}</div>
    {/each}
    {#if altre > 0}<a href="#/regole">{altre === 1 ? 'Un’altra regola' : 'Altre ' + altre + ' regole'}</a>{/if}
  </div>
{:else if t.pezzi.length}
  <div class={['tempo', { uno: t.pezzi.length === 1 }]} role="group" aria-label="Tempo rimasto"><div class="due">{#each t.pezzi as x (x.sotto)}<div><strong class={{ poco: x.poco }}>{x.grande}</strong><div>{x.sotto}</div></div>{/each}</div>
    {#if t.barra !== null}<div class="barra alta" aria-hidden="true"><span class={{ poco: t.poco }} style:width="{t.barra * 100}%"></span></div>{/if}</div>
{/if}
<style>
  .tempo { margin-top: 12px; border-top: 1px solid #6B2456; padding: 14px 12px 0; font-size: 14px; color: #D9BFD0; }
  .due { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; white-space: nowrap; }
  .uno { text-align: center; }
  .uno .due { grid-template-columns: 1fr; }
  strong { font: 700 24px/1.15 var(--titoli); color: #fff; }
  .barra { margin-top: 5px; height: 4px; border-radius: 2px; background: #6B2456; overflow: hidden; }
  .alta { margin-top: 12px; height: 6px; border-radius: 3px; }
  .barra span { display: block; height: 100%; border-radius: 3px; background: #D9A9CB; transition: width .6s ease-out; }
  .poco { color: var(--arancio) !important; }
  .barra .poco { background: var(--arancio); }
  .righe { display: flex; flex-direction: column; gap: 12px; padding: 12px 0 0 12px; line-height: 1.3; color: #fff; }
  .nome { display: flex; align-items: center; gap: 8px; }
  .nome i { flex: none; width: 10px; height: 10px; border: 1.5px solid #F7EAF3; border-radius: 3px; }
  .nome span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nome em { font-style: normal; color: #D9BFD0; }
  .dati { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 6px; padding-top: 2px; font-weight: 700; }
  .tenue { color: #D9BFD0; }
  a { align-self: flex-start; color: #F7EAF3; }
</style>
