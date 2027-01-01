<script>
  // Il fuso lo decide la Sala, non il computer: altrimenti basterebbe cambiarlo per riaprire una fascia. Per questo vale da domani.
  import { sala } from '../lib/sala.svelte.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { cittaDi, fusi, fusoQui } from '../lib/fusi.js';
  let nuovo = $derived(sala.fusoNuovo);
</script>
<h2>Ora delle regole</h2>
<label class="opzione"><span><strong>Fuso orario</strong><span class="nota">{nuovo ? 'Da domani. Oggi vale ancora l’ora di ' + cittaDi(tempo.fuso) : 'Orari e limite del giorno seguono l’ora di questa città, anche in viaggio'}</span></span>
  <select class="tendina" value={nuovo || tempo.fuso} onchange={(e) => sala.cambiaFuso(e.target.value)}>{#each fusi(tempo.fuso, nuovo, fusoQui()) as [f, n] (f)}<option value={f}>{n}</option>{/each}</select></label>
