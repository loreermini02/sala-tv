<script>
  // Una regola: chiusa dice cosa vale oggi, aperta si modifica in bozza. Vale solo dopo "Salva".
  import { sala } from '../lib/sala.svelte.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { FESTIVI, GIORNI, colore, conArt, copre, corto, eccezioneIl, fasceTxt, finoA, ore, piuGiorni, settimana, valeIl } from '../lib/orari.js';
  import { eccezioneNuova, nomeE, urti } from '../lib/compatibili.js';
  import { elenco, piano } from '../lib/testi.js';
  import { apre } from '../lib/moto.js';
  import Eccezione from './Eccezione.svelte';
  import Icona from './Icona.svelte';
  import Interruttore from './Interruttore.svelte';
  import Logo from './Logo.svelte';
  import Settimana from './Settimana.svelte';
  let { salvata, r, inBozza, nuova, aperta, no, nome, guaio, salvo, avvisa, apri, metti, salva, annulla, elimina, tieni } = $props();
  let cerca = $state(''), eccezione = $state(null), conferma = $state(false), oggi = $derived(tempo.giorno), regole = $derived(tempo.scelte.ora);
  const can = (id) => sala.canaleDi.get(id) || { id, nome: sala.nomeCanale(id) }, nomeC = (id) => can(id).nome;
  // Che cosa succede oggi, in una riga; e se la regola è attiva o in pausa, con il perché.
  let stato = $derived.by(() => {
    if (nuova) return { txt: 'Da salvare' };
    const canale = salvata.generale ? null : salvata.canali[0], vale = valeIl(salvata, canale, oggi), e = vale && eccezioneIl(salvata, oggi), x = vale ? tempo.k.oggiDi(salvata) : null, fine = e ? finoA(e, oggi) : '';
    const c = x?.c, orari = x && fasceTxt(x.fasce), riga = !vale ? (salvata.attiva ? 'Oggi non vale' : '') : c.giorno.pausa ? 'Oggi niente video' : !x.fasce.length ? 'Oggi nessuna fascia' : 'Oggi puoi guardare' + (orari === 'tutto il giorno' ? ' ' : ': ') + orari + (x.tetto === Infinity ? ', senza limite' : ', ' + c.usati + ' di ' + x.tetto + ' min usati') + (x.anche ? '. Fino a mezzanotte conta anche «' + x.anche + '»' : '');
    return !salvata.attiva ? { txt: 'In pausa', perche: 'L’hai messa in pausa tu. I suoi canali seguono «' + nome(regole.at(-1)) + '».' } : e ? { txt: 'In pausa', perche: 'Eccezione in corso: «' + nomeE(e) + '», ' + (fine === oggi ? 'solo oggi.' : 'fino ' + conArt('a', fine, oggi) + '.'), riga } : { txt: 'Attiva', si: true, riga };
  });
  let domani = $derived(!nuova && tempo.k.daDomani(salvata, sala.seguiti.map((c) => c.id)));
  // I canali che si possono aggiungere: prima quelli liberi, poi quelli già presi a quell'ora.
  let presi = $derived(aperta && !r.generale ? urti({ ...r, attiva: true, canali: sala.seguiti.map((c) => c.id) }, regole, oggi) : []);
  const dove = (id) => { const x = presi.find((y) => y.canali.includes(id)); if (x) return 'già in «' + nome(x.o) + '» a quell’ora'; const l = regole.filter((o) => o.id !== r.id && o.canali.includes(id)); return l.length ? 'anche in ' + elenco(l.map((o) => '«' + nome(o) + '»')) : ''; };
  let altri = $derived(aperta && !r.generale ? sala.seguiti.filter((c) => !r.canali.includes(c.id) && (' ' + piano(c.nome)).includes(' ' + piano(cerca).trim())).map((c) => ({ c, dove: dove(c.id), preso: presi.some((y) => y.canali.includes(c.id)) })).sort((a, b) => a.preso - b.preso) : []);
  const mettiGiorni = (ii, d) => metti({ giorni: r.giorni.map((g, i) => ii.includes(i) ? { ...g, ...d } : g) });
  const mettiE = (id, d) => metti({ eccezioni: r.eccezioni.map((x) => x.id === id ? { ...x, ...d } : x) });
  // Comincia dal primo giorno libero, con lo stesso orario di quel giorno.
  function nuovaEccezione() {
    let dal = piuGiorni(oggi, 1);
    for (let n = 1; n < 400; n++) { const g = piuGiorni(oggi, n); if (r.giorni[settimana(g)].attivo && !r.eccezioni.some((e) => e.attiva && !e.feste && copre(e, g))) { dal = g; break; } }
    const id = crypto.randomUUID().slice(0, 8), { attivo, ...g } = r.giorni[settimana(dal)];
    metti({ eccezioni: [{ id, nome: '', dal, al: dal, ogniAnno: false, ...g, pausa: false, attiva: true }, ...r.eccezioni] }); eccezione = id;
  }
