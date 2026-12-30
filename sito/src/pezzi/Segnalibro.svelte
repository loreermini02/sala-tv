<script>
  // Mette un video in una playlist. Pieno: è già in almeno una.
  import { sala } from '../lib/sala.svelte.js';
  import { aggiunte, pezzo } from '../lib/aggiunte.svelte.js';
  let { v, testo = '' } = $props();
  let dentro = $derived(sala.playlist.some((p) => p.ids.includes(v.id)));
</script>
<span class={{ con: testo }}><button class={{ testo, dentro }} aria-haspopup="dialog" aria-label="{dentro ? 'È in una playlist, cambia' : 'Metti in una playlist'}: {v.titolo}" onclick={() => { sala.foglio = v; }}>
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill={dentro ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 4H18V20L12 15.5L6 20Z" /></svg>{testo}
</button>{#each aggiunte.video as f (f)}<i {@attach pezzo(f, v, !!testo)}></i>{/each}</span>
<style>
  span { flex: none; display: flex; flex-direction: column; }
  .con { flex-direction: row-reverse; gap: 10px; }
  i { display: contents; font-style: normal; }
  button { flex: none; width: 44px; height: 44px; border-radius: 22px; display: flex; align-items: center; justify-content: center; gap: 8px; color: var(--tenue2); }
  button:hover { background: var(--soffice); }
  .dentro { color: var(--prugna3); }
  .testo { width: auto; min-height: 48px; border-radius: 12px; padding: 0 16px; background: #3A1A2E; color: #fff; font-weight: 600; }
  .testo:hover { background: #4E2740; }
</style>
