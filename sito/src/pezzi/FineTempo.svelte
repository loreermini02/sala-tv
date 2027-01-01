<script>
  // A tempo finito: una schermata a tutta pagina. "Sfoglia" la toglie finché non finisce un altro pezzo di tempo. Regole e Impostazioni restano aperte.
  import { guida } from '../lib/guida.svelte.js';
  import { sala } from '../lib/sala.svelte.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { rotta, vai } from '../lib/rotta.svelte.js';
  import { motivo, nomeEx, rigaTempo } from '../lib/conti.js';
  import { colore } from '../lib/orari.js';
  import { minuto } from '../lib/testi.js';
  import { sfuma } from '../lib/moto.js';
  import { stato } from '../pagine/Home.svelte';
  import Copertina from './Copertina.svelte';
  import Extra from './Extra.svelte';
  let k = $derived(tempo.k), g = $derived(k.generale), adesso = $derived(k.adesso);
  // Un video che si può ancora guardare, grande o piccolo, viene prima: la schermata aspetta che finisca.
  let su = $derived(g.chiusa && !!tempo.giorno && tempo.sfoglia !== tempo.fine && !['regole', 'interessi', 'guida', 'analisi', 'impostazioni'].includes(rotta.pagina) && !(tempo.video ? tempo.video.libero : rotta.pagina === 'video') && (g.fasce.length > 0 || !k.altreAperte));
  let perche = $derived(g.ex.usati > 0 && !g.ex.attivo ? 'Il ' + nomeEx(g.ex.tipo) + (g.nome ? ' di «' + g.nome + '»' : '') + ' è finito' : g.giorno.pausa && !g.nome ? 'Oggi è giorno di pausa' : g.fuori && g.fasce.some((f) => f[1] <= adesso) ? 'La fascia' + (g.nome ? ' di «' + g.nome + '»' : '') + ' è finita' : motivo(g));
  let u = $derived(su ? sala.riprendi[0] : null), altre = $derived(su ? k.righe.filter((x) => !x.r.generale && !x.r.temi && x.c).map(({ r, c }) => ({ r, t: rigaTempo(c, adesso, c.chiusa ? k.riapreRegola(r, c) : null) })) : []);
  const via = () => { tempo.sfoglia = tempo.fine; if (rotta.pagina === 'video') vai('home'); };
  const aperti = () => { stato.q = ''; stato.filtro = 'aperti'; tempo.sfoglia = tempo.fine; vai('home'); };
  // Un Time Extra finito si chiude da solo; se Supabase non risponde ci si riprova al prossimo aggiornamento.
  $effect(() => { for (const id of tempo.extraFiniti((v) => !!sala.visioni[v]?.visto)) tempo.chiudiExtra(id).catch(() => {}); });
  let el = $state(); $effect(() => { el?.focus(); });
</script>
{#if su}
  <div class="velo" role="dialog" aria-modal="true" aria-label="Tempo finito" tabindex="-1" bind:this={el} transition:sfuma>
    <div class="dentro">
      <div><div class="perche">{perche}</div><h1>{k.riapre(g).riapre}</h1></div>
      {#if u}<div class="ultimo"><span class="mini"><Copertina v={u} /></span><div><div class="righe2 titolo">{u.titolo}</div><div class="chiaro">Il video è fermo a {minuto(u.vista.punto)}. Lo ritrovi in Home, in «Da riprendere».</div></div></div>{/if}
      <Extra c={g} />
      {#if altre.length}<div class="altre"><div role="group" aria-label="Le altre regole">{#each altre as { r, t } (r.id)}<div class="riga"><i style:background={colore(r)}></i><strong>{k.nome(r)}</strong><span class="chiaro">{[t.sx, t.dx].filter(Boolean).join(', ')}</span></div>{/each}</div>{#if k.altreAperte}<button class="tasto bordo" onclick={aperti}>Vedi i video che puoi guardare</button>{/if}</div>{/if}
      <div><button class="link" onclick={via}>Sfoglia la Sala</button><div class="chiaro piccolo">{k.altreAperte ? 'Puoi guardare solo i video dei canali che hanno ancora tempo.' : 'Puoi sfogliare, cercare e ordinare le playlist, ma i video non partono.'}</div></div>
      {#if guida.promemoria}<div class="chiaro">{guida.promemoria.titolo} <button class="link" onclick={() => vai(guida.promemoria.dove)}>{guida.promemoria.si}</button></div>{/if}
    </div>
  </div>
{/if}
<style>
  .velo { position: absolute; inset: 0; z-index: 8; overflow-y: auto; outline: 0; background: repeating-linear-gradient(90deg, #4A1439 0, #7E2C66 16px, #5C1A49 30px, #4A1439 40px); color: #fff; }
  .dentro { min-height: 100%; border-bottom: 10px solid var(--arancio); background: radial-gradient(ellipse 62% 78% at 50% 50%, rgba(42, 10, 33, .96) 55%, rgba(42, 10, 33, .35)); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 26px; padding: 40px 24px; text-align: center; }
  .perche { font-size: 18px; font-weight: 600; color: #F7EAF3; }
  h1 { margin-top: 6px; font-size: 60px; letter-spacing: -.03em; text-wrap: balance; }
  .ultimo { display: flex; align-items: center; gap: 14px; max-width: 480px; text-align: left; }
  .mini { flex: none; width: 128px; }
  .titolo { font-weight: 600; line-height: 1.3; }
  .chiaro { font-size: 15px; color: #E3CDDB; }
  .piccolo { font-size: 14px; }
  .altre { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px 28px; border-radius: 12px; background: rgba(255, 255, 255, .1); padding: 10px 12px 10px 18px; }
  .riga { display: flex; flex-wrap: wrap; align-items: center; gap: 0 9px; padding: 2px 0; text-align: left; }
  .riga i { flex: none; width: 11px; height: 11px; border: 1.5px solid #F7EAF3; border-radius: 3px; }
  .bordo { border: 1px solid var(--bordo); background: transparent; color: #fff; }
  .bordo:hover { background: rgba(255, 255, 255, .12); }
  .link { color: #fff; }
</style>
