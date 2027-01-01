<script>
  // Una regola per intero, solo da leggere: canali o temi, giorni, eccezioni e com'è cambiata. Per modificarla si va in Regole.
  import { sala } from '../lib/sala.svelte.js';
  import { GIORNI, colore, dataTxt, fasceTxt } from '../lib/orari.js';
  import { nomeE } from '../lib/compatibili.js';
  import { elenco, maiuscola } from '../lib/testi.js';
  import { perIntero } from '../lib/statistiche.js';
  import Icona from './Icona.svelte';
  import Logo from './Logo.svelte';
  let { regola: r, nome, permessi, cambi = [], eliminata = '', modifica, chiudi } = $props();
  let el = $state();
  $effect(() => { el?.showModal(); });
  // I giorni uguali stanno insieme.
  let gruppi = $derived([...Map.groupBy([0, 1, 2, 3, 4, 5, 6].filter((i) => r.generale || r.giorni[i].attivo), (i) => JSON.stringify(perIntero(r.giorni[i], permessi))).values()]);
  const dei = (ii) => ii.length === 7 ? 'Tutti i giorni' : ii.length > 2 && ii.at(-1) - ii[0] === ii.length - 1 ? 'Da ' + GIORNI[ii[0]] + ' a ' + GIORNI[ii.at(-1)] : maiuscola(elenco(ii.map((i) => GIORNI[i])));
  const quando = (e) => e.feste ? 'ogni anno' : (e.al && e.al !== e.dal ? dataTxt(e.dal) + ' - ' + dataTxt(e.al) : dataTxt(e.dal)) + (e.ogniAnno ? ', ogni anno' : '');
  const cosa = (e) => e.pausa ? 'niente video' : perIntero(e, permessi).slice(0, 2).map(([n, v]) => n.toLowerCase() + ' ' + v).join(', ');
</script>
<dialog bind:this={el} aria-label="Regola {nome}" onclose={chiudi} onclick={(e) => { if (e.target === el) el.close(); }}>
  <div class="capo"><h2><i style:background={colore(r)}></i>{nome}</h2><button class="tondo" aria-label="Chiudi" onclick={() => el.close()}><Icona nome="via" lato={20} /></button></div>
  <div class="dentro">
    <p class="nota stato">{eliminata ? 'Eliminata il ' + dataTxt(eliminata) + '. Ecco com’era.' : r.attiva ? 'Attiva' : 'In pausa'}</p>
    <section><h3>{r.temi ? 'Temi' : 'Canali'}</h3>
      {#if r.generale}<p>{nome === 'Tutti i canali' ? 'Tutti' : 'I canali senza una regola loro'}</p>
      {:else if r.temi}<p>{elenco(r.temi.map((t) => sala.temaDi.get(t)?.nome || t))}</p>
      {:else}<ul class="canali">{#each r.canali as id (id)}{@const c = sala.canaleDi.get(id) || { id, nome: sala.nomeCanale(id) }}<li><Logo {c} lato={28} />{c.nome}</li>{/each}</ul>{/if}</section>
    {#each gruppi as ii (ii[0])}<section><h3>{dei(ii)}</h3><dl>{#each perIntero(r.giorni[ii[0]], permessi) as [n, v, no] (n)}<div><dt>{n}</dt><dd class={{ no }}>{v}</dd></div>{/each}</dl></section>{/each}
    <section><h3>Eccezioni</h3>{#if r.eccezioni.length}<dl>{#each r.eccezioni as e (e.id)}<div><dt>{nomeE(e)}</dt><dd>{quando(e)}: {cosa(e)}{e.attiva ? '' : ' (spenta)'}</dd></div>{/each}</dl>{:else}<p class="nota">Nessuna</p>{/if}</section>
    {#if cambi.length}<section><h3>Com’è cambiata nel periodo</h3><dl>{#each cambi as x (x.g)}<div><dt>{dataTxt(x.g)}</dt><dd>{#each x.righe as [n, prima, poi] (n)}<span>{n}: {prima ? 'prima ' + prima + ', poi ' + poi : 'modificati'}</span>{/each}</dd></div>{/each}</dl></section>{/if}
  </div>
  {#if !eliminata}<div class="piede"><button class="tasto forte" onclick={() => { el.close(); modifica(); }}>Modifica in Regole</button></div>{/if}
</dialog>
<style>
  dialog { width: min(540px, calc(100vw - 32px)); }
  .capo { position: sticky; top: 0; z-index: 3; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px 6px; background: var(--fondo); }
  h2 { display: flex; align-items: center; gap: 10px; font-size: 24px; overflow-wrap: anywhere; }
  h2 i { flex: none; width: 14px; height: 14px; border-radius: 4px; }
  .dentro { padding: 0 20px 20px; }
  .stato { padding-bottom: 6px; }
  section { border-top: 1px solid var(--riga); padding: 14px 0; }
  h3 { padding-bottom: 6px; font-size: 17px; }
  ul, dl { margin: 0; padding: 0; list-style: none; }
  .canali { display: flex; flex-wrap: wrap; gap: 8px 18px; }
  .canali li { display: flex; align-items: center; gap: 8px; }
  dl div { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: 12px; padding: 4px 0; }
  dt { color: var(--tenue); }
  dd { margin: 0; font-weight: 600; }
  dd span { display: block; }
  .no { font-weight: 400; color: var(--tenue); }
  .piede { position: sticky; bottom: 0; z-index: 3; border-top: 1px solid var(--riga); padding: 12px 20px 16px; background: var(--fondo); }
</style>
