<script>
  // L'avviso di fine tempo, in tutta la Sala. Sparisce con Ok o dopo 5 secondi.
  import { sala } from '../lib/sala.svelte.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { rotta } from '../lib/rotta.svelte.js';
  import { avvisiDi, suona } from '../lib/avvisi.js';
  import { avvisoDi, momenti } from '../lib/conti.js';
  import { hh, tanti } from '../lib/orari.js';
  import { sale } from '../lib/moto.js';
  let a = $derived(avvisiDi(sala.imp)), adesso = $derived(tempo.k.adesso), nelVideo = $derived(rotta.pagina === 'video' || !!tempo.video?.vivo);
  // Durante un video, anche in piccolo, conta solo la sua regola. Nelle altre pagine quella che finisce prima; chiuso il suo avviso, tocca alla successiva.
  let conti = $derived(!tempo.giorno ? [] : nelVideo ? (tempo.video?.libero && !tempo.video.guasto ? [tempo.k.diVideo(tempo.video.canale, tempo.video.id)] : []) : tempo.k.righe.filter((x) => x.c && !x.c.chiusa).map((x) => x.c));
  let vicini = $derived(conti.map((c) => avvisoDi(c, a, adesso))), W = $derived(vicini.filter((w) => w.m !== null && tempo.chiusi[w.c.id] !== w.m).sort((x, y) => x.manca - y.manca)[0]);
  let ora = $state(null), sec = 5, fermato = false;   // l'avviso che si vede adesso
  function batti() {
    // Ricominciato il tempo, per esempio con un'altra fascia, gli avvisi già visti tornano validi.
    for (const w of vicini) if (w.m === null && w.c.id in tempo.chiusi) { const { [w.c.id]: _, ...resto } = tempo.chiusi; tempo.chiusi = resto; }
    const chi = W ? W.c.id + '/' + W.m : null;
    if (chi && chi !== ora) {
      ora = chi; sec = 5; fermato = !!tempo.suona && a.ferma && W.m > 0;
      if (a.suono) suona();
      if (fermato) tempo.player?.ferma();
    } else if (tempo.prova || chi) { if (sec > 1) sec--; else chiudi(); }
    else ora = null;
  }
  $effect(() => { const t = setInterval(batti, 1000); return () => clearInterval(t); });
  $effect(() => { if (tempo.prova) sec = 5; });
  function chiudi() {
    if (tempo.prova) tempo.prova = false; else if (W) tempo.chiusi = { ...tempo.chiusi, [W.c.id]: W.m };
    if (fermato) tempo.player?.riparti();
    fermato = false; ora = null; sec = 5;
  }
  let testo = $derived.by(() => {
    if (tempo.prova) return [a.fascia || !a.limite ? 'La fascia finisce tra ' + tanti(a.prima) : a.prima === 1 ? 'Ti resta 1 minuto per oggi' : 'Ti restano ' + a.prima + ' minuti per oggi', 'È una prova: sparisce da solo dopo 5 secondi.'];
    if (!W || ora !== W.c.id + '/' + W.m) return null;
    const m = W.manca, di = W.c.nome ? ' «' + W.c.nome + '»' : '', fine = W.c.fascia, v = tempo.video;
    const titolo = m === 0 ? 'Tempo finito' + (di && ' per' + di) : W.inExtra ? 'Il Time Extra' + (di && ' di' + di) + ' finisce tra ' + tanti(m) : W.perLimite || !fine ? (m === 1 ? 'Ti resta 1 minuto per ' : 'Ti restano ' + m + ' minuti per ') + (di.trim() || 'oggi') : 'La fascia' + (di && ' di' + di) + ' finisce tra ' + tanti(m) + ', alle ' + (fine[1] === 1440 ? '24:00' : hh(fine[1]));
    if (nelVideo) return [titolo, !v || v.finito ? '' : m === 0 ? (di ? 'Finisci pure questo video.' : 'Finisci pure questo video, poi la Sala si ferma.') : v.minuti == null ? '' : v.minuti <= m ? 'Questo video lo finisci in tempo.' : sala.imp.finisci_video !== false ? 'Questo video dura di più, ma lo puoi finire.' : 'Questo video non lo finisci: mancano ' + tanti(v.minuti) + '.'];
    const n = sala.home.filter((x) => x.durata && Math.ceil((x.durata - (x.vista?.punto || 0)) / 60) <= m && (!di || tempo.k.diVideo(x.canale, x.id).id === W.c.id)).length;
    return [titolo, n ? 'In Home ' + (n === 1 ? 'c’è 1 video che finisci in tempo.' : 'ci sono ' + n + ' video che finisci in tempo.') : di ? 'Nessuno dei suoi video finisce in tempo.' : 'In Home nessun video finisce in tempo.'];
  });
</script>
{#if testo}<div class={['posto', { alto: nelVideo }]} role="status" transition:sale><div class="avviso"><div class="testo"><strong>{testo[0]}</strong>{#if testo[1]}<div>{testo[1]}</div>{/if}</div><button onclick={chiudi}>Ok</button></div></div>{/if}
<style>
  .posto { position: fixed; left: 0; right: 0; bottom: 8px; z-index: 12; display: flex; justify-content: center; padding: 10px; pointer-events: none; }
  .alto { top: 0; bottom: auto; }
  .avviso { pointer-events: auto; width: 100%; max-width: 640px; border-radius: 14px; background: var(--arancio); padding: 12px 8px 12px 16px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; line-height: 1.35; box-shadow: 0 6px 24px rgba(42, 10, 33, .28); }
  .testo { flex: 1 1 250px; min-width: 0; font-size: 15px; }
  strong { display: block; font: 700 20px/1.2 var(--titoli); }
  .testo div { padding-top: 2px; }
  button { min-height: 44px; border-radius: 10px; padding: 0 18px; background: var(--testo); color: #fff; font-weight: 700; }
</style>
