<script>
  // riga: testo a sinistra, con una nota sotto, e interruttore a destra per tutta la larghezza.
  let { si, cambia, testo, nota = '', nascosto = false, riga = false, forte = false } = $props();
</script>
{#snippet guida()}<span class={['guida', { si }]}><span class="palla"></span></span>{/snippet}
<button role="switch" class={{ riga }} aria-checked={si} aria-label={nascosto ? testo : undefined} title={nascosto ? testo : undefined} onclick={() => cambia(!si)}>
  {#if riga}<span class="testo"><span class={['nome', { forte }]}>{testo}</span>{#if nota}<span class="nota">{nota}</span>{/if}</span>{@render guida()}{:else}{@render guida()}{#if !nascosto}{testo}{/if}{/if}
</button>
<style>
  button { display: inline-flex; align-items: center; gap: 10px; min-height: 44px; font-weight: 600; }
  .riga { display: flex; justify-content: space-between; gap: 12px; width: 100%; }
  .testo { min-width: 0; }
  .testo > span { display: block; }
  .forte { font-weight: 700; }
  .nota { font-weight: 400; }
  .guida { flex: none; display: flex; width: 52px; height: 32px; border-radius: 16px; padding: 4px; background: #8A7283; transition: background-color .16s ease-out; }
  .si { background: var(--prugna3); }
  .palla { width: 24px; height: 24px; border-radius: 12px; background: #fff; }
  .si .palla { transform: translateX(20px); }
</style>
