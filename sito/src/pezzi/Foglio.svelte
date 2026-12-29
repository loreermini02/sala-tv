<script>
  // "Metti in una playlist": si spuntano quelle giuste, o se ne crea una nuova con dentro il video.
  import { sala } from '../lib/sala.svelte.js';
  import { conta } from '../lib/testi.js';
  import Icona from './Icona.svelte';
  let v = $derived(sala.foglio), nome = $state(''), errore = $state(''), el = $state();
  $effect(() => { el?.showModal(); });
  const chiudi = () => { sala.foglio = null; };
  function crea(e) { e.preventDefault(); errore = sala.nomeNo(nome); if (errore) return; sala.creaPlaylist(nome, [v]); nome = ''; }
</script>
<dialog bind:this={el} aria-label="Metti in una playlist" onclose={chiudi} onclick={(e) => { if (e.target === el) el.close(); }}>
  <div class="dentro">
    <div class="capo"><h2>Metti in una playlist</h2><button class="fatto" onclick={() => el.close()}>Fatto</button></div>
    <div class="righe2 nota">{v.titolo}</div>
    <div class="scelte-pl">{#each sala.playlist.map((p) => ({ p, si: p.ids.includes(v.id) })) as { p, si } (p.id)}<button role="checkbox" aria-checked={si} onclick={() => sala.inPlaylist(p.id, v, !si)}><span class={['spunta', { si }]}>{#if si}<Icona nome="fatto" lato={16} spesso={3} />{/if}</span><span><strong>{p.nome}</strong><span class="nota">{conta(p.ids.length)}</span></span></button>{/each}</div>
    <form class="fila" onsubmit={crea}><label for="nuova-foglio" class="solo-voce">Nome della nuova playlist</label><input id="nuova-foglio" class="campo" autocomplete="off" maxlength="80" bind:value={nome} oninput={() => { errore = ''; }} placeholder="Nuova playlist"><button class="tasto forte">Crea</button></form>
    {#if errore}<div class="no" role="alert">{errore}</div>{/if}
  </div>
</dialog>
<style>
  dialog { width: min(460px, calc(100vw - 32px)); max-height: 84vh; border: 0; border-radius: 18px; background: var(--fondo); color: var(--testo); padding: 0; animation: entra .24s var(--curva); }
  dialog::backdrop { background: rgba(22, 8, 17, .6); }
  .dentro { padding: 18px 20px 26px; }
  .capo { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  h2 { font-size: 24px; }
  .fatto { min-height: 44px; padding: 0 4px; color: var(--prugna3); font-weight: 700; }
  .righe2 { font-size: 15px; }
  .scelte-pl { padding: 14px 0 16px; }
  .scelte-pl button { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 56px; border-top: 1px solid var(--riga); padding: 6px 0; }
  strong, .scelte-pl .nota { display: block; overflow-wrap: anywhere; }
  .fila { flex-wrap: nowrap; }
  .campo { flex: 1; min-width: 0; }
  .fila .tasto { min-height: 48px; }
  .no { padding-top: 8px; font-weight: 600; color: #A83A26; }
</style>
