<script>
  // Gli interessi: quanto conta ogni tema e, se c'è la cronologia, quanto se ne guarda. Sta nella pagina Interessi; nella guida ("solo": temi) a salvare pensa lei.
  // Con "solo": canali, i canali che si guardano su YouTube, coi colori degli stessi temi: nella guida e in Canali. nuovi: si comincia da quelli che non si seguono.
  import { tick } from 'svelte';
  import { analisi } from '../lib/analisi.svelte.js';
  import { ENTRA, dentro, perTema } from '../lib/abitudini.js';
  import { sala } from '../lib/sala.svelte.js';
  import { DETTI } from '../lib/rete.js';
  import { GRIGIO, sfumature } from '../lib/colori.js';
  import { DA, fuoriPosto, parteVoluta } from '../lib/uso.js';
  import { conta } from '../lib/testi.js';
  import CanaliVisti from './CanaliVisti.svelte';
  import Icona from './Icona.svelte';
  import Lampada from './Lampada.svelte';
  import ListaTemi from './ListaTemi.svelte';
  import Riepilogo from './Riepilogo.svelte';
  import Ripiani from './Ripiani.svelte';
  import Torte from './Torte.svelte';
  import TuttiTemi from './TuttiTemi.svelte';
  let { solo = '', nuovi = false } = $props();
  const PERCHE = { ...DETTI, ytFinite: 'Per oggi le richieste a YouTube sono finite. Riapri questa pagina domani: riprendo da dove ero.', modello: 'Il riconoscimento dei temi si è fermato. I video già riconosciuti restano: premi Riprova per continuare.' };
  let riepilogo = $state(false), scelgo = $state(false);
  $effect(() => { if (analisi.letta && sala.temi.length && analisi.conti.fase === 'chiede') analisi.riconosci(); });

  let conti = $derived(analisi.conti);
  const nome = (t) => sala.temaDi.get(t)?.nome || t;
  // Due misure che non si sommano: i video finiti nella Sala, che si aggiorna da sola, e quelli aperti su YouTube prima, fermi alla data del file.
  // Quella della Sala è la principale appena ci sono abbastanza video; nella guida si parte da YouTube.
  let nellaSala = $derived(!solo && sala.uso.basta), youtube = $derived(analisi.pronti), quoteSala = $derived(new Map(sala.uso.quote));
  // L'ordine dei temi viene da quanto si guardano in tutto l'anno e nella Sala, così cambiando periodo o spostandoli sui ripiani non saltano e non cambiano colore.
  let anno = $derived(new Map(perTema(analisi.video))), ordine = $derived.by(() => {
    const p = (t) => (anno.get(t.id) || 0) + (quoteSala.get(t.id) || 0);
    return sala.temi.filter((t) => p(t) || t.id in analisi.ripiani).sort((a, b) => p(b) - p(a));
  });
  let tinte = $derived(sfumature(ordine)); const tinta = (t) => tinte.get(t) || GRIGIO;
  // I temi sotto l'1% non contano nelle percentuali, tranne quelli già nella Sala.
  let nel = $derived(analisi.neiTemi(analisi.nel).filter((v) => !analisi.temi.piccoli.has(v.tema) || v.tema in analisi.ripiani)), quote = $derived(perTema(nel)), quota = $derived(new Map(quote));
  // q: quanto si guardava su YouTube, s: quanto si guarda nella Sala.
  let temi = $derived(Object.keys(analisi.ripiani).map((t) => ({ id: t, nome: nome(t), q: quota.get(t) || 0, s: quoteSala.get(t) || 0, tinta: tinta(t) })).sort((a, b) => (nellaSala ? b.s - a.s : 0) || b.q - a.q));
  // Le torte: prima su YouTube, adesso nella Sala, e quello che si vorrebbe dai ripiani.
  // Su YouTube i temi sotto il 3% si sommano in «Altri temi», come il ripiano; restano comunque i primi quattro. Nella Sala e in quello che si vorrebbe ci sono tutti.
  let piccoli = $derived(new Set(quote.slice(4).filter(([, q]) => q < ENTRA).map(([t]) => t)));
  let voluta = $derived(parteVoluta(analisi.ripiani, sala.forzeDi)), torte = $derived([youtube && { id: 'youtube', titolo: 'Prima, su YouTube', corto: 'YouTube', dove: 'su YouTube', dentro: conta(nel.length, 'video', 'video'), sotto: 'Solo i canali che apri spesso', quote: quota, piccoli, vuota: 'In questo periodo non hai aperto video.' },
    nellaSala && { id: 'sala', titolo: 'Adesso, nella Sala', corto: 'Sala', dove: 'nella Sala', dentro: conta(sala.uso.finiti, 'video', 'video'), sotto: 'Negli ultimi ' + DA + ' giorni', quote: quoteSala },
    { id: 'vorresti', titolo: 'Quello che vorresti', corto: 'Vorresti', dove: 'di quello che vorresti', dentro: conta(voluta.size, 'interesse', 'interessi'), sotto: 'In base alle scelte qui sotto', quote: voluta, vuota: inizio ? 'Non hai ancora scelto nessun tema.' : 'Hai rimosso tutti i temi.' }].filter(Boolean));
  let segni = $derived(nellaSala ? new Map([...fuoriPosto(analisi.ripiani, sala.uso, sala.forzeDi, sala.daQuando)].filter(([t]) => !analisi.zitto(t))) : new Map());
  let piena = $derived(sala.miei.length > 0 || sala.seguiti.length > 0), cose = $derived(analisi.cambiati.length);
  // Senza cronologia e senza nessun interesse i ripiani sarebbero vuoti: al loro posto c'è l'elenco dei temi, finché non si salva o si chiede di ordinarli.
  let ordino = $state(false), scelti = $derived(Object.keys(analisi.ripiani).length), inizio = $derived(!solo && !analisi.c && !sala.miei.length && !(ordino && scelti));
  $effect(() => { if (!scelti) ordino = false; });
  let casa = $state();
  function ordina() { ordino = true; tick().then(() => casa?.scrollIntoView({ block: 'start' })); }
  const ha = (t) => dentro(analisi.ripiani[t]), premi = (t) => ha(t) ? analisi.sposta(t, 'rimossi') : analisi.aggiungi(t);
  function salva() { analisi.salva({ canali: false }); sala.avverti('Salvato nella Sala.'); }
