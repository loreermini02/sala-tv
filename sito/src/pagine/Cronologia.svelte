<script>
  // I video guardati nella Sala, divisi per data. Un video sta nel giorno in cui lo si è guardato l'ultima volta.
  import { sala } from '../lib/sala.svelte.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { raggruppaPer, vista } from '../lib/cronologia.svelte.js';
  import { GRUPPI, PERIODI, estremi, giornoDi, primi, raggruppa } from '../lib/periodi.js';
  import { piuGiorni } from '../lib/orari.js';
  import { conta } from '../lib/testi.js';
  import Interruttore from '../pezzi/Interruttore.svelte';
  import Scelta from '../pezzi/Scelta.svelte';
  import Scheda from '../pezzi/Scheda.svelte';
  const giorno = (v) => giornoDi(v.ultima, tempo.fuso);
  let finiti = $derived(sala.cronologia.filter((v) => v.vista.visto)), misti = $derived(finiti.length > 0 && finiti.length < sala.cronologia.length), solo = $derived(vista.finiti && misti);
  let tra = $derived(estremi(vista.periodo, vista.dal, vista.al, tempo.giorno));
  let video = $derived((solo ? finiti : sala.cronologia).filter((v) => { if (!tra) return true; const g = giorno(v); return g >= tra[0] && g <= tra[1]; }));
  let gruppi = $derived(raggruppa(video, vista.per, tempo.giorno, giorno));
  // 48 video per volta, come nelle altre pagine. Cambiando filtro si riparte da capo.
  let piu = $derived((vista.periodo, vista.dal, vista.al, vista.per, solo, 0)), quanti = $derived(48 + piu), altri = $derived(Math.min(48, video.length - quanti));
  function periodo(k) {
    if (k === 'date' && !vista.dal) { vista.al = tempo.giorno; vista.dal = piuGiorni(tempo.giorno, -29); }
    vista.periodo = k;
  }
  const data = (quale) => (e) => { if (e.target.value) vista[quale] = e.target.value; else e.target.value = vista[quale]; };
</script>
<div class="pagina entra">
  <h1>Cronologia</h1><p class="capo">I video che hai guardato nella Sala, dal più recente. Nei non finiti la barra mostra fin dove li hai visti.</p>
  {#if sala.cronologia.length}
    <div class="comandi">
      <div class="fila" role="group" aria-label="Periodo">{#each PERIODI as [k, n] (k)}<button class="scegli" aria-pressed={vista.periodo === k} onclick={() => periodo(k)}>{n}</button>{/each}</div>
      {#if vista.periodo === 'date'}<div class="date"><label>Dal<input class="campo" type="date" max={tempo.giorno} value={vista.dal} onchange={data('dal')}></label><label>Al, compreso<input class="campo" type="date" max={tempo.giorno} value={vista.al} onchange={data('al')}></label></div>{/if}
      <div class="fila sotto"><span class="fila">Raggruppa per <Scelta nome="Raggruppa per" opzioni={GRUPPI} ora={vista.per} scegli={raggruppaPer} /></span>
        {#if misti}<Interruttore si={vista.finiti} cambia={(si) => { vista.finiti = si; }} testo="Solo i video finiti" />{/if}
        <span class="nota" role="status">{conta(video.length)}</span></div>
    </div>
    {#each primi(gruppi, quanti) as g, i (g.id)}<section aria-labelledby="g{g.id}"><h2 id="g{g.id}">{g.nome}<small>{conta(g.quanti)}</small></h2>
      <div class="griglia">{#each g.video as v, n (v.id)}<Scheda {v} subito={!i && n < 6} lungo />{/each}</div></section>
    {:else}<p class="vuoto">{solo ? 'In questo periodo non hai finito nessun video.' : 'In questo periodo non hai guardato nessun video.'}</p><button class="tasto" onclick={() => { vista.periodo = 0; }}>Mostra tutta la Cronologia</button>{/each}
    {#if altri > 0}<button class="tasto altri" onclick={() => { piu += 48; }}>{altri === 1 ? 'Mostrane un altro' : 'Mostra altri ' + altri}</button>{/if}
  {:else}<p class="nota">Ancora niente: qui troverai i video che guardi, finiti o solo iniziati.</p>{/if}
</div>
<style>
  .capo { padding: 8px 0 20px; color: var(--tenue); }
  .comandi { display: grid; gap: 14px; border-bottom: 1px solid var(--riga); padding-bottom: 18px; }
  .sotto { gap: 10px 24px; }
  .sotto .nota { margin-left: auto; }
  .date { display: flex; flex-wrap: wrap; gap: 12px; }
  label { width: 190px; font-size: 14px; font-weight: 600; }
  label .campo { margin-top: 4px; font-size: 16px; font-weight: 400; }
  section { padding-top: 30px; }
  h2 { padding-bottom: 14px; }
  small { margin-left: 10px; font: 400 15px var(--testi); color: var(--tenue2); }
  .vuoto { padding: 30px 0 14px; }
  .altri { margin-top: 28px; }
</style>
