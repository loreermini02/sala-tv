<script>
  // La settimana vera: una riga per regola, con le eccezioni nei loro giorni. Una regola in bozza si vede già come diventerebbe.
  import { GIORNI, aperte, colore, conArt, corto, eccezioneIl, fasciaTxt, festa, hh, limiteDi, oltre, ore, piuGiorni, settimana, taglia, unisci } from '../lib/orari.js';
  import { nomeE } from '../lib/compatibili.js';
  import { maiuscola } from '../lib/testi.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import Icona from './Icona.svelte';
  let { regole, bozza, nome, apri } = $props();
  let n = $state(0), oggi = $derived(tempo.giorno), lun = $derived(piuGiorni(oggi, n * 7 - settimana(oggi))), date = $derived(GIORNI.map((_, i) => piuGiorni(lun, i)));
  const corta = (f) => fasciaTxt(f).replace(/:00/g, '');
  function cella(r, iso) {
    const qui = iso === oggi, i = settimana(iso);
    if (!r.giorni[i].attivo) return { qui, vuota: true, testo: 'non vale', ecc: '' };
    const e = eccezioneIl(r, iso), v = e || r.giorni[i], ieri = piuGiorni(iso, -1), j = settimana(ieri), vi = r.giorni[j].attivo ? eccezioneIl(r, ieri) || r.giorni[j] : null;
    // Oggi conta quello che vale davvero: ciò che si è allargato parte da domani.
    const c = qui && bozza?.id !== r.id ? tempo.k.oggiDi(r) : null, ff = c ? c.fasce : aperte(v), tetto = c ? c.tetto : limiteDi(v), ecc = e ? (e.feste ? festa(e, iso)[1] : nomeE(e)) : '';
    const orari = !ff.length ? ['niente video'] : ff.some((f) => f[1] - f[0] >= 1440) ? [r.temi ? 'senza orari' : 'sempre'] : ff.map(corta), limite = !ff.length ? '' : tetto === Infinity ? 'senza limite' : ore(tetto);
    return { qui, niente: !ff.length, pezzi: unisci([...taglia(ff), ...(vi && !c ? oltre(aperte(vi)) : [])]), orari, limite, ecc, testo: orari.join(', ') + (limite ? ', ' + limite : '') + (ecc ? ', ' + ecc : '') };
  }
  // Un'eccezione lunga più giorni è una striscia sola.
  const strisce = (celle) => celle.reduce((l, c, i) => { const u = l.at(-1); if (c.ecc && u && u.nome === c.ecc && u.a === i + 2) u.a++; else if (c.ecc) l.push({ nome: c.ecc, da: i + 2, a: i + 3 }); return l; }, []);
  let righe = $derived(regole.map((r) => { const celle = r.attiva ? date.map((iso) => cella(r, iso)) : []; return { r, celle, ecc: strisce(celle) }; }));
