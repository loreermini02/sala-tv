<script>
  import { sala } from '../lib/sala.svelte.js';
  import { vai } from '../lib/rotta.svelte.js';
  import { conta, durata, quando } from '../lib/testi.js';
  import { apre } from '../lib/moto.js';
  import Copertina from '../pezzi/Copertina.svelte';
  import Icona from '../pezzi/Icona.svelte';
  import Stato from '../pezzi/Stato.svelte';
  let { id } = $props();
  let nuova = $state(''), errore = $state(''), modifica = $state(false), sicuro = $state(false);
  let p = $derived(sala.playlist.find((x) => x.id === id)), video = $derived(p ? sala.videoDi(p) : []), primo = $derived(video.find((v) => v.stato !== 'visto' && v.stato !== 'rotto'));
  const nota = (vv) => { const n = vv.filter((v) => v.stato !== 'visto').length, tot = vv.reduce((t, v) => t + (v.durata || 0), 0); return vv.length ? (tot ? durata(tot) + ' in tutto, ' : '') + (n ? n + ' da vedere' : 'tutti visti') : 'Vuota'; };
  function crea(e) { e.preventDefault(); errore = sala.nomeNo(nuova); if (!errore) { sala.creaPlaylist(nuova); nuova = ''; } }
  function rinomina(e) { const no = sala.nomeNo(e.target.value, id); errore = no && no + ' Per ora resta «' + p.nome + '».'; if (!no && e.target.value.trim() !== p.nome) sala.rinominaPlaylist(id, e.target.value.trim()); }
