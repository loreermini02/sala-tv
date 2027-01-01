<script module>
  // Fuori dalla pagina, così tornando da un video si ritrova tutto com'era.
  export const stato = $state({ q: '', filtro: 'tutti', ora: 0, riprendi: 3 });
  let accanto = $derived(sala.riprendi.length > 0 || !!sala.domanda);   // la colonna di destra
</script>
<script>
  import { sala } from '../lib/sala.svelte.js';
  import Segnalibro from '../pezzi/Segnalibro.svelte';
  import { vai, palco } from '../lib/rotta.svelte.js';
  import { piano, quando, ora, conta, elenco, minuto, videoDa, eCanale } from '../lib/testi.js';
  import { fuori, aggiungi as metti } from '../lib/fuori.svelte.js';
  import { apre } from '../lib/moto.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { motivo } from '../lib/conti.js';
  import Extra from '../pezzi/Extra.svelte';
  import Icona from '../pezzi/Icona.svelte';
  import Domanda from '../pezzi/Domanda.svelte';
  import Copertina from '../pezzi/Copertina.svelte';
  import Griglia from '../pezzi/Griglia.svelte';
  import Promemoria from '../pezzi/Promemoria.svelte';
  import Fuori from '../pezzi/Fuori.svelte';
  import Scelta from '../pezzi/Scelta.svelte';
  import Logo from '../pezzi/Logo.svelte';

  let parole = $derived(piano(stato.q).split(/\s+/).filter(Boolean)), cercando = $derived(parole.length > 0);
  $effect(() => { palco.cerca = cercando; return () => { palco.cerca = false; }; });
  // Un filtro per ogni interesse acceso che ha davvero dei video: la Sala lo ritiene presente se vale almeno 30%.
  let filtri = $derived(sala.accesi.map((i) => ({ id: i.tema, nome: sala.temaDi.get(i.tema)?.nome, n: sala.home.filter((v) => v.temi?.[i.tema] >= 30).length })).filter((f) => f.n).sort((a, b) => b.n - a.n));
  // Quando una regola è fuori tempo, i canali delle altre possono essere ancora aperti. E con il tempo contato, cosa si riesce a finire.
  let k = $derived(tempo.k), aperti = $derived(k.piu || k.generale.chiusa ? sala.daiCanali.filter((v) => tempo.aperto(v)) : sala.daiCanali);
  let contato = $derived(k.righe.some(({ c }) => c && !c.chiusa && c.puoi > 0 && c.puoi < Infinity)), inTempo = $derived(contato ? aperti.filter((v) => v.durata && Math.ceil((v.durata - (v.vista?.punto || 0)) / 60) <= tempo.di(v).puoi) : []);
  let tempi = $derived([...(aperti.length && aperti.length < sala.home.length ? [{ id: 'aperti', nome: 'Guardabili ora', lista: aperti }] : []), ...(contato ? [{ id: 'tempo', nome: 'Finisci in tempo', lista: inTempo }] : [])]);
  let sipario = $derived(k.generale.chiusa && !k.altreAperte);
  let filtro = $derived(tempi.some((f) => f.id === stato.filtro) || filtri.some((f) => f.id === stato.filtro) ? stato.filtro : 'tutti');
  // Scrivendo si cerca nella Sala. Con Invio anche su YouTube: quello che non è nella Sala sta sotto, a parte.
  let cercato = $derived(cercando && fuori.vale(stato.q));
  const trova = (testo, id) => cercato ? fuori.prima.has(id) && (fuori.miei.has(id) || parole.every((p) => testo.includes(p))) : parole.every((p) => testo.includes(p));
  let canali = $derived(cercando ? sala.seguiti.filter((c) => trova(piano(c.nome + ' ' + (c.indirizzo || '')), c.id)) : []), tuttiCanali = $derived((stato.q, false));
  let quanti = $derived(canali.length ? Object.groupBy(sala.schede, (v) => v.canale) : {});
  function cerca(e) {
    e?.preventDefault();
    const q = stato.q.trim();
    if (!eCanale(q) && videoDa(q) && /[/.]/.test(q)) { aggiungi = true; link = q; errore = stato.q = ''; } else fuori.cerca(q);   // il link di un video va dove si aggiungono i video
  }
  let lista = $derived(cercando ? sala.schede.filter((v) => trova(v.cerca, v.id)) : filtro === 'tutti' ? sala.daiCanali : tempi.find((f) => f.id === filtro)?.lista || sala.daiCanali.filter((v) => v.temi?.[filtro] >= 30));
  let titolo = $derived(cercando ? 'Nella Sala' : filtro === 'tutti' ? 'Dai tuoi canali' : [...tempi, ...filtri].find((f) => f.id === filtro).nome);
  let nellaSala = $derived((elenco([canali.length && conta(canali.length, 'canale', 'canali'), lista.length && conta(lista.length)].filter(Boolean)) || 'Niente') + ' per «' + stato.q.trim() + '».' + (fuori.acceso && !cercato ? ' Con Invio cerco anche su YouTube.' : ''));
  let t = $derived(sala.perTe[Math.min(stato.ora, sala.perTe.length - 1)]), quale = $derived(Math.min(stato.ora, sala.perTe.length - 1));
  let scorri = $derived((d) => { stato.ora = (quale + d + sala.perTe.length) % sala.perTe.length; });
  let lavoro = $derived(sala.cerca ? 'Cerco video da suggerirti…' : sala.conti.fase === 'scarica' ? 'Scarico il modello che riconosce i temi: ' + sala.conti.scarico + '%. Solo la prima volta.'
    : sala.conti.fase === 'conta' ? 'Riconosco i temi dei video: ' + sala.conti.fatti + ' di ' + sala.conti.tot : sala.conti.fase === 'errore' ? 'Non sono riuscita a riconoscere i temi dei video. Riprovo la prossima volta che apri la Sala.' : '');

  let aggiungi = $state(false), link = $state(''), errore = $state(''), aspetto = $state(false);
  async function aggiungiVideo(e) {
    e.preventDefault(); errore = '';
    const id = videoDa(link);
    if (!id) { errore = 'Non sembra il link di un video di YouTube.'; return; }
    aspetto = true;
    errore = await metti(id); if (!errore) { aggiungi = false; link = ''; }
    aspetto = false;
  }
