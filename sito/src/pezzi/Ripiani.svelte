<script>
  // Quanto interessa ogni tema: più in alto e più scuro, più conta. Si trascina per cambiare ripiano, la lampadina accende o spegne i Suggeriti, × per rimuoverlo.
  import { tick } from 'svelte';
  import { analisi } from '../lib/analisi.svelte.js';
  import { RIPIANI, aSettimana, dentro, posti } from '../lib/abitudini.js';
  import { sala } from '../lib/sala.svelte.js';
  import Lampada from './Lampada.svelte';
  import Segno from './Segno.svelte';
  // temi: { id, nome, y, qui, tinta }, dal più guardato. y: quanto si guardava su YouTube; qui: quanto si guarda nella Sala. A parole. Finché nella Sala non si sa, «già in Sala» segna gli interessi salvati.
  // segni: i temi che non rispecchiano quello che si guarda, dalla funzione fuoriPosto.
  let { temi, segni = new Map() } = $props();
  const NOMI = { molto: ['Molto', 'In alto nella Home'], normale: ['Normale', 'A metà della Home'], poco: ['Poco', 'In basso nella Home'], automatico: ['Auto', 'Decide la Sala da quello che finisci qui'], altri: ['Altri temi', 'Meno del 3% dei video su YouTube'], rimossi: ['Rimossi', 'Clicca su un tema per rimetterlo'] };
  // Senza cronologia, o finché i temi non si sanno, ci sono solo gli interessi della Sala.
  let mostrati = $derived(RIPIANI.filter((r) => r !== 'altri' || analisi.pronti));
  const PRIMI = 12, fermo = matchMedia('(prefers-reduced-motion: reduce)');
  let tutti = $state(false), preso = $state(''), sopra = $state('');
  let di = $derived(Object.groupBy(temi, (t) => analisi.ripiani[t.id]));
  let uno = $derived(posti(sala.imp.consigli_al_giorno || 5, temi.filter((t) => dentro(analisi.ripiani[t.id]) && !analisi.spento(t.id)).map((t) => analisi.ripiani[t.id])));
  const dice = (r) => r === 'rimossi' ? 'Nessun video suggerito' : r === 'altri' ? 'Clicca su un tema per aggiungerlo' : sala.imp.consigli_accesi === false ? 'Suggeriti spenti in Impostazioni' : aSettimana(r, uno);
  const vuoto = (r) => r === 'rimossi' ? 'I temi che rimuovi restano qui finché non salvi. Poi li ritrovi in «Aggiungi un tema».' : r === 'automatico' || r === 'altri' ? 'Nessun tema' : 'Trascina qui un tema';
  // Il tema scivola da un ripiano all'altro: si guarda dov'era prima di ridisegnare.
  let casa = $state(), erano = new Map();
  const posizioni = () => new Map([...casa.querySelectorAll('.pil')].map((x) => [x.dataset.tema, x.getBoundingClientRect()]));
  $effect.pre(() => { analisi.ripiani; if (casa) erano = posizioni(); });
  $effect(() => {
    analisi.ripiani; if (fermo.matches) return;
    for (const x of casa.querySelectorAll('.pil')) { const a = erano.get(x.dataset.tema), b = x.getBoundingClientRect(); if (a && (a.left !== b.left || a.top !== b.top)) x.animate([{ transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    erano = new Map();
  });
  // Il ripiano cambia solo a trascinamento finito: spostare prima la pillola fa perdere al browser quello dopo. Niente veri pulsanti dentro: in qualche browser non si trascinano.
  function finito() { const t = preso, r = sopra; preso = sopra = ''; if (t && r) analisi.sposta(t, r); }
  // Da tastiera: frecce per cambiare ripiano, Invio per i Suggeriti, Canc per rimuovere.
  async function tasto(e, t) {
    const passo = { ArrowUp: -1, ArrowDown: 1 }[e.key], r = analisi.ripiani[t.id];
    if (passo) { const l = mostrati.filter((x) => x !== 'altri' || !analisi.riga.has(t.id)), a = l[l.indexOf(r) + passo]; if (a) analisi.sposta(t.id, a); }
    else if (e.key === 'Enter' || e.key === ' ') analisi.premi(t.id);
    else if (e.key === 'Delete' || e.key === 'Backspace') { if (dentro(r)) analisi.sposta(t.id, 'rimossi'); }
    else return;
    e.preventDefault(); await tick(); document.getElementById('tema-' + t.id)?.focus({ preventScroll: true });
  }
</script>
<div bind:this={casa}>
  {#each mostrati as r (r)}{const suoi = $derived(di[r] || [])}{const visti = $derived(r === 'altri' && !tutti ? suoi.slice(0, PRIMI) : suoi)}
    <div class={['ripiano', r, { sopra: preso && sopra === r }]} role="group" aria-label={NOMI[r][0]} data-ripiano={r}
      ondragover={(e) => { if (preso) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; sopra = r; } }} ondragleave={(e) => { if (sopra === r && !e.currentTarget.contains(e.relatedTarget)) sopra = ''; }} ondrop={(e) => e.preventDefault()}>
      <div class="cosa"><strong>{NOMI[r][0]}</strong><span>{NOMI[r][1]}</span><span>{dice(r)}</span></div>
      <div class="pillole">
        {#each visti as t (t.id)}{const si = $derived(dentro(r))}{const spento = $derived(si && analisi.spento(t.id))}
          <div class={['pil', { spento, fuori: !si, via: preso === t.id }]} role="presentation" draggable="true" data-tema={t.id}
            ondragstart={(e) => { preso = t.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.nome); }} ondragend={finito}>
            {#snippet dentroPillola()}{const q = $derived([t.y && 'YouTube ' + t.y, t.qui ? 'In Sala ' + t.qui : t.y && analisi.inSala(t.id) && 'già in Sala'].filter(Boolean))}<span class="testo"><span class="nome">{t.nome}</span>{#if q.length}<small>{#each q as x (x)}<span>{x}</span>{/each}</small>{/if}</span>{/snippet}
            {#if si}<span role="switch" tabindex="0" class="luce" id="tema-{t.id}" aria-checked={!spento} aria-label="Suggeriti di {t.nome}" title={spento ? 'Suggeriti spenti. Clicca per riaccenderli.' : 'Suggeriti accesi. Clicca per spegnerli.'} onclick={() => analisi.premi(t.id)} onkeydown={(e) => tasto(e, t)}><Lampada spenta={spento} tinta={t.tinta} /></span><span class="tocca">{@render dentroPillola()}</span>
            {:else}<span role="button" tabindex="0" class="tocca" id="tema-{t.id}" onclick={() => analisi.premi(t.id)} onkeydown={(e) => tasto(e, t)} title={r === 'rimossi' ? 'Rimetti dov’era' : 'Aggiungi agli interessi'}><i style:background={t.tinta}></i>{@render dentroPillola()}</span>{/if}
            {#if si && segni.has(t.id)}<Segno tema={t} c={segni.get(t.id)} />{/if}
            {#if si}<span role="button" tabindex="0" class="togli" aria-label="Rimuovi {t.nome} dagli interessi" title="Rimuovi dagli interessi" onclick={() => analisi.sposta(t.id, 'rimossi')} onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); analisi.sposta(t.id, 'rimossi'); } }}>×</span>{/if}
          </div>{/each}
        {#if !suoi.length}<span class="vuoto">{vuoto(r)}</span>{/if}
        {#if visti.length < suoi.length}<button class="link" onclick={() => { tutti = true; }}>Mostra tutti ({suoi.length})</button>{/if}
      </div>
    </div>{/each}
</div>
<style>
  .ripiano { display: grid; grid-template-columns: 292px minmax(0, 1fr); gap: 8px 20px; align-items: center; min-height: 86px; padding: 14px 18px; color: var(--prugna); transition: box-shadow .15s; }
  .molto { border-radius: 14px 14px 0 0; background: var(--prugna3); color: #fff; }
  .normale { background: #CFA9C2; }
  .poco { border-radius: 0 0 14px 14px; background: #EFE1EA; }
  .automatico, .altri, .rimossi { margin-top: 12px; border-radius: 14px; }
  .automatico { background: #fff; box-shadow: inset 0 0 0 1.5px #C9B0C1; }
  .altri { box-shadow: inset 0 0 0 1.5px #E3D2DD; }
  .rimossi { min-height: 72px; background: #F7F1F5; color: var(--tenue2); }
  .ripiano.sopra { box-shadow: inset 0 0 0 3px var(--arancio); }
  .cosa strong { display: block; font: 700 20px/1.2 var(--titoli); }
  .cosa span { display: block; margin-top: 3px; font-size: 14px; line-height: 1.35; }
  .pillole { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 8px; }
  .pillole > :not(.pil) { grid-column: 1 / -1; justify-self: start; }
  .vuoto { font-size: 14px; opacity: .85; }
  .pil { display: flex; align-items: center; min-width: 0; min-height: 52px; border-radius: 26px; background: #fff; box-shadow: 0 1px 3px rgb(58 15 46 / .28); color: var(--prugna); font-size: 15px; font-weight: 600; cursor: grab; user-select: none; }
  .pil:active { cursor: grabbing; }
  .via { opacity: .4; }
  .spento { background: rgb(255 255 255 / .72); box-shadow: inset 0 0 0 1.5px #8A6F82; }
  .fuori { box-shadow: inset 0 0 0 1px #C9B0C1; color: var(--tenue2); }
  .fuori i { opacity: .45; }
  .pil:is(:hover, :focus-within) { box-shadow: 0 0 0 2px var(--arancio); }
  .tocca { display: flex; flex: 1; align-items: center; gap: 12px; min-width: 0; min-height: 52px; cursor: inherit; }
  .testo { min-width: 0; line-height: 1.25; }
  .nome { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .luce { display: grid; flex: none; place-items: center; width: 50px; height: 52px; border-radius: 26px; cursor: pointer; }
  .luce:hover :global(.lampada) { box-shadow: 0 0 0 3px #E3D2DD; }
  .fuori .tocca { padding: 0 18px; cursor: pointer; }
  .pil [role=button]:focus-visible { outline: none; text-decoration: underline; }
  .togli { display: grid; place-items: center; flex: none; width: 40px; height: 52px; border-radius: 0 26px 26px 0; color: var(--tenue2); font-size: 20px; font-weight: 400; cursor: pointer; }
  .togli:is(:hover, :focus-visible) { background: var(--prugna3); color: #fff; }
  i { flex: none; width: 11px; height: 11px; border-radius: 50%; }
  small { display: flex; gap: 12px; font-size: 13.5px; font-weight: 400; color: var(--tenue2); white-space: nowrap; }
  @media (max-width: 1100px) { .ripiano { grid-template-columns: minmax(0, 1fr); } }
</style>
