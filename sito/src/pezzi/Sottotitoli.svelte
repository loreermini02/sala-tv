<script>
  import { sala } from '../lib/sala.svelte.js';
  import { LINGUE, maiuscola } from '../lib/testi.js';
  import Interruttore from './Interruttore.svelte';
</script>
<h2>Sottotitoli</h2>
<div class="opzione"><Interruttore riga si={!!sala.imp.sottotitoli} cambia={(sottotitoli) => sala.impostazione({ sottotitoli })} testo="Sottotitoli accesi" nota="In ogni video che li ha" /></div>
<label class="opzione"><span><strong>Lingua preferita</strong><span class="nota">Se non c’è, quella del video</span></span>
  <select class="tendina" value={sala.imp.sottotitoli_lingua} onchange={(e) => sala.impostazione({ sottotitoli_lingua: e.target.value })}>{#each Object.entries(LINGUE) as [l, n] (l)}<option value={l}>{maiuscola(n)}</option>{/each}</select></label>