</script>

<div class="testa">
  <form class="cerca" role="search" onsubmit={cerca}><label for="cerca" class="solo-voce">Cerca video e canali</label><span class="lente"><Icona nome="cerca" lato={20} /></span>
    <input id="cerca" type="text" autocomplete="off" spellcheck="false" bind:value={stato.q} placeholder={fuori.acceso ? 'Cerca nella Sala e, con Invio, su YouTube' : 'Cerca nella Sala'}>
    {#if stato.q}<button type="button" class="tondo" aria-label="Cancella la ricerca" onclick={() => { stato.q = ''; }}><Icona nome="via" lato={18} /></button>{/if}
    <button type="button" class="tondo youtube" aria-pressed={fuori.acceso} aria-label="Cerca anche su YouTube" title={fuori.acceso ? 'Cerca anche su YouTube: acceso' : 'Cerca anche su YouTube: spento'} onclick={() => fuori.cambia(stato.q)}><span><Icona nome="youtube" lato={22} /></span></button></form>
  <button class="nuovo" aria-expanded={aggiungi} onclick={() => { aggiungi = !aggiungi; errore = ''; }}><Icona nome={aggiungi ? 'via' : 'piu'} lato={18} />{aggiungi ? 'Chiudi' : 'Aggiungi un video'}</button>
</div>
<div class="onde" aria-hidden="true"></div>

{#if aggiungi}
  <form class="aggiungi" onsubmit={aggiungiVideo} transition:apre>
    <label class="etichetta" for="link">Link del video, anche di un canale che non segui</label>
    <!-- svelte-ignore a11y_autofocus -->
    <div class="fila"><input id="link" class="campo" type="text" autocomplete="off" spellcheck="false" autofocus bind:value={link} placeholder="https://www.youtube.com/watch?v=…"><button class="tasto forte" disabled={aspetto || !link.trim()}>{aspetto ? 'Un momento…' : 'Aggiungi'}</button></div>
    {#if errore}<div class="errore" role="alert">{errore}</div>{/if}
  </form>
{/if}

{#if sipario}<div class="sipario entra"><div><strong>{motivo(k.generale)}</strong><h1>{k.riapre(k.generale).riapre}</h1><span>Fino ad allora puoi sfogliare i video, ma non farli partire</span><Extra c={k.generale} breve /></div></div>{/if}

<div class="home entra">
  {#if !cercando && (filtri.length || tempi.length)}
    <div class="scelte" role="group" aria-label="Filtri">
      <button class="scelta" aria-pressed={filtro === 'tutti'} onclick={() => { stato.filtro = 'tutti'; }}>Tutti</button>
      {#each [...tempi, ...filtri] as f (f.id)}<button class="scelta" aria-pressed={filtro === f.id} onclick={() => { stato.filtro = f.id; }}>{f.nome}</button>{/each}
    </div>
  {/if}
  {#if lavoro}<div class="lavoro nota" role="status"><span class="punto"></span>{lavoro}</div>{/if}

  {#if !cercando && filtro === 'tutti'}
    <Promemoria />
    {#if t || accanto}
      <div class={['alto', { due: t && accanto }]}>
        {#if t}
          <section aria-label="Suggeriti">
            <div class="capo"><div class="fila da"><h2>Suggeriti</h2><span class="nota">da canali che non segui</span></div>{#if sala.perTe.length > 1}<div class="fila"><button class="tondo freccia" aria-label="Suggerito precedente" onclick={() => scorri(-1)}><Icona nome="sinistra" lato={20} /></button><span class="quale" aria-live="polite">{quale + 1} di {sala.perTe.length}</span><button class="tondo freccia" aria-label="Suggerito successivo" onclick={() => scorri(1)}><Icona nome="destra" lato={20} /></button></div>{/if}</div>
            {#key t.id}<div class="entra grande viva">
              <a href="#/video/{t.id}" aria-label={t.titolo}><Copertina v={t} grande subito /></a>
              <div class="accanto"><div class="nome-t"><a class="titolo righe3" href="#/video/{t.id}" tabindex="-1">{t.titolo}</a><Segnalibro v={t} /></div>
              <div class="chi"><a class="canale" href="#/canale/{t.canale}">{t.nome}</a>, {quando(t.pubblicato)}</div>
              <div class="fila sotto"><span class="tema" title="Quanto il video parla di questo tema, secondo la Sala">{t.perche}</span><button class="link" onclick={() => sala.esito(t.id, 'non_interessa')}>Non mi interessa</button></div>{#if t.motivo}<div class="motivo">{t.motivo}</div>{/if}</div>
            </div>{/key}
          </section>
        {/if}
        {#if accanto}
          <section aria-label={sala.riprendi.length ? 'Da riprendere' : 'Una domanda'}>
            {#if sala.riprendi.length}
            <div class="capo"><h2>Da riprendere</h2></div>
            <div class="ripresi">
              {#each sala.riprendi.slice(0, stato.riprendi) as v (v.id)}
                <a href="#/video/{v.id}" class="ripreso viva"><span class="mini"><Copertina {v} /></span><span class="testo"><span class="righe2 forte">{v.titolo}</span><span class="nota">{v.nome}</span><span class="da">Riprendi da {minuto(v.vista.punto)}</span></span></a>
              {/each}
              {#if sala.riprendi.length > stato.riprendi}<button class="tasto" onclick={() => { stato.riprendi = 99; }}>Mostra gli altri {sala.riprendi.length - stato.riprendi}</button>{/if}
            </div>
            {/if}
            {#if sala.domanda}<Domanda d={sala.domanda} />{/if}
          </section>
        {/if}
      </div>
    {/if}
  {/if}

  {#if !cercando && !sala.schede.length && !sala.seguiti.length}
    <div class="invito"><h1>Comincia da un canale</h1><p>Qui arriveranno i video dei canali che segui. Aggiungine uno per cominciare.</p><button class="tasto forte" onclick={() => vai('canali')}>Aggiungi il primo canale</button></div>
  {:else}
    <div class="capo">{#if cercando}<div role="status"><h2>{titolo}</h2><span class="nota">{nellaSala}</span></div>{:else}<div class="fila"><h2>{titolo}</h2>{#if lista.length > 1}<Scelta nome="Ordine" opzioni={[['routine', 'Più adatti'], ['recenti', 'Più recenti']]} ora={sala.ordine} scegli={(o) => sala.ordina(o)} />{/if}</div>{/if}{#if !cercando && sala.imp.ultimo_controllo}<span class="nota">Ultimo controllo dei video nuovi: {quando(sala.imp.ultimo_controllo) === 'oggi' ? 'alle ' + ora(sala.imp.ultimo_controllo) : quando(sala.imp.ultimo_controllo)}</span>{/if}</div>
    {#if canali.length}<div class="canali">{#each tuttiCanali ? canali : canali.slice(0, 6) as c (c.id)}<a class="mio" href="#/canale/{c.id}"><Logo {c} lato={40} /><span><strong>{c.nome}</strong><span class="nota">{conta(quanti[c.id]?.length || 0)}</span></span></a>{/each}{#if canali.length > 6 && !tuttiCanali}<button class="tasto" onclick={() => { tuttiCanali = true; }}>Mostra tutti</button>{/if}</div>{/if}
    {#if lista.length}<Griglia video={lista} chiave={stato.q + filtro} primi={t ? 0 : 6} righe={cercato ? 1 : 0} />
    {:else if cercando}{#if !cercato}<p class="nota">Ho guardato in tutta la Sala, Cronologia e Archivio compresi.</p>{/if}
    {:else}<p class="nota">{filtro === 'tempo' ? 'Nessun video finisce nel tempo che ti resta.' : 'Nessun video da vedere. Quelli nuovi arrivano qui.'}</p>{/if}
    {#if cercato}<Fuori />{:else if lista.length || !cercando}<div class="coda nota">{cercando ? 'Cercato in tutta la Sala, Cronologia e Archivio compresi.' : 'Fine dell’elenco: ' + conta(lista.length, 'video da vedere', 'video da vedere') + '.'}</div>{/if}
  {/if}
</div>

<style>
  .testa { position: sticky; top: 0; z-index: 4; display: flex; align-items: center; justify-content: space-between; gap: 12px; background: var(--prugna); padding: 10px var(--lato) 8px; }
  .onde { position: sticky; top: 61px; z-index: 4; height: 13px; margin-bottom: -13px; background: radial-gradient(circle at 12px 1px, var(--prugna) 11.5px, transparent 12px) repeat-x 0 0 / 24px 13px; pointer-events: none; }
  .cerca { position: relative; flex: 1; max-width: 620px; display: flex; align-items: center; color: #fff; }
  .lente { position: absolute; left: 14px; display: flex; color: #D9BFD0; pointer-events: none; }
  .cerca input { width: 100%; height: 44px; border: 1px solid #8A5F7B; border-radius: 22px; padding: 0 92px 0 44px; background: var(--prugna2); color: #fff; }
  .cerca input::placeholder { color: #E3CDDB; opacity: 1; }
  .cerca .tondo { position: absolute; right: 46px; }
  .cerca .youtube { right: 2px; color: #D9BFD0; }
  .youtube span { display: flex; align-items: center; justify-content: center; width: 40px; height: 32px; border-radius: 16px; transition: background-color .16s ease-out; }
  .youtube:hover span { background: #7A3A66; }
  .youtube[aria-pressed=true] span { background: var(--arancio); color: var(--testo); }
  .nuovo { flex: none; display: flex; align-items: center; gap: 8px; min-height: 44px; border: 1px solid #8A5F7B; border-radius: 22px; padding: 0 18px 0 14px; color: #fff; font-weight: 600; }
  .nuovo:hover { background: var(--prugna2); }
  .aggiungi { background: var(--riquadro); padding: 28px var(--lato) 18px; }
  .aggiungi .fila { flex-wrap: nowrap; max-width: 720px; }
  .aggiungi .errore { margin-top: 10px; max-width: 720px; }
  .sipario { min-height: 230px; display: flex; background: repeating-linear-gradient(90deg, #4A1439 0, #7E2C66 16px, #5C1A49 30px, #4A1439 40px); color: #fff; }
  .sipario > div { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; border-bottom: 8px solid var(--arancio); background: rgba(42, 10, 33, .45); padding: 24px 24px 12px; text-align: center; font-size: 15px; }
  .sipario strong { font-weight: 600; }
  .sipario :global(.extra) { padding-top: 8px; }
  .home { padding: 24px var(--lato) 40px; }
  .scelte { margin: 0 -3px 14px; }
  .lavoro { display: flex; align-items: center; gap: 10px; padding-bottom: 14px; }
  .punto { width: 10px; height: 10px; border-radius: 5px; background: var(--arancio); animation: respira 1.4s ease-in-out infinite; }
  .alto { display: grid; gap: 8px 36px; }
  .alto:not(.due) .grande { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 0 28px; }
  .alto:not(.due) .titolo { padding-top: 4px; font-size: 26px; }
  .due { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); }
  .alto section { min-width: 0; padding-bottom: 24px; }
  .da { flex-direction: column; align-items: flex-start; gap: 0; }
  .da .nota { font-weight: 400; }
  .capo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 2px 20px; min-height: 52px; padding-bottom: 8px; }
  .freccia { background: var(--soffice); }
  .freccia:hover { background: #E7D7E1; }
  .quale { min-width: 48px; text-align: center; font-size: 15px; font-weight: 600; color: var(--tenue); }
  .grande > a { display: block; }
  .nome-t { display: flex; align-items: flex-start; gap: 8px; }
  .nome-t > a { flex: 1; min-width: 0; }
  .titolo { padding-top: 12px; font: 700 21px/1.22 var(--titoli); color: inherit; text-decoration: none; }
  .chi { padding-top: 6px; font-size: 15px; color: var(--tenue); }
  .canale { color: var(--testo); text-decoration: none; }
  .canale:hover { text-decoration: underline; text-underline-offset: 3px; }
  .sotto { gap: 4px 16px; }
  .motivo { padding-top: 2px; font-size: 15px; color: var(--tenue); }
  .sotto .link { font-size: 15px; }
  .tema { border-radius: 6px; background: var(--soffice); padding: 3px 9px; font-size: 14px; font-weight: 600; }
  .ripresi { display: flex; flex-direction: column; align-items: flex-start; gap: 16px; }
  .ripreso { display: flex; gap: 12px; color: inherit; text-decoration: none; font-weight: 400; }
  .mini { flex: none; width: 152px; }
  .testo { min-width: 0; font-size: 15px; line-height: 1.3; }
  .forte { font-weight: 600; transition: color .16s ease-out; }
  .ripreso:hover .forte { color: var(--prugna3); }
  .testo .nota, .da { display: block; padding-top: 3px; }
  .da { font-size: 14px; font-weight: 700; }
  .canali { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 2px 0 22px; }
  .mio { display: flex; align-items: center; gap: 12px; min-height: 60px; max-width: 320px; border-radius: 12px; background: #fff; box-shadow: inset 0 0 0 1px var(--riga); padding: 8px 18px 8px 10px; color: inherit; text-decoration: none; line-height: 1.25; }
  .mio:hover { background: var(--riquadro); }
  .mio strong, .mio .nota { display: block; overflow-wrap: anywhere; }
  .coda { margin-top: 32px; border-top: 1px solid var(--riga); padding-top: 18px; }
  .invito { max-width: 520px; margin: 0 auto; padding: 56px 0; text-align: center; }
  .invito h1 { font-size: 28px; }
  .invito p { margin: 8px 0 22px; color: var(--tenue); }
  @media (max-width: 1000px) { .due, .alto:not(.due) .grande { grid-template-columns: 1fr; } }
</style>
