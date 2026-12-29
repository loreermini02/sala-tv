<script>
  // Tutto quello che si può decidere sui video nuovi da canali che non si seguono.
  import { sala } from '../lib/sala.svelte.js';
  import { elenco, maiuscola, minuscola } from '../lib/testi.js';
  import { apre } from '../lib/moto.js';
  import Domanda from './Domanda.svelte';
  import Icona from './Icona.svelte';
  import Interessi from './Interessi.svelte';
  import Interruttore from './Interruttore.svelte';
  import MenuLingue from './MenuLingue.svelte';
  import Passi from './Passi.svelte';
  import Scelta from './Scelta.svelte';
  const NUMERI = [['Video nuovi al giorno', 'consigli_al_giorno', 20, '. Se quelli adatti sono meno, ne vedi meno'], ['Dallo stesso canale', 'consigli_per_canale', 5, ' al giorno'], ['Canali diversi', 'consigli_canali', 10, ' al giorno']];
  const IN_TEMA = [['molto', 'Molto'], ['normale', 'Normale'], ['poco', 'Più vario']], DICE = { molto: 'I tuoi interessi sono più della metà del video.', normale: 'I tuoi interessi sono almeno un terzo del video.', poco: 'Basta che i tuoi interessi siano un quinto del video. Mai del tutto fuori tema.' };
  const PESI = [['automatico', 'Auto', 'Automatico'], ['poco', 'Poco'], ['normale', 'Normale'], ['molto', 'Molto']];
  let scelgo = $state(false), imp = $derived(sala.imp), su = $derived(imp.consigli_accesi !== false);
  const nome = (t) => sala.temaDi.get(t)?.nome;
  let miei = $derived(sala.interessi.filter((i) => i.stato !== 'rifiutato').map((i) => ({ ...i, nome: nome(i.tema) })).sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'it')));
  const ora = (t) => { const f = sala.forze.find((i) => i.tema === t)?.forza; return f > 1.4 ? 'molto' : f < 0.7 ? 'poco' : 'normale'; };
  // Quanti consigli toccano a un interesse, se di video adatti ce ne sono abbastanza.
  const quanti = (t) => { const n = (sala.parti[t] || 0) * imp.consigli_al_giorno, ogni = Math.round(1 / n); return n > 0.67 ? 'circa ' + (n < 1.5 ? 'uno' : Math.round(n)) + ' su ' + imp.consigli_al_giorno + ' al giorno' : 'circa uno ogni ' + ogni + ' giorni'; };
  let oggi = $derived(sala.perTe), canali = $derived(new Set(oggi.map((v) => v.canale)).size), lavora = $derived(sala.daRifare || sala.cerca > 0 || sala.conti.fase === 'scarica' || sala.conti.fase === 'conta');
  let divisi = $derived(elenco([...oggi.reduce((m, v) => m.set(v.perTema, (m.get(v.perTema) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]).map(([t, n]) => minuscola(nome(t) || '') + ' ' + n)));
  let dice = $derived(!sala.accesi.length ? 'Senza interessi accesi non ti propone niente.' : !sala.lingue.length ? 'Scegli almeno una lingua, altrimenti non ti propone niente.' : lavora ? 'Rifaccio la lista di oggi…'
    : !oggi.length ? 'Per oggi non c’è ancora nessun video adatto. Ne cerco altri ogni ora.' : 'Oggi ne vedi ' + oggi.length + (oggi.length > 1 ? ', da ' + (canali === 1 ? 'un canale solo' : canali + ' canali') : '') + '.' + (oggi.length < imp.consigli_al_giorno ? ' Altri adatti per ora non ce ne sono.' : ''));
</script>
{#snippet interesse(i, acceso)}
  <div class={['peso', { spento: !acceso }]}>
    <button class="nome" aria-pressed={acceso} aria-label={i.nome} title={acceso ? 'Spegni' : 'Accendi'} onclick={() => sala.interesse(i.tema, acceso ? 'spento' : 'acceso')}><strong>{i.nome}</strong>{#if acceso}<span class="nota">{i.peso === 'automatico' ? 'Ora ' + ora(i.tema) + ', ' + quanti(i.tema) : maiuscola(quanti(i.tema))}</span>{/if}</button>
    {#if acceso}<Scelta nome="Quanto pesa {i.nome}" opzioni={PESI} ora={i.peso} scegli={(k) => sala.pesa(i.tema, k)} />{:else}<button class="link" onclick={() => sala.interesse(i.tema, 'acceso')}>Spento, riaccendi</button>{/if}
    <button class="x" aria-label="Togli {i.nome}" onclick={() => sala.interesse(i.tema, null)}><Icona nome="via" lato={14} spesso={2.6} /></button>
  </div>
  {#if sala.domanda?.tema === i.tema}<Domanda d={sala.domanda} />{/if}
{/snippet}
<section aria-label="Consigli">
  <div class="capo"><div><h2>Consigli</h2><p class="nota">{su ? 'Video nuovi, da canali che non segui, sui tuoi interessi. Li trovi in Home, in «Per te».' : 'In Home vedi solo i video dei canali che segui. Le tue scelte restano salvate.'}</p></div><Interruttore si={su} cambia={(si) => sala.consiglia({ consigli_accesi: si })} testo="Consigli" nascosto /></div>
  {#if su}
    <div class="due" transition:apre>
      <div>
        {#each NUMERI as [n, k, max, coda] (k)}<Passi nome={n} nota={'Fino a ' + max + coda} val={imp[k]} noMeno={imp[k] <= 1} noPiu={imp[k] >= max} meno={() => sala.consiglia({ [k]: imp[k] - 1 })} piu={() => sala.consiglia({ [k]: imp[k] + 1 })} />{/each}
        <div class="riga"><div class="fra"><strong>Quanto in tema</strong><Scelta nome="Quanto in tema" opzioni={IN_TEMA} ora={imp.consigli_in_tema} scegli={(k) => sala.consiglia({ consigli_in_tema: k })} /></div><p class="nota">{DICE[imp.consigli_in_tema]}</p></div>
        <MenuLingue />
        <div class="oggi" role="status"><strong>{dice}</strong>{#if oggi.length && !lavora}<span class="nota">Divisi così: {divisi}.</span>{/if}</div>
      </div>
      <div>
        <div class="riga"><strong>I tuoi interessi</strong><p class="nota">Più uno pesa, più video ne ricevi: Molto vale il doppio di Normale, Poco la metà. Con Auto decide la Sala, da quello che guardi. Un peso scelto da te cambia solo se dici di sì. Tocca il nome per spegnere un interesse.</p></div>
        {#each miei as i (i.tema)}{@render interesse(i, i.stato === 'acceso')}{/each}
        <button class="tasto piu" aria-expanded={scelgo} aria-label={scelgo ? 'Fatto' : 'Aggiungi un interesse'} onclick={() => { scelgo = !scelgo; }}>{#if scelgo}Fatto{:else}<Icona nome="piu" lato={18} spesso={2.4} />{/if}</button>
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
  .peso { display: flex; align-items: center; gap: 4px; min-height: 60px; border-top: 1px solid var(--soffice); }
  .nome { flex: 1; min-width: 0; min-height: 52px; padding: 4px 8px 4px 0; line-height: 1.25; }
  .nome strong, .nome .nota { display: block; }
  .spento .nome strong { opacity: .55; }
  .x { flex: none; width: 36px; height: 44px; display: flex; align-items: center; justify-content: center; color: var(--tenue); border-radius: 8px; }
  .x:hover { background: var(--riquadro); }
  .piu { display: flex; align-items: center; justify-content: center; min-width: 46px; margin-top: 10px; }
  .sopra { margin-top: 14px; }
</style>