</script>
<section aria-label="La settimana">
  <div class="capo"><div class="quando"><h2>{n === 0 ? 'Questa settimana' : n === 1 ? 'La prossima settimana' : 'Tra ' + n + ' settimane'}</h2><span>{maiuscola(conArt('da', date[0]))} {conArt('a', date[6])}</span></div>
    <div class="frecce">{#if n}<button class="link" onclick={() => { n = 0; }}>Torna a oggi</button>{/if}<button class="tondo" aria-label="Settimana prima" disabled={!n} onclick={() => { n--; }}><Icona nome="sinistra" lato={18} /></button><button class="tondo" aria-label="Settimana dopo" disabled={n >= 52} onclick={() => { n++; }}><Icona nome="destra" lato={18} /></button></div></div>
  <div class="legenda"><span><i class="colori">{#each righe as { r } (r.id)}<b style:background={colore(r)}></b>{/each}</i>Colorato: puoi guardare</span><span><i class="vuoto"></i>Vuoto: i video non partono</span><span><i class="linea"></i>Adesso</span></div>
  <div class="scorri">{#key n}<div class={{ entra: n > 0 }}>
    <div class="griglia7 testa" aria-hidden="true"><span></span>{#each date as iso, i (iso)}<span class={{ oggi: iso === oggi }}>{corto(i)} {Number(iso.slice(8))}{#if iso === oggi}<small>Oggi, {hh(tempo.adesso)}</small>{/if}</span>{/each}</div>
    {#each righe as { r, celle, ecc } (r.id)}
      <button class="griglia7 regola" aria-label="Apri «{nome(r)}». {r.attiva ? celle.map((c, i) => maiuscola(GIORNI[i]) + ' ' + c.testo).join('; ') : 'In pausa'}" onclick={() => apri(r.id)}>
        <span class="chi"><i style:background={colore(r)}></i><span>{nome(r)}{#if r.temi}<small>Tema, si aggiunge</small>{/if}{#if bozza?.id === r.id}<small>Da salvare</small>{/if}</span></span>
        {#if !r.attiva}<span class="ferma righini"><b>In pausa</b></span>{/if}
        {#each celle as c, i (i)}<span class={['cella', { oggi: c.qui }]}>
          {#if c.vuota}<span class="tenue">non vale</span>
          {:else}<span class="giorno"><span class={['fondo', { righini: c.niente }]}>{#each c.pezzi as f (f[0])}<b style:left="{f[0] / 14.4}%" style:width="{(f[1] - f[0]) / 14.4}%" style:background={colore(r)}></b>{/each}</span>{#if c.qui}<i class="ora" style:left="{tempo.adesso / 14.4}%"></i>{/if}</span>
            <strong>{#each c.orari as t, k (k)}<span>{t}{k < c.orari.length - 1 ? ',' : ''}</span>{' '}{/each}</strong><span class="tenue">{c.limite}</span>{/if}
        </span>{/each}
        {#each ecc as x (x.da)}<span class="ecc" style:grid-column="{x.da} / {x.a}">{x.nome}</span>{/each}
      </button>
    {/each}
  </div>{/key}</div>
  <div class="nota fine">Ogni barra è un giorno, da mezzanotte a mezzanotte.</div>
</section>
<style>
  section { margin-bottom: 32px; border-radius: 12px; background: #fff; box-shadow: 0 0 0 1px #DCC9D6; padding: 12px 14px; }
  .capo, .quando, .frecce { display: flex; align-items: center; gap: 0 12px; }
  .capo { justify-content: space-between; padding-bottom: 8px; }
  .quando { flex-wrap: wrap; align-items: baseline; color: var(--tenue); }
  .quando h2 { color: var(--testo); }
  .frecce { flex: none; gap: 8px; }
  .frecce .link { padding: 0 8px; }
  .frecce .tondo { background: var(--soffice); }
  .frecce .tondo:disabled { opacity: .3; }
  .legenda { display: flex; flex-wrap: wrap; gap: 4px 22px; padding-bottom: 10px; font-size: 14px; }
  .legenda > span { display: flex; align-items: center; gap: 8px; }
  .legenda i { width: 36px; height: 14px; border-radius: 4px; }
  .colori { display: flex; overflow: hidden; }
  .colori b { flex: 1; }
  .vuoto { background: var(--soffice); box-shadow: inset 0 0 0 1px #DCC9D6; }
  .legenda .linea { width: 2px; height: 18px; border-radius: 0; background: var(--testo); }
  .scorri { overflow-x: auto; }
  .scorri > div { min-width: 760px; }
  .griglia7 { display: grid; grid-template-columns: 150px repeat(7, minmax(0, 1fr)); }
  .testa { font-size: 14px; line-height: 1.25; }
  .testa span { border-radius: 8px 8px 0 0; padding: 4px 5px 6px; font-weight: 500; }
  .testa small { display: block; font-size: 13px; white-space: nowrap; }
  .testa .oggi { font-weight: 700; }
  .oggi { background: #F9F1E9; }
  .regola { align-items: stretch; width: 100%; min-height: 64px; border-top: 1px solid var(--riga); }
  .regola:hover .chi > span { text-decoration: underline; text-underline-offset: 3px; }
  .chi { grid-row: 1 / 3; grid-column: 1; display: flex; gap: 8px; min-width: 0; padding: 9px 10px 9px 0; font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; }
  .chi i { flex: none; width: 12px; height: 12px; margin-top: 5px; border-radius: 3px; }
  .chi small { display: block; font-size: 13px; font-weight: 600; color: var(--tenue); }
  .righini { background: repeating-linear-gradient(135deg, #DCC9D6 0 3px, #fff 3px 8px) !important; }
  .ferma { grid-column: 2 / 9; align-self: center; margin: 0 5px; border-radius: 6px; padding: 7px 10px; }
  .ferma b { border-radius: 6px; background: #fff; padding: 3px 10px; font-size: 14px; font-weight: 600; }
  .cella { grid-row: 1; min-width: 0; padding: 11px 5px 8px; font-size: 13px; line-height: 1.3; }
  .giorno { position: relative; display: block; height: 14px; }
  .fondo { position: absolute; inset: 0; border-radius: 4px; background: var(--soffice); overflow: hidden; }
  .fondo b { position: absolute; top: 0; bottom: 0; border-radius: 3px; }
  .ora { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; background: var(--testo); box-shadow: 0 0 0 1px #fff; }
  .cella strong { display: block; padding-top: 5px; font-weight: 600; }
  .cella strong span { text-wrap: balance; }
  .tenue { display: block; color: var(--tenue); }
  .ecc { grid-row: 2; min-width: 0; margin: 0 5px 9px; border-radius: 6px; background: var(--avviso); padding: 2px 8px; font-size: 13px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
  .fine { border-top: 1px solid var(--riga); padding-top: 8px; }
</style>