</script>
<article id="regola-{r.id}">
  <button class="testa" aria-expanded={aperta} onclick={apri}><i class="tinta" style:background={colore(r)}></i>
    <span class="cosa"><span class="titolo">{nome(r)}<Icona nome={aperta ? 'su' : 'giu'} lato={14} spesso={2.6} /></span>
      <span class="canali">{#if r.generale}{regole.length > 1 ? 'Tutto quello che non ha una regola sua' : 'Vale per tutto'}{:else if !r.canali.length}Nessun canale scelto{:else}{#each r.canali.slice(0, 5) as id (id)}<Logo c={can(id)} lato={24} />{/each}<span>{r.canali.slice(0, 3).map(nomeC).join(', ')}{r.canali.length > 3 ? ' e altri ' + (r.canali.length - 3) : ''}</span>{/if}</span>
      {#if stato.perche}<span class="perche">{stato.perche}</span>{/if}{#if stato.riga}<span class="oggi">{stato.riga}</span>{/if}</span>
    <span class={['stato', { si: stato.si, nuova }]}>{stato.txt}</span></button>
  {#if domani}<div class="avviso" role="status">Quello che hai allargato vale da domani.</div>{/if}
  {#if aperta}<div class="dentro" transition:apre>
    {#if !r.generale}
      <div><Interruttore riga forte si={r.attiva} cambia={(attiva) => metti({ attiva })} testo="Regola attiva" nota="Se la metti in pausa, i suoi canali seguono «{nome(regole.at(-1))}»" />
        <input class="campo nome" type="text" autocomplete="off" maxlength="60" value={r.nome} oninput={(e) => metti({ nome: e.target.value })} aria-label="Nome della regola" placeholder="Nome, per esempio Musica"></div>
      <div><strong>Canali</strong>
        {#if r.canali.length}<div class="fila scelti">{#each r.canali as id (id)}<button class="scelto" aria-label="Togli {nomeC(id)}" onclick={() => metti({ canali: r.canali.filter((x) => x !== id) })}><Logo c={can(id)} lato={28} />{nomeC(id)}<Icona nome="via" lato={14} spesso={2.6} /></button>{/each}</div>{/if}
        <input class="campo" type="text" autocomplete="off" bind:value={cerca} aria-label="Cerca tra i canali che segui" placeholder="Aggiungi un canale che segui">
        <div class="fila altri">{#each altri.slice(0, 6) as x (x.c.id)}<button class={['altro', { preso: x.preso }]} onclick={() => { metti({ canali: [...r.canali, x.c.id] }); cerca = ''; }}><Icona nome="piu" lato={14} spesso={2.6} /><Logo c={x.c} lato={28} /><span>{x.c.nome}{#if x.dove}<small>{x.dove}</small>{/if}</span></button>{/each}</div>
        {#if altri.length > 6}<div class="nota">E altri {altri.length - 6}: cercali per nome.</div>{:else if !altri.length}<div class="nota">{cerca ? 'Nessun canale con questo nome.' : sala.seguiti.length ? 'Ci sono già tutti.' : 'Non segui ancora nessun canale.'}</div>{/if}</div>
    {/if}
    <div><strong>Giorni e orari</strong>
      {#if !r.generale}<div class="fila giorni" role="group" aria-label="In quali giorni vale">{#each GIORNI as n, i (n)}<button class="scegli stretto" aria-pressed={r.giorni[i].attivo} aria-label={n} onclick={() => mettiGiorni([i], { attivo: !r.giorni[i].attivo })}>{corto(i)}</button>{/each}</div>{/if}
      <Settimana giorni={r.giorni} cambia={mettiGiorni} colore={colore(r)} /><div class="nota">Dove è colorato puoi guardare. Tocca un giorno per cambiarlo.</div></div>
    <div><div class="capo"><div><strong>Eccezioni</strong>{#if !r.eccezioni.length}<div class="nota">Date in cui l’orario cambia, come vacanze o esami.</div>{/if}</div>
        <div class="fila">{#if r.generale && !r.eccezioni.some((e) => e.feste)}<button class="link" onclick={() => { metti({ eccezioni: [...r.eccezioni, FESTIVI] }); eccezione = 'feste'; }}>Festività italiane</button>{/if}<button class="link" onclick={nuovaEccezione}>Aggiungi eccezione</button></div></div>
      {#each r.eccezioni as e (e.id)}<Eccezione {e} {r} salvata={nuova ? null : salvata} conAnche={!e.feste && eccezioneNuova(regole, r, e) && regole.some((o) => o.id !== r.id)} aperta={eccezione === e.id} apri={() => { eccezione = eccezione === e.id ? null : e.id; }} metti={(d) => mettiE(e.id, d)} elimina={() => { metti({ eccezioni: r.eccezioni.filter((x) => x.id !== e.id) }); }} />{/each}</div>
    {#if inBozza}<div class="piede">
      {#if guaio === 'altrove'}<div class="male" role="alert"><strong>Questa regola è cambiata su un altro dispositivo</strong><div>Quale tieni?</div><div class="fila"><button class="tasto bianco" disabled={salvo} onclick={() => tieni(true)}>Questa</button><button class="tasto bianco" disabled={salvo} onclick={() => tieni(false)}>L’altra</button></div></div>
      {:else}
        {#if no}<div class="male" role="alert"><strong>Così non si può salvare</strong><div>{no.txt}</div>{#if no.rimedio}<button class="tasto bianco" disabled={salvo} onclick={() => salva(no.togli)}>{no.rimedio}</button>{/if}</div>{/if}
        {#if guaio === 'rete'}<div class="male" role="alert"><strong>Non salvata</strong><div>Supabase non risponde. Le modifiche sono ancora qui e per ora vale la regola di prima.</div></div>{/if}
        {#if avvisa}<div class="prima" role="status">Prima salva o annulla questa.</div>{/if}
        <div class="fila salva">{#if !no}<button class="tasto forte" disabled={salvo} onclick={() => salva()}>{salvo ? 'Salvo…' : guaio === 'rete' ? 'Riprova' : nuova ? 'Salva regola' : 'Salva le modifiche'}</button>{/if}<button class="link" onclick={annulla}>Annulla</button></div>
      {/if}</div>
    {:else if !r.generale}
      {#if conferma}<div class="fila elimina" role="alert"><strong>Elimini «{nome(r)}»?</strong><button class="tasto rosso" disabled={salvo} onclick={elimina}>Elimina</button><button class="link" onclick={() => { conferma = false; }}>Tienila</button></div>
      {:else}<button class="link inizio" onclick={() => { conferma = true; }}>Elimina regola</button>{/if}
    {/if}
  </div>{/if}
</article>
<style>
  article { display: flow-root; margin-bottom: 12px; border-radius: 12px; background: #fff; box-shadow: 0 0 0 1px #DCC9D6; scroll-margin-top: 16px; }
  .testa { display: flex; align-items: flex-start; gap: 12px; width: 100%; padding: 14px; }
  .testa:hover .titolo { color: var(--prugna3); }
  .tinta { flex: none; width: 14px; height: 14px; margin-top: 5px; border-radius: 4px; }
  .cosa { flex: 1; min-width: 0; }
  .titolo { display: flex; align-items: center; gap: 8px; font: 700 19px/1.25 var(--titoli); overflow-wrap: anywhere; }
  .canali { display: flex; align-items: center; gap: 4px; padding-top: 4px; color: var(--tenue); }
  .canali span { min-width: 0; padding-left: 6px; }
  .perche, .oggi { display: block; padding-top: 6px; }
  .oggi { font-weight: 600; }
  .stato { flex: none; border-radius: 8px; padding: 3px 10px; background: var(--avviso); font-size: 14px; font-weight: 600; }
  .stato.si { background: var(--prugna3); color: #fff; }
  .stato.nuova { background: var(--soffice); color: var(--tenue); }
  .avviso { margin: 0 14px 14px; border-radius: 8px; background: var(--riquadro); padding: 8px 12px; font-size: 14px; font-weight: 600; }
  .dentro { display: flex; flex-direction: column; gap: 22px; border-top: 1px solid var(--riga); padding: 14px; }
  .campo { height: 44px; }
  .nome { margin-top: 10px; font-weight: 600; }
  .scelti { padding: 8px 0 10px; }
  strong + .campo { margin-top: 8px; }
  .scelto, .altro { display: flex; align-items: center; gap: 8px; min-height: 44px; border-radius: 10px; padding: 0 12px 0 8px; font-size: 15px; font-weight: 600; }
  .scelto { background: var(--prugna3); color: #fff; }
  .scelto:hover { background: #6B2456; }
  .altri { padding-top: 10px; }
  .altro { box-shadow: inset 0 0 0 1px var(--bordo); padding: 0 14px 0 12px; }
  .altro:hover { background: var(--riquadro); }
  .preso { color: var(--tenue2); }
  small { display: block; font-size: 13px; font-weight: 400; }
  .altri + .nota { padding-top: 8px; }
  .giorni { gap: 6px; padding: 8px 0 12px; }
  .capo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 12px; }
  .capo .fila { gap: 18px; }
  .piede { position: sticky; bottom: 0; z-index: 2; margin: 0 -14px -14px; border-top: 1px solid var(--riga); border-radius: 0 0 12px 12px; background: #fff; padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
  .male { border-radius: 8px; background: var(--avviso); padding: 10px 12px; }
  .male .tasto { margin-top: 8px; text-align: left; }
  .bianco { background: #fff; }
  .prima { font-size: 14px; font-weight: 600; }
  .salva, .elimina { gap: 8px 20px; }
  .rosso { background: #A83A26; color: #fff; }
  .rosso:hover:not(:disabled) { background: #8F2F1E; }
  .inizio { align-self: flex-start; }
</style>
