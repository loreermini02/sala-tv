<script>
  let { testo, fatto = 'Copiato', prendi, copiato = () => {} } = $props();
  let detto = $state(''), t;
  async function copia() {
    try { await navigator.clipboard.writeText(await prendi()); detto = fatto; copiato(); } catch { detto = 'Non riesco a copiare'; }
    clearTimeout(t); t = setTimeout(() => { detto = ''; }, 4000);
  }
</script>
<button type="button" class="tasto" onclick={copia}><span aria-live="polite">{detto || testo}</span></button>
