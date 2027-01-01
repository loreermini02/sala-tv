<script>
  // Il punto esclamativo su un tema: il ripiano non rispecchia quello che si guarda nella Sala. Passandoci sopra dice perché e invita a metterlo in Auto, o a toglierlo se non lo si guarda più. È solo un invito.
  import { analisi } from '../lib/analisi.svelte.js';
  import { maiuscola } from '../lib/testi.js';
  import { sfuma } from '../lib/moto.js';
  import { sala } from '../lib/sala.svelte.js';
  import { DA, LUNGO } from '../lib/uso.js';
  let { tema, c } = $props();
  let su = $state(false), fermo = $state(false), casa = $state(), tasto = $state(), dove = $state.raw({}), attesa;
  const LARGO = 392, ALTO = 250;
  function apri(tieni) {
    clearTimeout(attesa); if (tieni) fermo = true; if (su) return;
    const r = tasto.getBoundingClientRect();
    dove = { sopra: r.bottom + ALTO > innerHeight - 70 && r.top > ALTO, sposta: Math.min(0, innerWidth - 24 - LARGO - (r.left - 20)) }; su = true;
  }
  function chiudi() { clearTimeout(attesa); su = fermo = false; }
  const esci = () => { if (!fermo) attesa = setTimeout(chiudi, 220); };   // il tempo di arrivare col mouse sul riquadro
  $effect(() => { if (!su) return; const via = (e) => { if (!casa.contains(e.target)) chiudi(); }; document.addEventListener('pointerdown', via); return () => { document.removeEventListener('pointerdown', via); clearTimeout(attesa); }; });
  let r = $derived(maiuscola(c.ripiano)), finiti = $derived(!c.finiti ? 'non ne hai finito nessuno' : c.finiti === 1 ? 'ne hai finito 1' : 'ne hai finiti ' + c.finiti);
  let spento = $derived(analisi.spento(tema.id));
  let perche = $derived(c.via ? 'Negli ultimi ' + LUNGO + ' giorni sono arrivati ' + c.arrivati + ' video di questo tema e non ne hai finito nessuno.' : c.piu ? 'Negli ultimi ' + DA + ' giorni hai finito ' + c.tutti + ' video, ' + c.finiti + ' di questo tema. Con ' + r + ' me ne aspetterei circa ' + c.attesi + '.'
    : c.pochi ? 'Negli ultimi ' + DA + ' giorni ' + (c.arrivati ? c.arrivati === 1 ? 'è arrivato solo 1 video' : 'sono arrivati solo ' + c.arrivati + ' video' : 'non è arrivato nessun video') + ' di questo tema' + (spento ? ', e i suoi Suggeriti sono spenti.' : ': forse segui pochi canali che ne parlano.')
    : 'Negli ultimi ' + DA + ' giorni sono arrivati ' + c.arrivati + ' video di questo tema e ' + finiti + (c.meta ? ', ' + c.meta + (c.meta === 1 ? ' lasciato' : ' lasciati') + ' a metà' : '') + '. Con ' + r + ' me ne aspetterei circa ' + c.attesi + ' finiti.');
  // Dopo il cambio il segno sparisce: prima si tiene da parte quello che serve per dirlo.
  function auto() { const { id, nome } = tema, da = c.ripiano; chiudi(); analisi.sposta(id, 'automatico'); sala.avverti(nome + ' passa in Auto quando salvi.', () => analisi.sposta(id, da)); }
  function togli() { const { id, nome } = tema, da = c.ripiano; chiudi(); analisi.sposta(id, 'rimossi'); sala.avverti(nome + ' esce dai tuoi interessi quando salvi.', () => analisi.sposta(id, da)); }
  function lascia() { const detto = 'Va bene, ' + tema.nome + (c.via ? ' resta tra i tuoi interessi.' : ' resta in ' + r + '.'); chiudi(); analisi.vaBene(tema.id); sala.avverti(detto); }
</script>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<span class="segno" bind:this={casa} onpointerenter={(e) => { if (e.pointerType === 'mouse') apri(); }} onpointerleave={esci} onkeydown={(e) => { if (e.key === 'Escape' && su) { chiudi(); tasto.focus(); } }} onfocusout={(e) => { if (e.relatedTarget && !casa.contains(e.relatedTarget)) chiudi(); }}>
  <span role="button" tabindex="0" class="punto" bind:this={tasto} aria-expanded={su} aria-label="{tema.nome}: {c.via ? 'non lo guardi più' : 'non rispecchia quello che guardi'}" onclick={() => (fermo ? chiudi() : apri(true))} onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (fermo) chiudi(); else apri(true); } }}><b>!</b></span>
  {#if su}<span class={['velo', { sopra: dove.sopra }]} style:left="{dove.sposta - 20}px" style:width="{LARGO}px" role="group" aria-label="Perché" transition:sfuma>
    <span class="foglio" draggable="true" ondragstart={(e) => { e.preventDefault(); e.stopPropagation(); }}>
      <strong>{c.via ? 'Non ti interessa più?' : 'È in ' + r + ', ma ne guardi ' + (c.piu ? 'di più' : 'poco')}</strong><span class="perche">{perche}</span>
      <span class="perche">{c.via ? 'Se cambi idea lo ritrovi in «Aggiungi un tema».' : 'In Auto decide la Sala quanto spazio dargli, da quello che finisci.'}</span>
      <span class="fila"><button class="tasto forte" onclick={c.via ? togli : auto}>{c.via ? 'Toglilo' : 'Metti in Auto'}</button><button class="tasto" onclick={lascia}>Lascia così</button>
        {#if c.via && c.ripiano !== 'automatico'}<button class="link" onclick={auto}>Metti in Auto</button>{:else if c.pochi && spento}<button class="link" onclick={() => { chiudi(); analisi.premi(tema.id); }}>Riattiva i Suggeriti</button>{:else if c.pochi}<a class="link" href="#/canali">Cerca canali</a>{/if}</span></span></span>{/if}
</span>
<style>
  .segno { position: relative; display: inline-flex; }
  .punto { display: grid; place-items: center; width: 40px; height: 44px; cursor: pointer; }
  .punto:focus-visible { outline: none; }
  b { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: var(--arancio); color: var(--prugna); font: 800 16px/1 var(--testi); }
  .punto:is(:hover, :focus-visible, [aria-expanded=true]) b { box-shadow: 0 0 0 3px var(--prugna3); }
  .velo { position: absolute; top: 100%; z-index: 6; max-width: calc(100vw - 48px); padding-top: 2px; cursor: default; }
  .velo.sopra { top: auto; bottom: 100%; padding: 0 0 2px; }
  .foglio { display: block; border-radius: 12px; background: #fff; box-shadow: 0 0 0 1px #C9B0C1, 0 12px 32px rgb(42 10 33 / .26); padding: 16px 18px 12px; color: var(--testo); font-size: 15px; font-weight: 400; line-height: 1.4; user-select: text; }
  strong { display: block; font: 700 17px/1.25 var(--titoli); }
  .perche { display: block; margin-top: 6px; color: var(--tenue); }
  .fila { margin-top: 12px; gap: 8px; }
  .link { display: inline-flex; align-items: center; }
</style>
