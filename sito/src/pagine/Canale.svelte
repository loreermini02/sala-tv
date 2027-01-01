<script>
  import { sala } from '../lib/sala.svelte.js';
  import { indietro, vai } from '../lib/rotta.svelte.js';
  import { iscritti, conta } from '../lib/testi.js';
  import { fai } from '../lib/rete.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { elenco } from '../lib/testi.js';
  import Icona from '../pezzi/Icona.svelte';
  import Logo from '../pezzi/Logo.svelte';
  import Griglia from '../pezzi/Griglia.svelte';
  import Fermati from '../pezzi/Fermati.svelte';
  let { id } = $props();
  const STATI = [['tutti', 'Tutti'], ['nuovo', 'Da vedere'], ['iniziato', 'Iniziati'], ['visto', 'Visti'], ['archivio', 'Archiviati']];
  let filtro = $state('tutti'), attesa = $state(false), errore = $state('');
  let suoi = $derived([...sala.perId.values()].filter((v) => v.canale === id).sort((a, b) => b.ordine - a.ordine));
  let c = $derived(sala.canaleDi.get(id) || { id, nome: suoi[0]?.nome || 'Canale', logo: suoi[0]?.logo });
  let filtri = $derived(STATI.map(([k, nome]) => ({ k, nome, n: k === 'tutti' ? suoi.length : suoi.filter((v) => v.stato === k).length })).filter((f) => f.n));
  let video = $derived(filtro === 'tutti' ? suoi : suoi.filter((v) => v.stato === filtro));
  let sue = $derived(tempo.scelte.ora.filter((r) => !r.generale && r.attiva && r.canali.includes(id)).map((r) => '«' + r.nome + '»'));
  async function segui() {
    attesa = true; errore = '';
    try { await sala.segui((await fai('trova_canale', { p_testo: id })) || c); } catch { errore = 'Non sono riuscita a seguire il canale. Riprova tra poco.'; }
    attesa = false;
  }
</script>
<div class="pagina entra">
  <button class="torna" onclick={indietro}><Icona nome="sinistra" lato={20} />Indietro</button>
  <div class="chi"><Logo {c} lato={84} /><div><h1>{c.nome}</h1><div class="forte">{conta(suoi.length)} nella Sala</div>{#if c.iscritti}<div class="nota">{iscritti(c.iscritti)}</div>{/if}</div></div>
  <div class="fila">
    {#if c.seguito}<button class="tasto" onclick={() => vai('canali/' + id)}>Regole di ingresso</button><button class="link" onclick={() => sala.nonSeguire(c)}>Non seguire più</button>
    {:else}<button class="tasto forte" disabled={attesa} onclick={segui}>{attesa ? 'Un momento…' : 'Segui il canale'}</button>{/if}
  </div>
  {#if sue.length}<p class="nota">Per gli orari {sue.length > 1 ? 'valgono le regole' : 'vale la regola'} <a href="#/regole">{elenco(sue)}</a>.</p>{/if}
  {#if errore}<div class="errore" role="alert">{errore}</div>{/if}
  {#if filtri.length > 1}<div class="scelte" role="group" aria-label="Stato dei video">{#each filtri as f (f.k)}<button class="scelta" aria-pressed={filtro === f.k} onclick={() => { filtro = f.k; }}>{f.nome} {f.n}</button>{/each}</div>{/if}
  <div class="video"><Griglia {video} chiave={filtro} primi={6} conCanale={false} lungo /></div>
  {#if c.seguito && sala.internet}{#key id}<Fermati canale={id} />{/key}{/if}
</div>
<style>
  .pagina { padding-top: 12px; }
  .torna { display: flex; align-items: center; gap: 6px; min-height: 44px; color: var(--prugna3); font-weight: 600; }
  .chi { display: flex; align-items: center; gap: 20px; padding: 8px 0 16px; }
  .chi h1 { overflow-wrap: anywhere; }
  .forte { padding-top: 6px; font-weight: 600; }
  .fila { gap: 8px 20px; }
  .errore { margin-top: 12px; }
  .scelte { margin: 18px -3px 0; }
  .video { padding-top: 20px; }
</style>
