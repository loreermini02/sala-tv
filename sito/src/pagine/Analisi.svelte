<script>
  // Cosa si guarda su YouTube, dal file di Google: quando, di cosa, quali canali. Da qui si portano nella Sala interessi e canali.
  // Nel primo avvio "fine" dice dove andare dopo; altrimenti è una pagina a cui si arriva da Regole.
  import { analisi } from '../lib/analisi.svelte.js';
  import { ENTRA, PERIODI, VALE, fatti, mappa, perTema, poco, siPuo } from '../lib/abitudini.js';
  import { sala } from '../lib/sala.svelte.js';
  import { DETTI } from '../lib/rete.js';
  import { dataTxt } from '../lib/orari.js';
  import { conta, elenco } from '../lib/testi.js';
  import { indietro, rotta, vai } from '../lib/rotta.svelte.js';
  import CanaliVisti from '../pezzi/CanaliVisti.svelte';
  import CaricaCronologia from '../pezzi/CaricaCronologia.svelte';
  import Icona from '../pezzi/Icona.svelte';
  import Mappa from '../pezzi/Mappa.svelte';
  import Riepilogo from '../pezzi/Riepilogo.svelte';
  import Ripiani from '../pezzi/Ripiani.svelte';
  import Torta from '../pezzi/Torta.svelte';
  let { fine = null } = $props();
  const TINTE = ['#3A0F2E', '#7E2C66', '#A34A31', '#4B3A78', '#8A4B7A', '#5F4A57', '#96436B', '#6B3A1F', '#54406B', '#74304A', '#40506B', '#7A5C2E', '#2F5D50', '#2E5C8A', '#6B7030', '#B0567A'], FETTE = 12;
  const PERCHE = { ...DETTI, ytFinite: 'Per oggi le domande a YouTube sono finite. Riapri l’analisi domani: riparto da dove ero.', modello: 'Il riconoscimento si è fermato. Quello che ho già capito resta.' };
  let nuova = $state(rotta.id === 'nuova'), riepilogo = $state(false), cancello = $state(false), sicuro = $state();
  analisi.apri();
  $effect(() => { if (analisi.letta && sala.temi.length && analisi.conti.fase === 'chiede') analisi.riconosci(); });
  $effect(() => { if (cancello) sicuro?.showModal(); });

  let conti = $derived(analisi.conti), giorni = $derived(Math.min(analisi.periodo, analisi.giorni));
  const nome = (t) => sala.temaDi.get(t)?.nome || t;
  let tinte = $derived(new Map(perTema(analisi.video).map(([t], i) => [t, TINTE[i % TINTE.length]]))), tinta = (t) => tinte.get(t) || '#6B5264';
  // I temi sotto l'1% non contano nelle percentuali, tranne quelli già nella Sala.
  let nel = $derived(analisi.nel.filter((v) => !analisi.temi.piccoli.has(v.tema) || v.tema in analisi.ripiani)), quote = $derived(perTema(nel)), quota = $derived(new Map(quote));
  let temi = $derived([...quote.map(([t]) => t).filter((t) => t in analisi.ripiani), ...Object.keys(analisi.ripiani).filter((t) => !quota.has(t))].map((t) => ({ id: t, nome: nome(t), q: quota.get(t) || 0, tinta: tinta(t) })));
  // "Altri temi" nella torta raccoglie gli stessi del ripiano, più quelli che non ci starebbero.
  let grandi = $derived(temi.filter((t) => t.q && ((analisi.temi.quota.get(t.id) || 0) >= ENTRA || analisi.ripiani[t.id] in VALE)).slice(0, FETTE));
  let adesso = $derived.by(() => {
    const altri = temi.filter((t) => t.q && !grandi.includes(t)), somma = (l) => l.reduce((a, t) => a + t.q, 0), incerti = 1 - quote.reduce((a, [, q]) => a + q, 0);
    return [...grandi, { nome: 'Altri temi', q: somma(altri), tinta: '#6B5264', dentro: altri }, { nome: 'Tema incerto', q: incerti, tinta: '#C4B4BE' }].filter((f) => f.q > .004);
  });
  let vorresti = $derived.by(() => {
    const l = temi.filter((t) => analisi.ripiani[t.id] in VALE), tot = l.reduce((a, t) => a + VALE[analisi.ripiani[t.id]], 0), f = l.map((t) => ({ ...t, q: VALE[analisi.ripiani[t.id]] / tot })).sort((a, b) => b.q - a.q);
    if (f.length <= 14) return f;
    const prima = [...f.filter((t) => analisi.inSala(t.id)), ...f.filter((t) => !analisi.inSala(t.id))];   // quelli già nella Sala restano visibili
    return [...prima.slice(0, 13), { nome: 'Altri interessi', q: prima.slice(13).reduce((a, t) => a + t.q, 0), tinta: '#6B5264' }];
  });
  let dati = $derived(fatti(analisi.nel, giorni, analisi.ultimo, analisi.pronti ? nome : null));
  let fuori = $derived.by(() => {
    const nel = (l) => (l || []).filter((g) => g < analisi.periodo).length;
    return [[analisi.short, 'Short', 'Short'], [nel(analisi.dati?.pubblicita), 'pubblicità', 'pubblicità'], [nel(analisi.dati?.musica), 'brano di YouTube Music', 'brani di YouTube Music']].filter(([n]) => n).map((x) => conta(...x));
  });
  let piena = $derived(sala.miei.length > 0 || sala.seguiti.length > 0), nc = $derived(analisi.aggiunti.length + analisi.tolti.length), cose = $derived([analisi.cambiati.length && conta(analisi.cambiati.length, 'interesse', 'interessi'), nc && conta(nc, 'canale', 'canali')].filter(Boolean));
  const quando = $derived(analisi.dati ? dataTxt(analisi.dati.caricato) + ' ' + analisi.dati.caricato.slice(0, 4) : '');

  // gia: ce n'era un'altra. Da una regola si torna lì.
  let gia = false;
  $effect(() => { if (nuova) gia = !!analisi.c; });
  function caricata() { if (gia) sala.avverti('Analisi aggiornata.'); if (rotta.da === 'regole') return indietro(); nuova = false; if (rotta.id) { history.replaceState(null, '', '#/analisi'); rotta.id = ''; } }
  function salva() { const s = analisi.salva(); if (fine) return fine(s); sala.avverti('Salvato nella Sala.'); vai('regole'); }
  async function cancella() { sicuro.close(); await analisi.togli(); sala.avverti('Cronologia cancellata.'); if (fine) fine(null); else vai('regole'); }
