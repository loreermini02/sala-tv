<script>
  // Date in cui l'orario di una regola cambia: vacanze, esami, feste.
  import { GIORNI, aperte, conArt, corto, dataTxt, eccezioneIl, fasceTxt, fineDi, ggDi, giorniTxt, limiteTxt, prossimeFeste, settimana, unisci } from '../lib/orari.js';
  import { nomeE } from '../lib/compatibili.js';
  import { maiuscola } from '../lib/testi.js';
  import { apre } from '../lib/moto.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import EditorGiorno from './EditorGiorno.svelte';
  import Icona from './Icona.svelte';
  import Interruttore from './Interruttore.svelte';
  // salvata: la regola senza la bozza, per dire se l'eccezione è in corso. conAnche: si può copiare nelle altre regole.
  let { e, r, salvata, conAnche, aperta, apri, metti, elimina } = $props();
  let oggi = $derived(tempo.giorno), prossime = $derived(e.feste ? prossimeFeste(oggi) : []), mie = $derived(prossime.filter((f) => !e.escluse.includes(f[1]))), fine = $derived(e.feste ? '' : fineDi(e)), gg = $derived(ggDi(e));
  let quando = $derived((e.feste ? (mie.length ? (mie.length === 1 ? '1 giorno' : mie.length + ' giorni') + ' l’anno, prossima ' + mie[0][1] : 'Nessuna festa scelta') : fine === e.dal ? maiuscola(GIORNI[settimana(e.dal)]) + ' ' + dataTxt(e.dal, oggi) : maiuscola(conArt('da', e.dal, oggi)) + ' ' + conArt('a', fine, oggi))
    + (gg.length && gg.length < 7 ? ', ' + giorniTxt(gg, 'solo ') : '') + (e.ogniAnno ? ', ogni anno' : fine && fine < oggi ? ', passata' : ''));
  let segno = $derived(!e.attiva ? 'Spenta' : salvata?.attiva && salvata.giorni[settimana(oggi)].attivo && eccezioneIl(salvata, oggi)?.id === e.id ? 'In corso' : '');
  const giorno = (t) => /^\d{4}-\d\d-\d\d$/.test(t) && !t.startsWith('0');
  const dal = (t) => { if (giorno(t)) metti({ dal: t, al: fine === e.dal || fine < t ? t : fine }); }, al = (t) => { if (giorno(t)) metti({ al: t, dal: t < e.dal ? t : e.dal }); };
  const scegliGiorno = (i) => { const l = gg.includes(i) ? gg.filter((x) => x !== i) : [...gg, i].sort(); metti({ gg: l.length === 7 ? undefined : l }); };
</script>
<div class="una">
  <button class="testa" aria-expanded={aperta} onclick={apri}><span class="cosa"><strong>{nomeE(e)}<Icona nome={aperta ? 'su' : 'giu'} lato={14} spesso={2.6} /></strong><span class="nota">{quando}</span></span>
    <span class="come"><strong>{e.pausa ? 'Niente video' : maiuscola(fasceTxt(unisci(aperte(e))))}{limiteTxt(e)}</strong>{#if segno}<span>{segno}</span>{/if}</span></button>
  {#if aperta}<div class="dentro" transition:apre>
    <Interruttore riga forte si={e.attiva} cambia={(attiva) => metti({ attiva })} testo="Eccezione attiva" />
    {#if e.feste}
      <div><strong>Quali feste</strong><div class="fila">{#each prossime as [g, n] (g)}<button class="scegli" aria-pressed={!e.escluse.includes(n)} onclick={() => metti({ escluse: e.escluse.includes(n) ? e.escluse.filter((x) => x !== n) : [...e.escluse, n] })}>{n}, {dataTxt(g, oggi)}</button>{/each}</div></div>
    {:else}
      <input class="campo" type="text" autocomplete="off" maxlength="60" value={e.nome} oninput={(ev) => metti({ nome: ev.target.value })} aria-label="Nome dell’eccezione" placeholder="Nome, per esempio Vacanze">
      <div class="date"><label>Dal<input class="campo" type="date" value={e.dal} onchange={(ev) => dal(ev.target.value)}></label><label>Al, compreso<input class="campo" type="date" value={fine} onchange={(ev) => al(ev.target.value)}></label></div>
      <div class="fila" role="group" aria-label="In quali giorni della settimana">{#each GIORNI as n, i (n)}{#if r.giorni[i].attivo}<button class="scegli stretto" aria-pressed={gg.includes(i)} aria-label={n} onclick={() => scegliGiorno(i)}>{corto(i)}</button>{/if}{/each}</div>
      <div><Interruttore riga si={!!e.ogniAnno} cambia={(ogniAnno) => metti({ ogniAnno })} testo="Ripeti ogni anno" />
        {#if conAnche}<Interruttore riga si={!!e.anche} cambia={(anche) => metti({ anche })} testo="Aggiungi anche alle altre regole" nota="Con lo stesso orario" />{/if}</div>
    {/if}
    <div class="orario"><Interruttore riga forte si={e.pausa} cambia={(pausa) => metti({ pausa })} testo="Niente video" nota="In queste date i video non partono" />
      {#if !e.pausa}<EditorGiorno g={e} {metti} />{/if}</div>
    <button class="link via" onclick={elimina}>Elimina eccezione</button>
  </div>{/if}
</div>
<style>
  .una { border-top: 1px solid var(--riga); }
  .testa { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; padding: 8px 0; }
  .testa:hover .cosa strong { color: var(--prugna3); }
  .cosa { flex: 1; min-width: 0; }
  .cosa strong { display: flex; align-items: center; gap: 8px; font-weight: 600; overflow-wrap: anywhere; }
  .cosa .nota { display: block; }
  .come { flex: none; max-width: 46%; text-align: right; font-size: 14px; }
  .come strong { display: block; font-weight: 600; }
  .come span { color: var(--tenue); }
  .dentro { display: flex; flex-direction: column; gap: 16px; border-radius: 12px; background: var(--riquadro); padding: 14px; margin: 4px 0 14px; }
  .dentro strong + .fila { padding-top: 8px; }
  .campo { height: 44px; }
  .date { display: flex; flex-wrap: wrap; gap: 8px 12px; }
  .date label { flex: 1 1 130px; font-size: 14px; color: var(--tenue); }
  .date .campo { display: block; margin-top: 2px; padding: 0 10px; font-size: 16px; color: var(--testo); }
  .orario { display: flex; flex-direction: column; gap: 16px; border-top: 1px solid #D9C6D3; padding-top: 12px; }
  .via { align-self: flex-start; }
</style>
