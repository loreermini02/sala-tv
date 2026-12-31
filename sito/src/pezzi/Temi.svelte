<script>
  // Gli interessi, tutti qui: quanto conta ogni tema e, se c'è la cronologia, quanto se ne guarda e quali canali ne parlano.
  // Sta nella pagina Interessi. Nella guida se ne vede una parte per volta ("solo": temi o canali) e a salvare pensa lei.
  import { analisi } from '../lib/analisi.svelte.js';
  import { ENTRA, VALE, perTema } from '../lib/abitudini.js';
  import { sala } from '../lib/sala.svelte.js';
  import { DETTI } from '../lib/rete.js';
  import { fuoriPosto, parteVoluta } from '../lib/uso.js';
  import { conta, elenco } from '../lib/testi.js';
  import CanaliVisti from './CanaliVisti.svelte';
  import Icona from './Icona.svelte';
  import Riepilogo from './Riepilogo.svelte';
  import Ripiani from './Ripiani.svelte';
  import Torta, { parte } from './Torta.svelte';
  import TuttiTemi from './TuttiTemi.svelte';
  let { solo = '' } = $props();
  const TINTE = ['#3A0F2E', '#7E2C66', '#A34A31', '#4B3A78', '#8A4B7A', '#5F4A57', '#96436B', '#6B3A1F', '#54406B', '#74304A', '#40506B', '#7A5C2E', '#2F5D50', '#2E5C8A', '#6B7030', '#B0567A'], FETTE = 12;
  const PERCHE = { ...DETTI, ytFinite: 'Per oggi le domande a YouTube sono finite. Riapri questa pagina domani: riparto da dove ero.', modello: 'Il riconoscimento si è fermato. Quello che ho già capito resta.' };
  let riepilogo = $state(false), scelgo = $state(false);
  $effect(() => { if (analisi.letta && sala.temi.length && analisi.conti.fase === 'chiede') analisi.riconosci(); });

  let conti = $derived(analisi.conti);
  const nome = (t) => sala.temaDi.get(t)?.nome || t;
  // Due misure che non si sommano: i video finiti nella Sala, che si aggiorna da sola, e quelli aperti su YouTube prima, fermi alla data del file.
  // Quella della Sala è la principale appena ci sono abbastanza video; nella guida si parte da YouTube.
  let nellaSala = $derived(!solo && sala.uso.basta), youtube = $derived(analisi.pronti), quoteSala = $derived(new Map(sala.uso.quote));
  // Prima i temi più guardati, così nelle torte i colori vicini sono diversi; poi gli altri della lista.
  let tinte = $derived(new Map([...new Set([...perTema(analisi.video).map(([t]) => t), ...sala.uso.quote.map(([t]) => t), ...sala.temi.map((t) => t.id)])].map((t, i) => [t, TINTE[i % TINTE.length]]))), tinta = (t) => tinte.get(t) || '#6B5264';
  // I temi sotto l'1% non contano nelle percentuali, tranne quelli già nella Sala.
  let nel = $derived(analisi.neiTemi(analisi.nel).filter((v) => !analisi.temi.piccoli.has(v.tema) || v.tema in analisi.ripiani)), quote = $derived(perTema(nel)), quota = $derived(new Map(quote));
  const quanto = (t) => { const y = quota.get(t), v = quoteSala.get(t); return !nellaSala ? !youtube ? '' : y ? parte(y) : analisi.temi.quota.has(t) ? 'non in questo periodo' : 'quasi mai' : (v ? parte(v) : '0%') + (youtube ? ', prima ' + (y ? parte(y) : '0%') : ''); };
  let temi = $derived(Object.keys(analisi.ripiani).map((t) => ({ id: t, nome: nome(t), q: quota.get(t) || 0, s: quoteSala.get(t) || 0, dice: quanto(t), tinta: tinta(t) })).sort((a, b) => (nellaSala ? b.s - a.s : 0) || b.q - a.q));
  // "Altri temi" raccoglie quelli che non stanno sui ripiani, quelli che nella torta non ci starebbero e, per la Sala, quelli visti una volta sola.
  function fette(l, tengo) {
    const grandi = l.filter(tengo).slice(0, FETTE), altri = l.filter((t) => !grandi.includes(t)), somma = (x) => x.reduce((a, t) => a + t.q, 0);
    return [...grandi, { nome: 'Altri temi', q: somma(altri), tinta: '#6B5264', dentro: altri }, { nome: 'Tema incerto', q: 1 - somma(l), tinta: '#C4B4BE' }].filter((f) => f.q > .004);
  }
  // A sinistra quello che si guardava su YouTube; senza cronologia, quello che si guarda nella Sala.
  let guardi = $derived(!youtube ? fette(sala.uso.quote.map(([t, q]) => ({ id: t, nome: nome(t), q, tinta: tinta(t) })), (t) => t.q >= .05)
    : fette(temi.filter((t) => t.q).sort((a, b) => b.q - a.q), (t) => (analisi.temi.quota.get(t.id) || 0) >= ENTRA || analisi.ripiani[t.id] in VALE));
  // A destra quello che si vorrebbe, dai ripiani, a confronto con quello che si guarda adesso nella Sala.
  let vorresti = $derived.by(() => {
    const voluta = parteVoluta(analisi.ripiani, sala.forzeDi), con = (f, l) => nellaSala ? { ...f, ora: l.reduce((a, t) => a + t.s, 0) } : f;
    const f = temi.filter((t) => voluta.has(t.id)).map((t) => con({ ...t, q: voluta.get(t.id) }, [t])).sort((a, b) => b.q - a.q);
    if (f.length <= 14) return f;
    const prima = [...f.filter((t) => analisi.inSala(t.id)), ...f.filter((t) => !analisi.inSala(t.id))], altri = prima.slice(13);   // quelli già nella Sala restano visibili
    return [...prima.slice(0, 13), con({ nome: 'Altri interessi', q: altri.reduce((a, t) => a + t.q, 0), tinta: '#6B5264' }, altri)];
  });
  let segni = $derived(nellaSala ? new Map([...fuoriPosto(analisi.ripiani, sala.uso, sala.forzeDi, sala.daQuando)].filter(([t]) => !analisi.zitto(t))) : new Map());
  let piena = $derived(sala.miei.length > 0 || sala.seguiti.length > 0), nc = $derived(analisi.aggiunti.length + analisi.tolti.length), cose = $derived([analisi.cambiati.length && conta(analisi.cambiati.length, 'interesse', 'interessi'), nc && conta(nc, 'canale', 'canali')].filter(Boolean));
  function salva() { analisi.salva(); sala.avverti('Salvato nella Sala.'); }
