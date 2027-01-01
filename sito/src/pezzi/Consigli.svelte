<script>
  // Quanti video suggerire da canali che non si seguono, e quali. I temi si scelgono nella pagina Interessi.
  import { sala } from '../lib/sala.svelte.js';
  import { elenco, minuscola } from '../lib/testi.js';
  import { apre } from '../lib/moto.js';
  import Interruttore from './Interruttore.svelte';
  import MenuLingue from './MenuLingue.svelte';
  import Passi from './Passi.svelte';
  import Scelta from './Scelta.svelte';
  const NUMERI = [['Video suggeriti al giorno', 'consigli_al_giorno', 20, 'È il massimo: se quelli adatti sono pochi, ne vedi meno'], ['Video dallo stesso canale', 'consigli_per_canale', 5, 'Al massimo ogni giorno'], ['Canali diversi', 'consigli_canali', 10, 'Al massimo ogni giorno']];
  const IN_TEMA = [['molto', 'Molto'], ['normale', 'Normale'], ['poco', 'Più vario']], DICE = { molto: 'Più della metà del video parla dei tuoi interessi.', normale: 'Almeno un terzo del video parla dei tuoi interessi.', poco: 'Basta che un quinto del video parli dei tuoi interessi: i suggerimenti sono più vari, mai del tutto fuori tema.' };
  let imp = $derived(sala.imp), su = $derived(imp.consigli_accesi !== false);
  const nome = (t) => sala.temaDi.get(t)?.nome;
  let oggi = $derived(sala.perTe), canali = $derived(new Set(oggi.map((v) => v.canale)).size), lavora = $derived(sala.daRifare || sala.cerca > 0 || sala.conti.fase === 'scarica' || sala.conti.fase === 'conta');
  let divisi = $derived(elenco([...oggi.reduce((m, v) => m.set(v.perTema, (m.get(v.perTema) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]).map(([t, n]) => minuscola(nome(t) || '') + ' ' + n)));
  let dice = $derived(!sala.accesi.length ? 'In Interessi non c’è nessun tema con i Suggeriti accesi: non posso suggerirti niente.' : !sala.lingue.length ? 'Scegli almeno una lingua, altrimenti non posso suggerirti niente.' : lavora ? 'Rifaccio la lista di oggi…'
    : !oggi.length ? 'Per oggi non c’è ancora nessun video adatto. Ne cerco altri ogni ora.' : 'Oggi ne vedi ' + oggi.length + (oggi.length > 1 ? ', da ' + (canali === 1 ? 'un canale solo' : canali + ' canali') : '') + '.' + (oggi.length < imp.consigli_al_giorno ? ' Altri adatti per ora non ce ne sono.' : ''));
</script>
<section aria-label="Suggeriti">
  <div class="capo"><div><h2>Suggeriti</h2><p class="nota">{su ? 'Video di canali che non segui, sui tuoi interessi. Li trovi in cima alla Home.' : 'In Home vedi solo i video dei canali che segui. Le tue scelte restano salvate.'}</p></div><Interruttore si={su} cambia={(si) => sala.consiglia({ consigli_accesi: si })} testo="Suggeriti" nascosto /></div>
  {#if su}
    <div class="due" transition:apre>
      <div>
        {#each NUMERI as [n, k, max, coda] (k)}<Passi nome={n} nota={coda} val={imp[k]} noMeno={imp[k] <= 1} noPiu={imp[k] >= max} meno={() => sala.consiglia({ [k]: imp[k] - 1 })} piu={() => sala.consiglia({ [k]: imp[k] + 1 })} />{/each}
      </div>
      <div>
        <div class="riga"><div class="fra"><strong>Quanto in tema</strong><Scelta nome="Quanto in tema" opzioni={IN_TEMA} ora={imp.consigli_in_tema} scegli={(k) => sala.consiglia({ consigli_in_tema: k })} /></div><p class="nota">{DICE[imp.consigli_in_tema]}</p></div>
        <MenuLingue />
        <div class="riga fra"><span><strong>Di quali temi</strong><span class="nota">Quelli con i Suggeriti accesi in Interessi</span></span><a class="link" href="#/interessi">Apri Interessi</a></div>
        <div class="oggi" role="status"><strong>{dice}</strong>{#if oggi.length && !lavora}<span class="nota">Divisi così: {divisi}.</span>{/if}</div>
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
  .riga strong, .riga span.nota { display: block; }
  .link { flex: none; display: flex; align-items: center; }
  .riga .fra { flex-wrap: wrap; }
  p { padding-top: 3px; }
  .oggi { min-height: 68px; margin: 8px 0 10px; border-radius: 10px; background: var(--riquadro); padding: 11px 16px; }
  .oggi strong, .oggi .nota { display: block; font-weight: 600; }
  .oggi .nota { padding-top: 2px; font-weight: 400; color: var(--tenue); }
</style>
