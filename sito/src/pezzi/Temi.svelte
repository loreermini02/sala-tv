<script>
  // Gli interessi, tutti qui: quanto conta ogni tema e, se c'è la cronologia, quanto se ne guarda e quali canali ne parlano.
  // Sta nella pagina Interessi e, nel primo avvio, dentro l'analisi: lì "fine" dice dove andare dopo.
  import { analisi } from '../lib/analisi.svelte.js';
  import { ENTRA, VALE, perTema } from '../lib/abitudini.js';
  import { sala } from '../lib/sala.svelte.js';
  import { DETTI } from '../lib/rete.js';
  import { conta, elenco } from '../lib/testi.js';
  import CanaliVisti from './CanaliVisti.svelte';
  import Icona from './Icona.svelte';
  import Riepilogo from './Riepilogo.svelte';
  import Ripiani from './Ripiani.svelte';
  import Torta from './Torta.svelte';
  import TuttiTemi from './TuttiTemi.svelte';
  let { fine = null } = $props();
  const TINTE = ['#3A0F2E', '#7E2C66', '#A34A31', '#4B3A78', '#8A4B7A', '#5F4A57', '#96436B', '#6B3A1F', '#54406B', '#74304A', '#40506B', '#7A5C2E', '#2F5D50', '#2E5C8A', '#6B7030', '#B0567A'], FETTE = 12;
  const PERCHE = { ...DETTI, ytFinite: 'Per oggi le domande a YouTube sono finite. Riapri questa pagina domani: riparto da dove ero.', modello: 'Il riconoscimento si è fermato. Quello che ho già capito resta.' };
  let riepilogo = $state(false), scelgo = $state(false);
  $effect(() => { if (analisi.letta && sala.temi.length && analisi.conti.fase === 'chiede') analisi.riconosci(); });

  let conti = $derived(analisi.conti);
  const nome = (t) => sala.temaDi.get(t)?.nome || t;
  // Prima i temi più guardati, così nelle torte i colori vicini sono diversi; poi gli altri della lista.
  let tinte = $derived(new Map([...new Set([...perTema(analisi.video).map(([t]) => t), ...sala.temi.map((t) => t.id)])].map((t, i) => [t, TINTE[i % TINTE.length]]))), tinta = (t) => tinte.get(t) || '#6B5264';
  // I temi sotto l'1% non contano nelle percentuali, tranne quelli già nella Sala.
  let nel = $derived(analisi.neiTemi(analisi.nel).filter((v) => !analisi.temi.piccoli.has(v.tema) || v.tema in analisi.ripiani)), quote = $derived(perTema(nel)), quota = $derived(new Map(quote));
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
  let piena = $derived(sala.miei.length > 0 || sala.seguiti.length > 0), nc = $derived(analisi.aggiunti.length + analisi.tolti.length), cose = $derived([analisi.cambiati.length && conta(analisi.cambiati.length, 'interesse', 'interessi'), nc && conta(nc, 'canale', 'canali')].filter(Boolean));
  function salva() { const s = analisi.salva(); if (fine) return fine(s); sala.avverti('Salvato nella Sala.'); }
