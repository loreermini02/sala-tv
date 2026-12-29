<script>
  let { si, cambia, testo, nascosto = false } = $props();
</script>
<button role="switch" aria-checked={si} aria-label={nascosto ? testo : undefined} onclick={() => cambia(!si)}><span class={['guida', { si }]}><span class="palla"></span></span>{#if !nascosto}{testo}{/if}</button>
<style>
  button { display: inline-flex; align-items: center; gap: 10px; min-height: 44px; font-weight: 600; }
  .guida { flex: none; display: flex; width: 52px; height: 32px; border-radius: 16px; padding: 4px; background: #8A7283; transition: background-color .16s ease-out; }
  .si { background: var(--prugna3); }
  .palla { width: 24px; height: 24px; border-radius: 12px; background: #fff; }
  .si .palla { transform: translateX(20px); }
</style>