</script>
{#snippet ripiani()}{#if inizio}
  <div class="testa"><h3>Che cosa ti interessa?</h3></div>
  <p class="nota spiega">Premi i temi che ti interessano: partono da Auto, e la Sala impara quanto contano da quello che finisci. Se vuoi, poi li ordini tu.</p>
  <ListaTemi {ha} {premi} />{:else}
  <div class="testa"><h3>Quanto ti interessa ogni tema?</h3><button class="tasto" onclick={() => { scelgo = true; }}><Icona nome="piu" lato={18} spesso={2.4} />Aggiungi un tema</button></div>
  <p class="nota spiega">Trascina più in alto i temi che ti interessano di più, con × li rimuovi.{solo ? ' Potrai cambiare idea quando vuoi, da Interessi.' : ''}</p>
  <div class="nota chiave"><span><Lampada />Suggeriti accesi: ti arrivano anche video di canali che non segui</span><span><Lampada spenta />Suggeriti spenti: solo dai canali che segui</span><span>Premi la lampadina per cambiare</span></div>
  <Ripiani {temi} {segni} />{/if}
{/snippet}
{#if solo !== 'canali'}<section bind:this={casa}>
  <div class="carta">
    {#if !analisi.c}{#if nellaSala}<Torte {torte} temi={ordine} {tinta} />{/if}{@render ripiani()}
    {:else if analisi.pronti}
      <Torte {torte} temi={ordine} {tinta} />
      {@render ripiani()}
    {:else}
      {#if conti.fase === 'errore'}<div class="errore" role="alert">{PERCHE[conti.perche] || PERCHE.modello}<div><button class="tasto bianco" onclick={() => analisi.riconosci()}>Riprova</button></div></div>
      {:else}
        <div role="status"><h3>{conti.fase === 'conta' ? 'Riconosco i temi: ' + conta(conti.fatti, '', '').trim() + ' di ' + conta(conti.tot, '', '').trim() : conti.fase === 'scarica' ? 'Scarico il modello che riconosce i temi' + (conti.scarico ? ': ' + conti.scarico + '%' : '') : 'Chiedo a YouTube di cosa parlano i video'}</h3>
          <div class="corsa"><i style:width="{conti.fase === 'conta' ? 100 * conti.fatti / conti.tot : 0}%"></i></div></div>
        <p class="nota">Può volerci qualche minuto. Parto dai video più recenti, e intanto puoi guardare il resto o cambiare pagina.</p>
      {/if}
      <div class="intanto">{@render ripiani()}</div>
    {/if}
  </div></section>{/if}

{#if analisi.c && solo !== 'temi'}
  {#if solo}<CanaliVisti {nuovi} tema={(t) => ({ nome: nome(t), tinta: tinta(t) })} />{/if}
  <p class="nota fondo">Google dice quali video hai aperto, non quanto ne hai visto: per questo conto i video e non i minuti. L’elenco resta solo in questo browser, quindi in un altro va caricato di nuovo; in Supabase salvo solo le tue scelte.</p>
{/if}
{#if !solo && cose}<div class="salva"><strong aria-live="polite">{piena ? 'Da salvare: ' : 'Hai scelto '}{conta(cose, 'interesse', 'interessi')}</strong><button class="tasto forte" onclick={() => { riepilogo = true; }}>Salva nella Sala</button>{#if inizio}<button class="tasto" onclick={ordina}>Scegli quanto contano</button>{/if}{#if analisi.toccato}<button class="link" onclick={() => analisi.dimentica()}>Annulla le modifiche</button>{/if}</div>{/if}
{#if riepilogo}<Riepilogo {nome} {salva} chiudi={() => { riepilogo = false; }} />{/if}
{#if scelgo}<TuttiTemi chiudi={() => { scelgo = false; }} />{/if}
<style>
  h3 { font-size: 18px; line-height: 1.25; }
  .carta { border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1px #DCC9D6; padding: 20px; }
  .corsa { height: 10px; margin: 12px 0; border-radius: 5px; background: #E3D2DD; overflow: hidden; }
  .corsa i { display: block; height: 100%; background: var(--prugna3); transition: width .3s linear; }
  .errore { font-weight: 400; }
  .bianco { margin-top: 10px; background: #fff; }
  .intanto { margin-top: 26px; }
  .testa { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; }
  .spiega { margin: 2px 0 8px; }
  .chiave { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 22px; margin-bottom: 16px; }
  .chiave span { display: flex; align-items: center; gap: 8px; }
  .fondo { margin: 28px 0; max-width: 75ch; }
  .salva { position: sticky; bottom: 0; z-index: 4; display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; margin: 28px calc(-1 * var(--lato)) -48px; border-image: linear-gradient(#DCC9D6 1px, #fff 1px) fill 0 / 0 / 0 100vw; padding: 12px var(--lato); }   /* bianca fino al bordo della finestra */
  .salva strong { font-weight: 600; }
</style>