</script>
{#snippet torte()}
  <div class="torte"><div><h3>{youtube ? 'Prima, su YouTube' : 'Adesso, nella Sala'}</h3><p class="nota sola">{youtube ? 'Quello che guardavi' : 'Quello che guardi'}</p><Torta fette={guardi} vuota="In questo periodo non hai aperto video." />{#if youtube}<p class="nota sola">Contano solo i canali a cui torni, non quelli aperti una volta ogni tanto.</p>{/if}</div>
    <div><h3>Quello che vorresti</h3>{#if nellaSala}<p class="nota sola legenda"><span><i class="chiaro"></i>Quanto vorresti, dai ripiani</span><span><i></i>Quanto guardi ora nella Sala</span></p>{:else}<p class="nota sola">Dai ripiani qui sotto</p>{/if}<Torta fette={vorresti} vuota="Hai rimosso tutti i temi." /></div></div>
{/snippet}
{#snippet ripiani()}
  <div class="testa"><h3>Quanto ti interessa ogni tema?</h3><button class="tasto" onclick={() => { scelgo = true; }}><Icona nome="piu" lato={18} spesso={2.4} />Aggiungi un tema</button></div>
  <p class="nota spiega">Trascina più in alto i temi che ti interessano di più.<br>Clicca su un tema se non vuoi che la Sala ti suggerisca video di canali che non segui. Con un altro clic li riattivi.<br>Con × rimuovi il tema dai tuoi interessi.{nellaSala ? ' Accanto a ogni tema c’è la sua parte dei video che finisci nella Sala' + (youtube ? ', e «prima» quella dei video che aprivi su YouTube.' : '.') : ''}{solo ? ' Potrai cambiare idea quando vuoi, da Interessi.' : ''}</p>
  <Ripiani {temi} {segni} />
{/snippet}
{#if solo !== 'canali'}<section>
  <div class="carta">
    {#if !analisi.c}{#if nellaSala}{@render torte()}{/if}{@render ripiani()}
    {:else if analisi.pronti}
      {@render torte()}
      {@render ripiani()}
    {:else}
      {#if conti.fase === 'errore'}<div class="errore" role="alert">{PERCHE[conti.perche] || PERCHE.modello}<div><button class="tasto bianco" onclick={() => analisi.riconosci()}>Riprova</button></div></div>
      {:else}
        <div role="status"><h3>{conti.fase === 'conta' ? 'Riconosco i temi: ' + conta(conti.fatti, '', '').trim() + ' di ' + conta(conti.tot, '', '').trim() : conti.fase === 'scarica' ? 'Preparo il riconoscimento' + (conti.scarico ? ': ' + conti.scarico + '%' : '') : 'Chiedo a YouTube di cosa parlano i video'}</h3>
          <div class="corsa"><i style:width="{conti.fase === 'conta' ? 100 * conti.fatti / conti.tot : 0}%"></i></div></div>
        <p class="nota">Può volerci qualche minuto. Parto dai video più recenti, e intanto puoi guardare il resto o cambiare pagina.</p>
      {/if}
      <div class="intanto">{@render ripiani()}</div>
    {/if}
  </div></section>{/if}

{#if analisi.c && solo !== 'temi'}
  <CanaliVisti tema={(t) => ({ nome: nome(t), tinta: tinta(t) })} />
  <p class="nota fondo">Google dice quali video hai aperto e quando, non quanto ne hai visto: per questo qui si contano i video, non i minuti. L’elenco dei video resta in questo browser. In Supabase vanno solo le scelte che salvi. In un altro browser, o nell’app, si carica di nuovo il file.</p>
{/if}
{#if !solo && cose.length}<div class="salva"><strong aria-live="polite">{piena ? 'Da salvare: ' : 'Hai scelto '}{elenco(cose)}</strong><button class="tasto forte" onclick={() => { riepilogo = true; }}>Salva nella Sala</button>{#if analisi.toccato}<button class="link" onclick={() => analisi.dimentica()}>Annulla le modifiche</button>{/if}</div>{/if}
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
  .torte { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; margin-bottom: 26px; }
  .torte h3 { margin-bottom: 6px; text-align: center; }
  .legenda { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 18px; }
  .legenda span { display: flex; align-items: center; gap: 7px; }
  .legenda i { width: 14px; height: 14px; border-radius: 4px; background: var(--prugna3); }
  .legenda .chiaro { background: color-mix(in srgb, var(--prugna3) 22%, #fff); }
  .sola { margin-bottom: 6px; text-align: center; }
  .testa { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; }
  .spiega { margin: 4px 0 16px; max-width: 92ch; }
  .fondo { margin: 28px 0; max-width: 75ch; }
  .salva { position: sticky; bottom: 0; z-index: 4; display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; margin: 28px calc(-1 * var(--lato)) -48px; border-image: linear-gradient(#DCC9D6 1px, #fff 1px) fill 0 / 0 / 0 100vw; padding: 12px var(--lato); }   /* bianca fino al bordo della finestra */
  .salva strong { font-weight: 600; }
  @media (max-width: 900px) { .torte { grid-template-columns: minmax(0, 1fr); } }
</style>