</script>
{#if !analisi.letta}<div class="pagina"></div>
{:else if !analisi.c || nuova}
  <div class="pagina entra"><div class="stretta">
    <button class="link torna" onclick={() => { if (nuova && !rotta.id) nuova = false; else indietro(); }}><Icona nome="sinistra" lato={16} spesso={2.4} />Indietro</button>
    <h1>{analisi.c ? 'Carica una nuova analisi' : 'Guarda le tue abitudini'}</h1><p class="sotto">{analisi.c ? 'Prende il posto di quella del ' + quando + '. Regole, interessi e canali che hai scelto restano come sono.' : 'Dal file della tua cronologia capisci quando guardi, che cosa e quali canali tornano. Poi scegli tu.'}</p>
    <CaricaCronologia fatto={caricata} />
  </div></div>
{:else}
  <div class="pagina entra">
    <button class="link torna" onclick={() => fine ? fine(null) : vai('regole')}><Icona nome="sinistra" lato={16} spesso={2.4} />{fine ? 'Torna al benvenuto' : 'Regole'}</button>
    <div class="capo"><div><h1>Cosa guardi su YouTube</h1><p class="sotto">Dal file che hai scaricato da Google. Guarda le tue abitudini, poi decidi tu cosa portare nella Sala.</p>
        <div class="fila"><span>Ultimo caricamento: <strong>{quando}</strong></span><button class="link" onclick={() => { nuova = true; }}>Carica una nuova analisi</button><button class="link" onclick={() => { cancello = true; }}>Cancella la cronologia</button></div></div>
      <div class="periodo" role="group" aria-label="Periodo">{#each PERIODI as [k, n] (k)}{const si = $derived(siPuo(k, analisi.giorni))}<button aria-pressed={analisi.periodo === k} disabled={!si} title={si ? undefined : 'Il file comincia ' + analisi.giorni + ' giorni prima'} onclick={() => { analisi.periodo = k; }}>{n}</button>{/each}</div></div>

    <section><h2>Quando guardi</h2><p>Più è scuro, più video hai aperto a quell’ora. Quando crei o cambi una regola, la Sala ti mostra quanto cambierebbe.</p>
      <div class="carta quando"><Mappa q={mappa(analisi.nel)} /><dl>{#each dati as [k, v] (k)}<div><dt>{k}</dt><dd>{v}</dd></div>{/each}</dl></div>
      <p class="nota">{poco(analisi.video) ? 'Nel file ci sono solo ' + conta(analisi.video.length) + ' in ' + conta(analisi.giorni, 'giorno', 'giorni') + ': per ora l’analisi dice poco. ' : ''}{fuori.length ? 'Lasciati fuori ' + elenco(fuori) + '.' : ''}</p></section>

    <section><h2>Di cosa parlano</h2><p>Per ogni tema vedi quanti dei video che apri ne parlano, e scegli quanto ne vuoi nella Sala.</p>
      <div class="carta">
        {#if conti.fase === 'errore'}<div class="errore" role="alert">{PERCHE[conti.perche] || PERCHE.modello}<div><button class="tasto bianco" onclick={() => analisi.riconosci()}>Riprova</button></div></div>
        {:else if !analisi.pronti}
          <div role="status"><h3>{conti.fase === 'conta' ? 'Riconosco i temi: ' + conta(conti.fatti, '', '').trim() + ' di ' + conta(conti.tot, '', '').trim() : conti.fase === 'scarica' ? 'Preparo il riconoscimento' + (conti.scarico ? ': ' + conti.scarico + '%' : '') : 'Chiedo a YouTube di cosa parlano i video'}</h3>
            <div class="corsa"><i style:width="{conti.fase === 'conta' ? 100 * conti.fatti / conti.tot : 0}%"></i></div></div>
          <p class="nota">Può volerci qualche minuto. Parto dai video più recenti, e intanto puoi guardare il resto o cambiare pagina.</p>
        {:else}
          <div class="torte"><div><h3>Adesso guardi</h3><Torta fette={adesso} vuota="In questo periodo non hai aperto video." /></div><div><h3>Nella Sala vorresti</h3><Torta fette={vorresti} vuota="Hai rimosso tutti i temi." /></div></div>
          <h3>Quanto ti interessa ogni tema?</h3>
          <p class="nota spiega">Trascina più in alto i temi che ti interessano di più.<br>Clicca su un tema se non vuoi che la Sala ti suggerisca video di canali che non segui. Con un altro clic li riattivi.<br>Con × rimuovi il tema dai tuoi interessi. Potrai cambiare idea quando vuoi, da Impostazioni.</p>
          <Ripiani {temi} />
        {/if}
      </div></section>

    <CanaliVisti tema={(t) => ({ nome: nome(t), tinta: tinta(t) })} />
    <p class="nota fondo">Google dice quali video hai aperto e quando, non quanto ne hai visto: per questo qui si contano i video, non i minuti. L’elenco dei video resta in questo browser. In Supabase vanno solo le scelte che salvi. In un altro browser, o nell’app, si carica di nuovo il file.</p>
    <div class="salva"><strong aria-live="polite">{cose.length ? (piena ? 'Da salvare: ' : 'Hai scelto ') + elenco(cose) : piena ? 'Niente da salvare' : 'Scegli almeno un interesse o un canale'}</strong><button class="tasto forte" disabled={!cose.length} onclick={() => { riepilogo = true; }}>Salva nella Sala</button></div>
  </div>
  {#if riepilogo}<Riepilogo {nome} {salva} chiudi={() => { riepilogo = false; }} />{/if}
  {#if cancello}<dialog bind:this={sicuro} aria-labelledby="titolo-cancella" onclose={() => { cancello = false; }}><div class="conferma"><h2 id="titolo-cancella">Cancello la cronologia?</h2><p>Sparisce da questo browser, con l’analisi e la previsione nelle regole. Interessi, canali e regole che hai salvato restano. Il file che hai scaricato da Google non viene toccato.</p><div class="fila"><button class="tasto forte" onclick={cancella}>Cancella</button><button class="tasto" onclick={() => sicuro.close()}>Torna indietro</button></div></div></dialog>{/if}
{/if}
<style>
  .stretta { max-width: 560px; }
  .torna { display: inline-flex; align-items: center; gap: 6px; text-decoration: none; }
  .sotto { margin-top: 8px; max-width: 60ch; color: var(--tenue); }
  .stretta .sotto { margin-bottom: 24px; }
  .capo { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px 24px; }
  .capo > div:first-child { flex: 1 1 520px; }
  .capo .fila { gap: 0 14px; margin-top: 4px; color: var(--tenue); }
  .periodo { flex: none; display: flex; border: 1px solid var(--bordo); border-radius: 10px; overflow: hidden; background: #fff; }
  .periodo button { min-height: 44px; padding: 0 14px; font-weight: 600; }
  .periodo button:disabled { opacity: .45; cursor: not-allowed; }
  .periodo [aria-pressed=true] { background: var(--prugna3); color: #fff; }
  .pagina :global(section) { margin-top: 44px; }
  h2 { font-size: 24px; }
  h3 { font-size: 18px; line-height: 1.25; }
  section > p { margin: 6px 0 18px; max-width: 68ch; color: var(--tenue); }
  section > .nota { margin: 12px 0 0; font-size: 14px; color: var(--tenue2); }
  .carta { border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1px #DCC9D6; padding: 20px; }
  .quando { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr); gap: 28px; }
  dl { display: flex; flex-direction: column; justify-content: space-between; margin: 0; }
  dl div { border-top: 1px solid var(--riga); padding: 11px 0; }
  dl div:first-child { border: 0; padding-top: 0; }
  dt { font-size: 15px; color: var(--tenue); }
  dd { margin: 1px 0 0; font: 700 19px/1.25 var(--titoli); }
  .corsa { height: 10px; margin: 12px 0; border-radius: 5px; background: #E3D2DD; overflow: hidden; }
  .corsa i { display: block; height: 100%; background: var(--prugna3); transition: width .3s linear; }
  .errore { font-weight: 400; }
  .bianco { margin-top: 10px; background: #fff; }
  .torte { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; margin-bottom: 26px; }
  .torte h3 { margin-bottom: 6px; text-align: center; }
  .spiega { margin: 4px 0 16px; max-width: 92ch; }
  .fondo { margin: 28px 0; max-width: 75ch; }
  .salva { position: sticky; bottom: 0; z-index: 4; display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; margin: 0 calc(-1 * var(--lato)) -48px; border-image: linear-gradient(#DCC9D6 1px, #fff 1px) fill 0 / 0 / 0 100vw; padding: 12px var(--lato); }   /* bianca fino al bordo della finestra */
  .salva strong { font-weight: 600; }
  .conferma { padding: 24px; }
  .conferma p { margin-top: 8px; }
  .conferma .fila { margin-top: 18px; }
  @media (max-width: 900px) { .quando, .torte { grid-template-columns: minmax(0, 1fr); } }
</style>
