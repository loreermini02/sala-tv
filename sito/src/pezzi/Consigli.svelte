<script>
  // Tutto quello che si può decidere sui video nuovi da canali che non si seguono.
  import { sala } from '../lib/sala.svelte.js';
  import { elenco, minuscola } from '../lib/testi.js';
  import { apre } from '../lib/moto.js';
  import { posti } from '../lib/abitudini.js';
  import Domanda from './Domanda.svelte';
  import Icona from './Icona.svelte';
  import Interessi from './Interessi.svelte';
  import Interruttore from './Interruttore.svelte';
  import MenuLingue from './MenuLingue.svelte';
  import Passi from './Passi.svelte';
  import PesoGruppo from './PesoGruppo.svelte';
  import Pillola from './Pillola.svelte';
  import Scelta from './Scelta.svelte';
  const NUMERI = [['Video suggeriti al giorno', 'consigli_al_giorno', 20, '. Se quelli adatti sono meno, ne vedi meno'], ['Dallo stesso canale', 'consigli_per_canale', 5, ' al giorno'], ['Canali diversi', 'consigli_canali', 10, ' al giorno']];
  const IN_TEMA = [['molto', 'Molto'], ['normale', 'Normale'], ['poco', 'Più vario']], DICE = { molto: 'I tuoi interessi sono più della metà del video.', normale: 'I tuoi interessi sono almeno un terzo del video.', poco: 'Basta che i tuoi interessi siano un quinto del video. Mai del tutto fuori tema.' };
  let scelgo = $state(false), imp = $derived(sala.imp), su = $derived(imp.consigli_accesi !== false);
  const nome = (t) => sala.temaDi.get(t)?.nome;
  let miei = $derived(sala.miei.map((i) => ({ ...i, nome: nome(i.tema) })).sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'it')));
  let gruppi = $derived(Object.entries(Object.groupBy(sala.temi, (t) => t.gruppo)).map(([g, temi]) => [g, miei.filter((i) => temi.some((t) => t.id === i.tema))]).filter((g) => g[1].length));
  let uno = $derived(posti(imp.consigli_al_giorno, sala.accesi.map((i) => i.peso)));
  const ora = (t) => { const f = sala.forzeMie.find((i) => i.tema === t)?.forza; return f > 1.4 ? 'molto' : f < 0.7 ? 'poco' : 'normale'; };
  // Quanti video suggeriti toccano a un interesse, se di video adatti ce ne sono abbastanza.
  const quanti = (t) => { const n = (sala.parti[t] || 0) * imp.consigli_al_giorno, ogni = Math.round(1 / n); return n > 0.67 ? 'circa ' + (n < 1.5 ? 'uno' : Math.round(n)) + ' su ' + imp.consigli_al_giorno + ' al giorno' : 'circa uno ogni ' + ogni + ' giorni'; };
  let oggi = $derived(sala.perTe), canali = $derived(new Set(oggi.map((v) => v.canale)).size), lavora = $derived(sala.daRifare || sala.cerca > 0 || sala.conti.fase === 'scarica' || sala.conti.fase === 'conta');
  let divisi = $derived(elenco([...oggi.reduce((m, v) => m.set(v.perTema, (m.get(v.perTema) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]).map(([t, n]) => minuscola(nome(t) || '') + ' ' + n)));
  let dice = $derived(!sala.accesi.length ? 'Senza interessi accesi non ti suggerisce niente.' : !sala.lingue.length ? 'Scegli almeno una lingua, altrimenti non ti suggerisce niente.' : lavora ? 'Rifaccio la lista di oggi…'
    : !oggi.length ? 'Per oggi non c’è ancora nessun video adatto. Ne cerco altri ogni ora.' : 'Oggi ne vedi ' + oggi.length + (oggi.length > 1 ? ', da ' + (canali === 1 ? 'un canale solo' : canali + ' canali') : '') + '.' + (oggi.length < imp.consigli_al_giorno ? ' Altri adatti per ora non ce ne sono.' : ''));
</script>
<section aria-label="Suggeriti">
  <div class="capo"><div><h2>Suggeriti</h2><p class="nota">{su ? 'Video di canali che non segui, sui tuoi interessi. Li trovi in cima alla Home.' : 'In Home vedi solo i video dei canali che segui. Le tue scelte restano salvate.'}</p></div><Interruttore si={su} cambia={(si) => sala.consiglia({ consigli_accesi: si })} testo="Suggeriti" nascosto /></div>
  {#if su}
    <div class="due" transition:apre>
      <div>
        {#each NUMERI as [n, k, max, coda] (k)}<Passi nome={n} nota={'Fino a ' + max + coda} val={imp[k]} noMeno={imp[k] <= 1} noPiu={imp[k] >= max} meno={() => sala.consiglia({ [k]: imp[k] - 1 })} piu={() => sala.consiglia({ [k]: imp[k] + 1 })} />{/each}
        <div class="riga"><div class="fra"><strong>Quanto in tema</strong><Scelta nome="Quanto in tema" opzioni={IN_TEMA} ora={imp.consigli_in_tema} scegli={(k) => sala.consiglia({ consigli_in_tema: k })} /></div><p class="nota">{DICE[imp.consigli_in_tema]}</p></div>
        <MenuLingue />
        <div class="oggi" role="status"><strong>{dice}</strong>{#if oggi.length && !lavora}<span class="nota">Divisi così: {divisi}.</span>{/if}</div>
      </div>
      <div>
        <div class="riga"><strong>I tuoi interessi</strong><p class="nota">Più un interesse pesa, più video ti suggerisco su quel tema e più in alto stanno in Home quelli dei tuoi canali. Con Auto decide la Sala da quello che guardi; un peso scelto da te viene prima delle abitudini e non cambia senza il tuo sì.</p></div>
        {#each gruppi as [g, suoi] (g)}<PesoGruppo nome={g} interessi={suoi} /><div class="fila pillole">{#each suoi as i (i.tema)}<Pillola {i} ora={ora(i.tema)} quanti={quanti(i.tema)} {uno} />{/each}</div>{/each}
        <div class="fila nuovo"><button class="tasto" aria-expanded={scelgo} aria-label={scelgo ? 'Fatto' : 'Aggiungi un interesse'} onclick={() => { scelgo = !scelgo; }}>{#if scelgo}Fatto{:else}<Icona nome="piu" lato={18} spesso={2.4} />{/if}</button></div>
        {#if sala.domanda?.tema}<div class="sopra"><Domanda d={sala.domanda} /></div>{/if}
        {#if scelgo}<div class="riquadro sopra" transition:apre><Interessi /></div>{/if}
      </div>
    </div>
  {/if}
</section>
<style>
  section { margin-bottom: 40px; border-radius: 16px; background: #fff; box-shadow: inset 0 0 0 1px var(--riga); padding: 18px 24px 22px; }
  .capo, .fra { display: flex; align-items: center; justify-content: space-between; gap: 8px 16px; }
  .due { display: flex; flex-wrap: wrap; gap: 8px 48px; padding-top: 16px; }
  .due > div { flex: 1 1 340px; min-width: 0; }
  .riga { border-top: 1px solid var(--riga); padding: 10px 0; }
  .riga strong { display: block; }
  .riga .fra { flex-wrap: wrap; }
  p { padding-top: 3px; }
  .oggi { min-height: 68px; margin: 8px 0 10px; border-radius: 10px; background: var(--riquadro); padding: 11px 16px; }
  .oggi strong, .oggi .nota { display: block; font-weight: 600; }
  .oggi .nota { padding-top: 2px; font-weight: 400; color: var(--tenue); }
  .pillole { padding-bottom: 8px; }
  .nuovo { padding-top: 10px; }
  .sopra { margin-top: 14px; }
</style>
