<script>
  // Dalla cronologia alla Sala, in tre passi: orari, interessi, canali. Ogni passo si salva da solo e si può saltare.
  // Prima gli orari: si sanno subito, mentre i temi hanno bisogno di qualche minuto.
  // solo: un passo e basta, aperto da Regole o dalla Home. fine: nel primo avvio, dove andare dopo; riceve i passi in cui si è scelto qualcosa.
  import { untrack } from 'svelte';
  import { analisi } from '../lib/analisi.svelte.js';
  import { guida, PASSI } from '../lib/guida.svelte.js';
  import { daSalvare } from '../lib/orari.js';
  import { tipoDi } from '../lib/rete.js';
  import { indietro, vai } from '../lib/rotta.svelte.js';
  import { sala } from '../lib/sala.svelte.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { conta } from '../lib/testi.js';
  import Icona from '../pezzi/Icona.svelte';
  import Importo from '../pezzi/Importo.svelte';
  import OrariSuggeriti from '../pezzi/OrariSuggeriti.svelte';
  import Temi from '../pezzi/Temi.svelte';
  let { solo = '', fine = null } = $props();
  const TESTI = {
    orari: ['Quando vuoi guardare?', 'Ecco qualche idea dalla tua cronologia di YouTube. Accanto a ognuna vedi quanti video apriresti a settimana, con le abitudini degli ultimi 3 mesi.'],
    interessi: ['Che cosa conta di più per te?', 'Ho messo in Auto i temi che guardi spesso: lì decide la Sala quanto contano. Trascina in alto quelli a cui vuoi dare più spazio, togli quelli che guardi solo per abitudine.'],
    canali: ['Quali canali vuoi seguire nella Sala?', 'Sono quelli che apri più spesso su YouTube e che parlano dei temi che hai scelto. Spunta quelli da seguire nella Sala.']
  };
  analisi.apri();
  let passo = $state(untrack(() => PASSI.includes(solo) ? solo : guida.restano[0] || 'orari')), scelto = $state.raw({}), cima = $state();
  let giorni = $state.raw(null), nome = $state(''), storto = $state(-1), provo = $state(false), errore = $state('');
  $effect(() => { passo; cima?.scrollIntoView({ block: 'start' }); });
  let quale = $derived(PASSI.indexOf(passo)), temi = $derived(analisi.cambiati.length), nuovi = $derived(analisi.aggiunti.length), via = $derived(analisi.tolti.length);
  let si = $derived(passo === 'orari' ? (provo ? 'Salvo…' : giorni ? 'Usa questi orari' : 'Continua') : passo === 'interessi' ? (temi ? 'Salva ' + conta(temi, 'interesse', 'interessi') : 'Continua') : nuovi && !via ? 'Segui ' + conta(nuovi, 'canale', 'canali') : nuovi || via ? 'Salva i canali' : 'Finisci');

  function dopo(fatto) {
    // I temi non ancora riconosciuti restano da scegliere: lo ricorda la Home.
    if (passo !== 'interessi' || analisi.pronti) guida.fatto(passo);
    if (fatto) scelto = { ...scelto, [passo]: fatto };
    if (solo) { if (fatto) sala.avverti('Salvato nella Sala.'); return indietro(); }
    const n = PASSI[quale + 1]; if (n) { passo = n; return; }
    if (fine) fine(Object.keys(scelto)); else passo = 'fatto';
  }
  async function avanti() {
    errore = '';
    if (passo === 'interessi') { const n = temi; if (n) analisi.salva({ canali: false }); return dopo(n && conta(n, 'interesse', 'interessi')); }
    if (passo === 'canali') { const t = [nuovi && conta(nuovi, 'nuovo', 'nuovi'), via && conta(via, 'tolto', 'tolti')].filter(Boolean).join(', '); if (t) analisi.salva({ temi: false }); return dopo(t); }
    if (storto >= 0) { errore = 'Un giorno ha fasce che si sovrappongono. Correggile per continuare.'; return; }
    if (!giorni) return dopo(fine ? nome : '');
    const g = tempo.scelte.ora.find((r) => r.generale), detto = nome;
    provo = true;
    try { await tempo.salva([{ id: g.id, nome: g.nome, colore: g.colore, versione: g.versione, dati: daSalvare({ ...g, giorni }) }]); dopo(detto); }
    catch (e) { errore = tipoDi(e) === 'rete' ? 'Supabase non risponde. Riprova tra poco.' : 'Non sono riuscita a salvare gli orari. Riprova.'; if (tipoDi(e) === 'cambiata') tempo.sincronizza().catch(() => {}); }
    provo = false;
  }
  const torna = () => { if (quale > 0 && !solo) passo = PASSI[quale - 1]; else if (fine) fine(null); else indietro(); };
  const RIGHE = [['orari', 'Orari', 'Li cambi in Regole', 'regole'], ['interessi', 'Interessi', 'Li cambi in Interessi', 'interessi'], ['canali', 'Canali', 'Li cambi in Canali', 'canali']];
