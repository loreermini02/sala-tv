<script>
  // Il Time Extra, o il permesso se si è fuori orario, di un conto a tempo finito: pronto, in attesa, finito, o rimasto aperto su un video a metà.
  import { sala } from '../lib/sala.svelte.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { hh, tanti } from '../lib/orari.js';
  import { nomeEx } from '../lib/conti.js';
  import { vai } from '../lib/rotta.svelte.js';
  import { conta, minuto } from '../lib/testi.js';
  import { tipoDi } from '../lib/rete.js';
  let { c, breve = false } = $props();   // breve: solo il pulsante, per la Home
  let aspetto = $state(false), errore = $state(''), x = $derived(c.ex), n = $derived(x.restano - 1), perm = $derived(x.tipo === 'permesso'), cosa = $derived(nomeEx(x.tipo));
  let meta = $derived(x.attivo ? sala.perId.get(x.visti.find((id) => !sala.visioni[id]?.visto) || x.visti[0]) : null);
  async function fai(f) { aspetto = true; errore = ''; try { await f(); } catch (e) { errore = tipoDi(e) === 'rete' ? 'Supabase non risponde. Riprova tra poco.' : 'Non sono riuscita ad aggiornare il ' + cosa + '. Riprova.'; } aspetto = false; }
</script>
{#if x.conf && !c.regolare}<div class="extra">
  {#if x.attivo}{#if meta && !breve}<button class="tasto forte" onclick={() => vai('video/' + meta.id)}>Riprendi da {minuto(meta.vista?.punto || 0)}</button><div>Il {cosa} è ancora aperto per «{meta.titolo}».</div><button class="link" disabled={aspetto} onclick={() => fai(() => tempo.chiudiExtra(c.id))}>Chiudi il {cosa}</button>{/if}
  {:else if x.pronto}<button class={['tasto', breve ? 'chiaro' : 'forte']} disabled={aspetto} onclick={() => fai(() => tempo.usaExtra(c))}>{aspetto ? 'Un momento…' : perm ? 'Prendi un permesso ' + (x.conf.video < Infinity ? 'per ' + conta(x.conf.video) : 'di ' + tanti(x.conf.minuti)) : x.conf.video < Infinity ? (x.conf.video === 1 ? 'Guarda ancora 1 video' : 'Guarda ancora ' + x.conf.video + ' video') : 'Usa ' + tanti(x.conf.minuti) + ' extra'}</button>
    {#if !breve}<div>{x.conf.video < Infinity && x.conf.minuti < Infinity ? 'Al massimo ' + tanti(x.conf.minuti) + '. ' : ''}{n === 0 ? 'È l’ultimo di oggi.' : (n === 1 ? 'Dopo ne resta un altro' : 'Dopo ne restano altri ' + n) + (x.conf.attesa ? ', con ' + tanti(x.conf.attesa) + ' di attesa.' : '.')}</div>{/if}
  {:else if !breve}<div>{x.restano > 0 && x.prontoAlle < 1440 ? 'Il prossimo ' + cosa + ' è pronto alle ' + hh(x.prontoAlle) + '.' : perm ? 'Per oggi i permessi sono finiti.' : 'Per oggi i Time Extra sono finiti.'}</div>{/if}
  {#if errore}<div role="alert">{errore}</div>{/if}
</div>{/if}
<style>
  .extra { display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 15px; color: #E3CDDB; }
  .tasto { font-size: 16px; color: var(--testo); min-height: 48px; padding: 0 22px; }
  .chiaro { min-height: 44px; border: 1px solid #fff; background: transparent; color: #fff; padding: 0 16px; }
  .chiaro:hover:not(:disabled) { background: rgba(255, 255, 255, .12); }
  .link { color: #fff; font-size: 16px; }
</style>