</script>
{#snippet ripiani()}
  <div class="testa"><h3>Quanto ti interessa ogni tema?</h3>{#if !fine}<button class="tasto" onclick={() => { scelgo = true; }}><Icona nome="piu" lato={18} spesso={2.4} />Aggiungi un tema</button>{/if}</div>
  <p class="nota spiega">Trascina più in alto i temi che ti interessano di più.<br>Clicca su un tema se non vuoi che la Sala ti suggerisca video di canali che non segui. Con un altro clic li riattivi.<br>Con × rimuovi il tema dai tuoi interessi.{fine ? ' Potrai cambiare idea quando vuoi, da Interessi.' : ''}</p>
  <Ripiani {temi} />
{/snippet}
<section>{#if fine}<h2>Di cosa parlano</h2><p>Per ogni tema vedi quanti dei video che apri ne parlano, e scegli quanto ne vuoi nella Sala. Contano solo i canali a cui torni, non quelli aperti una volta ogni tanto.</p>{/if}
  <div class="carta">
    {#if !analisi.c}{@render ripiani()}
    {:else if analisi.pronti}
      <div class="torte"><div><h3>Adesso guardi</h3><Torta fette={adesso} vuota="In questo periodo non hai aperto video." /></div><div><h3>Nella Sala vorresti</h3><Torta fette={vorresti} vuota="Hai rimosso tutti i temi." /></div></div>
      {@render ripiani()}
    {:else}
      {#if conti.fase === 'errore'}<div class="errore" role="alert">{PERCHE[conti.perche] || PERCHE.modello}<div><button class="tasto bianco" onclick={() => analisi.riconosci()}>Riprova</button></div></div>
      {:else}
        <div role="status"><h3>{conti.fase === 'conta' ? 'Riconosco i temi: ' + conta(conti.fatti, '', '').trim() + ' di ' + conta(conti.tot, '', '').trim() : conti.fase === 'scarica' ? 'Preparo il riconoscimento' + (conti.scarico ? ': ' + conti.scarico + '%' : '') : 'Chiedo a YouTube di cosa parlano i video'}</h3>
          <div class="corsa"><i style:width="{conti.fase === 'conta' ? 100 * conti.fatti / conti.tot : 0}%"></i></div></div>
        <p class="nota">Può volerci qualche minuto. Parto dai video più recenti, e intanto puoi guardare il resto o cambiare pagina.</p>
      {/if}
      {#if !fine}<div class="intanto">{@render ripiani()}</div>{/if}
    {/if}
  </div></section>

{#if analisi.c}
  <CanaliVisti tema={(t) => ({ nome: nome(t), tinta: tinta(t) })} />
  <p class="nota fondo">Google dice quali video hai aperto e quando, non quanto ne hai visto: per questo qui si contano i video, non i minuti. L’elenco dei video resta in questo browser. In Supabase vanno solo le scelte che salvi. In un altro browser, o nell’app, si carica di nuovo il file.</p>
{/if}
{#if fine || cose.length}<div class="salva"><strong aria-live="polite">{cose.length ? (piena ? 'Da salvare: ' : 'Hai scelto ') + elenco(cose) : piena ? 'Niente da salvare' : 'Scegli almeno un interesse o un canale'}</strong><button class="tasto forte" disabled={!cose.length} onclick={() => { riepilogo = true; }}>Salva nella Sala</button>{#if !fine && analisi.toccato}<button class="link" onclick={() => analisi.dimentica()}>Annulla le modifiche</button>{/if}</div>{/if}
{#if riepilogo}<Riepilogo {nome} {salva} chiudi={() => { riepilogo = false; }} />{/if}
{#if scelgo}<TuttiTemi chiudi={() => { scelgo = false; }} />{/if}
<style>
  h2 { font-size: 24px; }
  h3 { font-size: 18px; line-height: 1.25; }
  section > p { margin: 6px 0 18px; max-width: 68ch; color: var(--tenue); }
  .carta { border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1px #DCC9D6; padding: 20px; }
  .corsa { height: 10px; margin: 12px 0; border-radius: 5px; background: #E3D2DD; overflow: hidden; }
  .corsa i { display: block; height: 100%; background: var(--prugna3); transition: width .3s linear; }
  .errore { font-weight: 400; }
  .bianco { margin-top: 10px; background: #fff; }
  .intanto { margin-top: 26px; }
  .torte { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; margin-bottom: 26px; }
  .torte h3 { margin-bottom: 6px; text-align: center; }
  .testa { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; }
  .spiega { margin: 4px 0 16px; max-width: 92ch; }
  .fondo { margin: 28px 0; max-width: 75ch; }
  .salva { position: sticky; bottom: 0; z-index: 4; display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; margin: 28px calc(-1 * var(--lato)) -48px; border-image: linear-gradient(#DCC9D6 1px, #fff 1px) fill 0 / 0 / 0 100vw; padding: 12px var(--lato); }   /* bianca fino al bordo della finestra */
  .salva strong { font-weight: 600; }
  @media (max-width: 900px) { .torte { grid-template-columns: minmax(0, 1fr); } }
</style>