</script>
{#if !analisi.letta}<div class="pagina"></div>
{:else if !analisi.c}<div class="pagina entra"><h1>Prima serve la cronologia di YouTube</h1><p class="sotto">Le proposte vengono da quello che guardi su YouTube.</p><div class="fila spazio"><button class="tasto forte" onclick={() => vai('analisi/nuova')}>Carica la cronologia</button></div></div>
{:else if passo === 'fatto'}
  <div class="pagina entra"><div class="stretta">
    <h1>Fatto</h1><p class="sotto">Ecco che cosa hai scelto. Puoi cambiare tutto quando vuoi.</p>
    <Importo />
    <div class="righe">{#each RIGHE as [k, t, dove, p] (k)}<div><span><strong>{t}</strong><span class="nota">{scelto[k] || (guida.restano.includes(k) ? 'Sto ancora riconoscendo i temi. Te lo dico in Home quando ho finito' : 'Nessuna modifica')}</span></span><a class="link" href="#/{p}">{dove}</a></div>{/each}</div>
    <button class="tasto forte largo" onclick={() => vai('home')}>Vai alla Home</button>
  </div></div>
{:else}
  <div class="pagina entra" bind:this={cima}>
    <div class="dove"><button class="link torna" onclick={torna}><Icona nome="sinistra" lato={16} spesso={2.4} />Indietro</button>{#if !solo}<span class="passo">Passo {quale + 1} di {PASSI.length}: {passo}</span><span class="tacche" aria-hidden="true">{#each PASSI as p, i (p)}<i class={{ si: i <= quale }}></i>{/each}</span>{/if}</div>
    {#key passo}<div class="entra">
      <h1>{TESTI[passo][0]}</h1><p class="sotto">{TESTI[passo][1]}</p>
      <div class="corpo">{#if passo === 'orari'}<OrariSuggeriti bind:giorni bind:nome bind:storto carica={() => fine ? fine(null) : vai('analisi/nuova')} />{:else}<Temi solo={passo === 'interessi' ? 'temi' : 'canali'} />{/if}</div>
    </div>{/key}
    <div class="piede">{#if errore}<div class="errore" role="alert">{errore}</div>{/if}
      <button class="tasto forte" disabled={provo} onclick={avanti}>{si}</button>
      {#if passo === 'interessi' && !analisi.pronti}<span class="nota">Puoi andare avanti senza aspettare: quando ho riconosciuto i temi te lo dico in Home.</span>
      {:else if (passo === 'orari' && giorni) || (passo === 'interessi' && temi) || (passo === 'canali' && (nuovi || via))}<button class="link" disabled={provo} onclick={() => dopo('')}>Salta</button>{/if}
      {#if passo === 'orari' && giorni}<span class="nota">Questi orari valgono per tutti i canali senza una regola loro.</span>{/if}</div>
  </div>
{/if}
<style>
  .stretta { max-width: 560px; }
  .sotto { margin-top: 8px; max-width: 72ch; color: var(--tenue); }
  .spazio, .stretta :global(.riquadro) { margin-top: 18px; }
  .dove { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 18px; margin-bottom: 6px; }
  .torna { display: inline-flex; align-items: center; gap: 6px; text-decoration: none; }
  .passo { font-weight: 600; color: var(--tenue); }
  .tacche { display: flex; gap: 6px; }
  .tacche i { width: 44px; height: 5px; border-radius: 3px; background: #DCC9D6; }
  .tacche .si { background: var(--arancio); }
  .corpo { margin-top: 22px; }
  .piede { position: sticky; bottom: 0; z-index: 4; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; margin: 28px calc(-1 * var(--lato)) -48px; border-image: linear-gradient(#DCC9D6 1px, #fff 1px) fill 0 / 0 / 0 100vw; padding: 12px var(--lato); }
  .piede .errore { flex-basis: 100%; }
  .righe { margin: 20px 0 22px; }
  .righe > div { display: flex; align-items: center; justify-content: space-between; gap: 16px; border-top: 1px solid var(--riga); padding: 12px 0; }
  .righe strong, .righe .nota { display: block; }
  .righe .link { flex: none; display: flex; align-items: center; }
</style>