</script>
{#if p}
  <div class="pagina stretta entra">
    <a class="torna" href="#/playlist"><Icona nome="sinistra" lato={18} />Playlist</a>
    {#if modifica}<label for="nome-playlist" class="solo-voce">Nome della playlist</label><input id="nome-playlist" class="campo nome" autocomplete="off" maxlength="80" value={p.nome} oninput={() => { errore = ''; }} onchange={rinomina}>{#if errore}<div class="no" role="alert">{errore}</div>{/if}{:else}<h1>{p.nome}</h1>{/if}
    <p>{conta(video.length)}{video.length ? ', ' + nota(video) : ''}</p>
    <div class="fila tasti">{#if primo}<button class="tasto forte" onclick={() => vai('video/' + primo.id + '/' + id)}>{primo.stato === 'iniziato' ? 'Riprendi' : 'Guarda il primo'}</button>{/if}
      <button class="tasto" aria-pressed={modifica} onclick={() => { modifica = !modifica; sicuro = false; errore = ''; }}>{modifica ? 'Fatto' : 'Modifica'}</button>
      {#if modifica}<button class="tasto vuoto" onclick={() => { if (sicuro) { sala.eliminaPlaylist(p); vai('playlist'); } else sicuro = true; }}>{sicuro ? 'Premi di nuovo per eliminarla' : 'Elimina playlist'}</button>{/if}</div>
    {#each video as v, i (v.id)}
      <article class="viva">
        <a class="mini" href="#/video/{v.id}/{id}" tabindex="-1" aria-hidden="true"><Copertina {v} subito={i < 6} /></a>
        <div class="testo"><a class="righe3 titolo" href="#/video/{v.id}/{id}">{v.titolo}</a><div class="sotto"><a href="#/canale/{v.canale}">{v.nome}</a><br>{v.tema ? v.tema + ', ' : ''}{quando(v.pubblicato)}</div><Stato {v} lungo />
          {#if modifica}<div class="fila sposta" transition:apre><button class="tasto" disabled={i === 0} aria-label="Sposta su {v.titolo}" onclick={() => sala.spostaIn(p, v.id, video[i - 1].id)}>Su</button><button class="tasto" disabled={i === video.length - 1} aria-label="Sposta giù {v.titolo}" onclick={() => sala.spostaIn(p, v.id, video[i + 1].id)}>Giù</button><button class="tasto" aria-label="Togli {v.titolo}" onclick={() => sala.togliDa(p, v)}>Togli</button></div>{/if}</div>
      </article>
    {:else}<div class="vuota">Ancora vuota. Premi il segnalibro accanto a un video per metterlo qui.</div>{/each}
  </div>
{:else}
  <div class="pagina entra">
    <h1>Playlist</h1><p>I video restano qui anche quando escono dalla Home.</p>
    {#if id}<div class="errore">Questa playlist non c’è più.</div>{/if}
    <form class="fila" onsubmit={crea}><label for="nuova-playlist" class="solo-voce">Nome della nuova playlist</label><input id="nuova-playlist" class="campo" autocomplete="off" maxlength="80" bind:value={nuova} oninput={() => { errore = ''; }} placeholder="Nome della nuova playlist"><button class="tasto forte">Crea</button></form>
    {#if errore}<div class="no sotto-campo" role="alert">{errore}</div>{/if}
    <div class="griglia">{#each sala.playlist.map((x) => ({ x, vv: sala.videoDi(x) })) as { x, vv } (x.id)}
      <a class="pila viva" href="#/playlist/{x.id}"><i></i><i></i><span class="cop">{#if vv[0]}<Copertina v={vv[0]} soloFoto />{/if}<b>{conta(vv.length)}</b></span><strong>{x.nome}</strong><span class="nota">{nota(vv)}</span></a>{/each}</div>
  </div>
{/if}
<style>
  .stretta { max-width: 984px; padding-top: 12px; }
  p { padding: 8px 0 20px; color: var(--tenue); }
  .torna { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; text-decoration: none; }
  .stretta h1 { padding-top: 6px; overflow-wrap: anywhere; }
  .nome { display: block; max-width: 520px; height: 52px; margin-top: 6px; font: 700 24px var(--titoli); }
  .no { padding-top: 6px; font-weight: 600; color: #A83A26; }
  .tasti { padding-bottom: 20px; gap: 10px; }
  .tasti .tasto { min-height: 48px; }
  form { flex-wrap: nowrap; max-width: 520px; padding-bottom: 26px; }
  form .tasto { min-height: 48px; }
  .sotto-campo { margin-top: -20px; padding: 0 0 20px; }
  .errore { margin-bottom: 18px; max-width: 520px; }
  .pila { display: block; min-width: 0; color: inherit; text-decoration: none; font-weight: 400; }
  .pila i { display: block; height: 5px; margin: 0 22px 2px; border-radius: 6px 6px 0 0; background: #CDB2C4; }
  .pila i + i { margin: 0 11px 2px; background: #A98BA0; }
  .cop { position: relative; display: block; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 12px; background: #CDB2C4; }
  .cop b { position: absolute; right: 8px; bottom: 8px; border-radius: 5px; background: rgba(15, 4, 11, .86); color: #fff; padding: 2px 8px; font-size: 14px; font-weight: 600; }
  .pila strong { display: block; transition: color .16s ease-out; padding-top: 10px; font: 700 20px/1.2 var(--titoli); overflow-wrap: anywhere; }
  .pila:hover strong { color: var(--prugna3); }
  .pila .nota { display: block; padding-top: 3px; }
  article { display: flex; gap: 14px; border-top: 1px solid var(--riga); padding: 14px 0; }
  .mini { flex: none; width: 208px; }
  .testo { flex: 1; min-width: 0; }
  .titolo { color: inherit; font-weight: 600; line-height: 1.3; text-decoration: none; }
  .sotto { padding: 4px 0 2px; font-size: 14px; color: var(--tenue); }
  .sotto a { color: var(--testo); text-decoration: none; }
  .sotto a:hover { text-decoration: underline; text-underline-offset: 3px; }
  .sposta { padding-top: 10px; }
  .sposta .tasto { padding: 0 14px; font-size: 15px; }
  .vuota { border-top: 1px solid var(--riga); padding: 18px 0; color: var(--tenue); }
  @media (max-width: 760px) { .mini { width: 140px; } }
</style>
