<script>
  import { untrack } from 'svelte';
  import { sala } from '../lib/sala.svelte.js';
  import { indietro, vai, rotta, palco } from '../lib/rotta.svelte.js';
  import { chiedi, collegata, fai, tab, tipoDi } from '../lib/rete.js';
  import { dispositivo } from '../lib/memoria.js';
  import { preparaPlayer } from '../lib/player.js';
  import { durata, minuto, quando, lingua, conSottotitoli } from '../lib/testi.js';
  import { apre } from '../lib/moto.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { motivo, tempo as tempoDi } from '../lib/conti.js';
  import { colore, eccezioneIl } from '../lib/orari.js';
  import { nomeE } from '../lib/compatibili.js';
  import { aggiunte } from '../lib/aggiunte.svelte.js';
  import Extra from '../pezzi/Extra.svelte';
  import Icona from '../pezzi/Icona.svelte';
  import Logo from '../pezzi/Logo.svelte';
  import Copertina from '../pezzi/Copertina.svelte';
  import Segnalibro from '../pezzi/Segnalibro.svelte';
  import Stato from '../pezzi/Stato.svelte';
  let { id, da = '', mini = false } = $props();
  const VELOCITA = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2], OGNI = 15;
  let trovato = $derived(sala.perId.get(id)), altro = $state.raw(null), cercato = $state(false);
  // Il video può uscire dal catalogo mentre va, per esempio smettendo di seguire il canale: qui si tiene com'era.
  let com, tolto = $state(false), v = $derived(com = trovato || altro || com), pronta = $derived(!!v);
  let dove = $state(), modo = $state('carica');   // carica, va, finito, fermo, altrove, rimosso, soloYoutube
  let daDove = '';   // da dove è stato aperto, per le Statistiche: si decide una volta sola, perché poi il canale si può seguire
  let punto = $state(0), vel = $state(1), va = $state(false), appenaVisto = $state(false), dettagli = $state.raw(null), attesa = $state(false);
  // Aperto da una playlist: finito questo, si può passare al prossimo che non si è ancora visto. Da solo non parte niente.
  let lista = $derived(da ? sala.playlist.find((p) => p.id === da) : null), dopo = $derived(lista ? sala.videoDi({ ids: lista.ids.slice(lista.ids.indexOf(id) + 1) }).find((x) => x.stato !== 'visto' && x.stato !== 'rotto') : null);
  let consiglio = $derived(sala.consigli.find((c) => c.video === id && c.esito !== 'non_interessa'));
  let capitoli = $derived(dettagli?.capitoli || []), parte = $derived(capitoli.findLastIndex((c) => c[0] <= punto + 0.5));
  let manca = $derived(v?.durata ? Math.max(0, (v.durata - punto) / vel) : null);
  // La regola che conta per questo video. A tempo scaduto si può finire solo quello che stava già andando.
  let c = $derived(v && tempo.di(v)), scaduto = $derived(!!c && !c.vede(id)), corre = $state(false), finendo = $state(false);
  let nonPuo = $derived(scaduto && !(sala.imp.finisci_video !== false && modo !== 'finito' && (corre || finendo)));
  let regola = $derived(c && (tempo.scelte.ora.find((r) => r.id === c.id) || tempo.scelte.prima.find((r) => r.id === c.id))), ecc = $derived(regola && eccezioneIl(regola, tempo.k.oggi));
  let poi = $derived(c?.fuori ? tempo.k.aperture(c).find((f) => f[0] > tempo.k.adesso) : null), quadro = $derived(c && tempoDi(c, tempo.k.adesso, poi ? poi[0] : null));
  let minuti = $derived(manca == null ? null : Math.ceil(manca / 60)), guasto = $derived(!!FERMI[modo]);
  let vivo = $derived(!!v && !tolto && !nonPuo && (modo === 'carica' || modo === 'va'));
  $effect(() => { palco.vivo = vivo; });
  $effect(() => { tempo.video = v ? { id, canale: v.canale, temi: v.temi, libero: !nonPuo, guasto, minuti, finito: modo === 'finito', vivo } : null; });
  $effect(() => { tempo.suona = va && v ? { video: id, canale: v.canale } : null; });
  const comandi = tempo.player = { ferma: () => p?.pauseVideo?.(), riparti: () => p?.playVideo?.(), chiudi: () => { if (mini) chiudi(); } };
  // Finito il tempo il player si chiude; quando riapre, o con un Time Extra, riprende da dov'era.
  $effect(() => { if (nonPuo && (p || modo === 'carica')) { saluta(); chiudiPlayer(); partito = false; } });
  // In piccolo, finito il tempo, il video se ne va: niente sipario in un angolo, e niente che riparta da solo ore dopo.
  $effect(() => { if (!mini || !nonPuo) return; if (modo !== 'finito' && !tempo.k.generale.chiusa) sala.avverti(motivo(c) + '. Il video si è fermato a ' + minuto(punto) + '.'); chiudi(); });
  const chiudi = () => { palco.id = ''; };
  // Passando da grande a piccolo si segna dov'era: da lì in poi è facile che la Sala venga chiusa.
  $effect(() => { if (mini) untrack(manda); });
  let paga = null, p, giro, secondi = 0, conta = 0, prima = 0, chiuso = false;

  // Un video fuori dalla copia locale, per esempio aperto da un link: si chiede a Supabase.
  $effect(() => { if (sala.fase !== 'dentro' || cercato) return; if (sala.internet) { cercato = true; carica(); } else dettagli ??= aggiunte.senzaRete?.dettagli?.(id) || null; });
  let proprio = $state(false);   // il player lo porta un'aggiunta: va anche senza internet
  async function carica() {
    try {
      await collegata;
      const [r] = await chiedi(tab('video').select('*,di:canali(nome,logo)').eq('id', id));
      if (!r) { modo = 'manca'; return; }
      dettagli = r; if (!trovato) altro = sala.scheda(r);
    } catch (e) { sala.inciampa(e); }
  }
  // Tornata la rete, il video che non era partito ci riprova da solo.
  $effect(() => { if (sala.internet && modo === 'fermo' && caduta) avvia(); caduta = !sala.internet; });
  // Se un'estensione blocca la pubblicità, il player resta nero e non dà nessun errore: si vede solo che il video non va avanti.
  let nero = $state(false), iniziato = false, inizio = 0, fermoDa = 0;
  let partito = $state(false), caduta = false;
  $effect(() => { if (pronta && dove && !partito && !nonPuo && tempo.giorno && modo !== 'finito') { partito = true; avvia(); } });
  // Mentre il pezzo si smonta Svelte fa leggere i valori di prima: se intanto si è aperto un altro video, lo si sa solo un attimo dopo.
  $effect(() => { const f = () => { if (document.hidden) manda(); }; document.addEventListener('visibilitychange', f); addEventListener('pagehide', manda); addEventListener('keydown', tasti);
    return () => { chiuso = true; const suo = id, fermo = !va; queueMicrotask(() => { if (fermo && palco.id === suo && rotta.pagina !== 'video') palco.id = ''; }); saluta(); clearInterval(giro); p?.destroy?.(); tempo.suona = null; tempo.video = null; if (tempo.player === comandi) tempo.player = null; document.removeEventListener('visibilitychange', f); removeEventListener('pagehide', manda); removeEventListener('keydown', tasti); }; });

  function chiudiPlayer() { clearInterval(giro); clearTimeout(lento); p?.destroy?.(); p = null; va = corre = nero = false; if (modo === 'va' || modo === 'carica') modo = 'chiuso'; }
  let lento;
  async function avvia(daCapo = false) {
    if (v.guaio === 'rimosso') { modo = 'rimosso'; return; }
    if (v.guaio === 'solo_youtube') { modo = 'soloYoutube'; return; }
    const x = sala.visioni[id]; modo = 'carica';
    punto = daCapo || !x || x.visto || (v.durata && x.punto > v.durata - 10) ? 0 : x.punto; prima = inizio = punto; iniziato = nero = false; fermoDa = 0;
    let suo, YT;
    try { suo = aggiunte.player?.(v); proprio = !!suo; if (!suo) YT = await preparaPlayer(); } catch { modo = 'fermo'; return; }
    if (chiuso || nonPuo) return;
    scritte = conSottotitoli(v.lingua, sala.imp); zittiti = false;
    const qui = document.createElement('div'); dove.replaceChildren(qui);
    clearTimeout(lento); lento = setTimeout(() => { if (modo === 'carica') modo = 'fermo'; }, 15000);
    const opzioni = { host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%', videoId: id,
      playerVars: { autoplay: 1, start: Math.floor(punto), rel: 0, playsinline: 1, hl: 'it', origin: location.origin, ...(scritte ? { cc_load_policy: 1, cc_lang_pref: sala.imp.sottotitoli_lingua || 'it' } : {}) },
      events: { onReady: () => { if (chiuso) return; clearTimeout(lento); if (modo === 'carica' || modo === 'fermo') modo = 'va'; if (vel !== 1) p.setPlaybackRate(vel); if (consiglio) sala.esito(id, 'aperto'); }, onStateChange: ({ data }) => cambia(data), onPlaybackRateChange: ({ data }) => { vel = data; }, onApiChange: zitti, onError: ({ data }) => rotto(data) } };
    p = suo ? suo(qui, opzioni) : new YT.Player(qui, opzioni);
    clearInterval(giro); giro = setInterval(batti, 1000);
  }
  // YouTube accende i sottotitoli da solo secondo le preferenze del browser, e non ha un parametro per tenerli spenti: si spengono appena compaiono.
  // Passati i primi secondi non si toccano più, così chi li vuole li accende dal player.
  let scritte = false, zittiti = false;
  function zitti() {
    if (scritte || punto > inizio + (zittiti ? 4 : 30)) return;
    try { if (!p?.getOptions?.()?.includes('captions')) return; p.setOption('captions', 'track', {}); p.unloadModule('captions'); zittiti = true; } catch { /* il modulo non è ancora pronto: si riprova al secondo dopo */ }
  }
  function cambia(s) {
    va = s === 1; corre = s === 1 || s === 3;
    if (s === 1) zitti();
    if (s === 2) manda();
    if (s === 0) { punto = v.durata || p.getDuration(); manda(); modo = 'finito'; finendo = false; clearInterval(giro); p.destroy(); p = null; }
  }
  // Contano i secondi davvero in riproduzione, non quelli in pausa o in caricamento.
  function batti() {
    if (!p?.getCurrentTime) return;
    punto = p.getCurrentTime() || punto;
    zitti();
    if (!iniziato) { iniziato = punto > inizio + 1; nero = !iniziato && modo === 'va' && ++fermoDa >= 12; }
    if (!va) return;
    if (scaduto) finendo = true;
    // Se cambia chi paga, per esempio finito il limite comincia un Time Extra, i secondi di prima si mandano a parte.
    const chi = tempo.guarda(v); if (paga && secondi && JSON.stringify(chi) !== JSON.stringify(paga)) manda();
    paga = chi; secondi++; if (++conta >= OGNI || tempo.parte) manda();
  }
  async function manda() {
    if (!secondi && Math.abs(punto - prima) < 1) return;
    daDove ||= da ? 'playlist' : palco.trovato ? 'ricerca' : v.seguito ? 'canale' : v.origine === 'singolo' ? 'ricerca' : 'suggeriti';
    const dati = { p_video: id, p_regole: paga?.regole || [], p_extra: paga?.extra || [], p_secondi: secondi, p_punto: Math.floor(punto), p_dispositivo: dispositivo(), p_via: daDove };
    const ora = { p_giorno: tempo.giorno, p_fine: new Date(tempo.ms()).toISOString() }, x = { video: id, visto: null, ...sala.visioni[id] }, soglia = v.durata && punto * 100 >= v.durata * sala.imp.soglia_visto;
    if (soglia && !x.visto) { appenaVisto = true; x.visto = new Date().toISOString(); }
    sala.visioni = { ...sala.visioni, [id]: { ...x, punto: dati.p_punto, guardati: (x.guardati || 0) + secondi, ultima: new Date().toISOString() } };
    if (!tolto && !sala.video.some((y) => y.id === id)) { const c = consiglio?.dati || dettagli; if (c) sala.video = [c, ...sala.video]; }
    secondi = 0; conta = 0; prima = punto; sala.ricorda();
    if (!sala.internet) { sala.salva({ f: 'segna', v: { ...dati, ...ora } }); return; }
    try { if (await fai('segna', dati) === false && !chiuso) { p?.pauseVideo?.(); modo = 'altrove'; } }
    catch (e) { if (tipoDi(e) === 'rete') sala.salva({ f: 'segna', v: { ...dati, ...ora } }); else sala.inciampa(e); }
  }
  // Se a fermarlo è il tempo finito si segna, così poi non sembra un video lasciato a metà.
  const saluta = () => { const tempo = p && iniziato && scaduto && modo !== 'finito'; return manda().then(() => { if (tempo) sala.fermato(id); }); };
  function rotto(n) {
    va = corre = false;
    if (n === 100) { modo = 'rimosso'; sala.modifica(id, { stato: 'rimosso' }); sala.salva({ t: 'video', a: 'update', v: { stato: 'rimosso' }, dove: { id } }); }
    else if (n === 101 || n === 150) modo = 'soloYoutube';
    else modo = 'fermo';
  }
  async function guardaQui() { try { await fai('guarda_qui', { p_dispositivo: dispositivo() }); modo = 'va'; p?.playVideo(); } catch (e) { sala.inciampa(e); } }
  const salta = (s) => { punto = s; if (!iniziato) inizio = s; p?.seekTo(s, true); p?.playVideo(); };
  const velocita = (d) => { const n = VELOCITA[Math.min(6, Math.max(0, VELOCITA.indexOf(vel) + d))] ?? 1; vel = d ? n : 1; p?.setPlaybackRate(vel); };
  function tasti(e) {
    // K e I valgono anche dopo un clic su un link o un pulsante, che col fuoco si tengono solo spazio e frecce.
    if (e.target.closest?.(['k', 'i'].includes(e.key) ? 'input,textarea,select,[contenteditable]' : 'input,textarea,select,button,a') || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.key === 'i') { e.preventDefault(); mini ? ingrandisci() : indietro(); return; }
    if (!p) return;
    if (mini && e.key !== 'k') return;   // in piccolo spazio e frecce servono alla pagina
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); va ? p.pauseVideo() : p.playVideo(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); salta(Math.max(0, punto + (e.key === 'ArrowLeft' ? -10 : 10))); }
  }
  const ingrandisci = () => vai('video/' + id + (da ? '/' + da : ''));
  const prossimo = () => vai('video/' + dopo.id + '/' + da);
  const via = () => { tolto = true; palco.vivo = false; mini ? chiudi() : indietro(); };
  const togli = () => { sala.togli(v); via(); };
  const nonMiPiace = () => { sala.esito(id, 'non_interessa'); via(); };
  async function segui() { attesa = true; try { await sala.segui((await fai('trova_canale', { p_testo: v.canale })) || { id: v.canale, nome: v.nome, logo: v.logo }); sala.avverti('Ora segui ' + v.nome + '.'); } catch { sala.avverti('Non sono riuscita a seguire il canale. Riprova tra poco.'); } attesa = false; }
  const FERMI = { fermo: ['Il player di YouTube non parte', 'Forse manca la rete, o un’estensione del browser blocca YouTube. Controlla e riprova.'], rimosso: ['Questo video non c’è più', 'Chi l’ha pubblicato l’ha rimosso o reso privato.'], soloYoutube: ['Si può vedere solo su YouTube', 'Chi l’ha pubblicato non permette di guardarlo fuori da YouTube.'], manca: ['Questo video non è nella Sala', 'Forse l’hai tolto, o non è più tra i suggeriti.'], altrove: ['Stai già guardando altrove', 'I video partono in un posto solo per volta: forse la Sala è aperta in un’altra scheda o su un altro dispositivo. Se continui qui, di là si ferma.'] };
</script>
<section aria-label={mini ? 'Mini-Player' : 'Video'} class={mini ? 'mini' : 'entra'}>
  {#if !mini}<div class="barra"><button class="torna" onclick={indietro}><Icona nome="sinistra" lato={20} />Indietro</button>
    {#if c && regola}<div class="quanto"><span>{#each quadro.pezzi as x (x.sotto)}<b class={{ poco: x.poco }}>{x.riga}</b>{:else}{#if !nonPuo}<b>Senza limiti</b>{/if}{/each}</span>{#if tempo.k.piu || ecc}<span class="vale">{c.tutti.length > 1 ? 'Valgono insieme:' : 'Regola:'}{#each c.tutti as x (x.id)}{const r = $derived(tempo.regola(x.id))}{#if r}<span class="una"><i style:background={colore(r)}></i>{tempo.k.nome(r)}{r.id === regola.id && ecc ? ', ' + nomeE(ecc) : ''}</span>{/if}{/each}</span>{/if}</div>{/if}</div>{/if}
  <div class="palco">
    <div class="player">
      {#if v && modo === 'carica'}<div class="sotto"><Copertina {v} grande subito /></div>{/if}
      <div class={['qui', { via: nonPuo || modo !== 'va' && modo !== 'carica' || (!sala.internet && !va && !proprio) }]} bind:this={dove}></div>
      {#if nonPuo && !guasto}
        <div class="chiuso entra" role="status"><div class="velo"><div><strong>{motivo(c)}</strong><h2>{tempo.k.riapre(c).riapre}</h2></div><Extra {c} /></div></div>
      {:else if modo === 'finito'}
        <div class="fermo entra"><h2>Finito. Non parte nient’altro.</h2><div class="fila">{#if dopo}<button class="tasto forte" onclick={prossimo}>Prossimo in playlist</button>{/if}<button class={['tasto', dopo ? 'scuro' : 'forte']} onclick={mini ? chiudi : indietro}>{mini ? 'Chiudi' : 'Torna indietro'}</button><button class="tasto scuro" onclick={() => avvia(true)}>Guarda di nuovo</button></div></div>
      {:else if !sala.internet && !va && !proprio}
        <div class="fermo entra" role="status"><h2>Manca la connessione</h2><p>{punto > 20 ? 'Quando torna, riprendi da ' + minuto(punto) + '.' : 'Quando torna, puoi guardarlo.'}</p></div>
      {:else if FERMI[modo]}
        <div class="fermo entra" role="status"><h2>{FERMI[modo][0]}</h2><p>{FERMI[modo][1]}</p><div class="fila">
          {#if modo === 'fermo'}<button class="tasto forte" onclick={() => avvia()}>Riprova</button>{:else if modo === 'altrove'}<button class="tasto forte" onclick={guardaQui}>Guarda qui</button>{:else if modo === 'manca'}<button class="tasto forte" onclick={() => vai('home')}>Vai alla Home</button>{:else}<button class="tasto forte" onclick={togli}>Togli dalla Sala</button>{#if dopo}<button class="tasto scuro" onclick={prossimo}>Prossimo in playlist</button>{/if}{/if}</div></div>
      {/if}
    </div>
    {#if mini}
      <div class="piccoli"><div class="che"><a href="#/video/{id}{da ? '/' + da : ''}">{v?.titolo || 'Video'}</a><span>{modo === 'finito' ? 'Finito' : manca == null ? v?.nome || '' : manca < 60 ? 'Manca meno di un minuto' : 'Mancano ' + durata(manca)}</span></div>
        <button class="tondo" aria-label="Ingrandisci il video" title="Ingrandisci (I)" onclick={ingrandisci}><Icona nome="ingrandisci" /></button><button class="tondo" aria-label="Chiudi il video" title="Chiudi" onclick={chiudi}><Icona nome="via" /></button></div>
    {:else if v}
      <div class="comandi">
        <div class="vel" role="group" aria-label="Velocità"><button aria-label="Rallenta" disabled={vel <= .5} onclick={() => velocita(-1)}>−</button><button class="ora" aria-label="Velocità {vel}, torna normale" onclick={() => velocita(0)}>{String(vel).replace('.', ',')}×</button><button aria-label="Accelera" disabled={vel >= 2} onclick={() => velocita(1)}>+</button></div>
        <span class="manca">{modo === 'finito' ? 'Finito' : manca != null ? (manca < 60 ? 'Manca meno di un minuto' : 'Mancano ' + durata(manca)) + (vel !== 1 ? ' a questa velocità' : '') + (!scaduto && c && minuti > c.puoi ? ', ma oggi te ne restano ' + c.puoi + ' min' : '') : ''}</span>
        {#if vivo}<button class="tasto scuro riduci" title="Mini-Player (I)" onclick={indietro}><Icona nome="riduci" />Mini-Player</button>{/if}
        {#if sala.fase === 'dentro'}<span class="segna"><Segnalibro {v} testo="Playlist" /></span>{/if}
      </div>
      {#if nero && sala.internet && !proprio}<div class="nero" role="status" transition:apre><div><strong>Vedi lo schermo nero?</strong> Forse un’estensione che blocca le pubblicità ferma anche il video. Disattivala per questo sito, poi ricarica.</div><button class="tasto" onclick={() => location.reload()}>Ricarica</button></div>{/if}
      {#if appenaVisto && modo !== 'finito'}<div class="appena" role="status" transition:apre>Hai superato il {sala.imp.soglia_visto}%: il video ora conta come visto.</div>{/if}
      <div class="info">
        <div>
          <h1>{v.titolo}</h1>
          <div class="fila chi"><a href="#/canale/{v.canale}"><Logo c={{ nome: v.nome, logo: v.logo }} /><strong>{v.nome}</strong></a>{#if !v.seguito && sala.fase === 'dentro'}<button class="tasto scuro" disabled={attesa} onclick={segui}>{attesa ? 'Un momento…' : 'Segui il canale'}</button>{/if}</div>
          {#if capitoli.length}<h2>Le parti del video</h2><div class="parti">{#each capitoli as [s, nome], i (i)}<button class={{ adesso: i === parte && punto > 0 }} onclick={() => salta(s)}><span>{minuto(s)}</span>{nome}</button>{/each}</div>{/if}
          {#if dettagli?.descrizione}<details><summary>Descrizione</summary><div class="descr">{dettagli.descrizione}</div></details>{/if}
        </div>
        <aside>
          {#if consiglio}<div class="fatto"><span>Perché è qui</span><strong>È in tema con {sala.temaDi.get(consiglio.tema)?.nome}{#if consiglio.perche}<small class="motivo">{sala.motivo(consiglio.perche)}</small>{/if}</strong></div>{/if}
          <div class="fatto"><span>Dura</span><strong>{durata(v.durata)}</strong></div>
          <div class="fatto"><span>Uscito</span><strong>{quando(v.pubblicato)}</strong></div>
          {#if v.lingua}<div class="fatto"><span>Lingua</span><strong>{lingua(v.lingua)}</strong></div>{/if}
          <div class="fatto"><span>Playlist</span><strong>{sala.playlist.filter((p) => p.ids.includes(id)).map((p) => p.nome).join(', ') || 'Nessuna'}</strong></div>
          <div class="fatto"><span>Stato</span><Stato {v} lungo /></div>
          <div class="fatto temi"><span>Di cosa parla</span><div>{#each v.top.slice(0, 4).filter((t) => t[1] >= 3) as [t, q] (t)}<div class="tema"><span>{sala.temaDi.get(t)?.nome}</span><b>{q}%</b><i><i style:width="{q}%"></i></i></div>{:else}<strong>Non ancora riconosciuto</strong>{/each}{#if v.top.length}<small>{v.top[0][1] < 30 ? 'Nessun tema prevale. ' : ''}Percentuali calcolate dalla Sala, non da YouTube.</small>{/if}</div></div>
          <div class="fila azioni">
            <button class="link" onclick={() => { appenaVisto = false; sala.segnaVisto(v, v.stato !== 'visto'); }}>{v.stato === 'visto' ? 'Segna come da vedere' : 'Segna come visto'}</button>
            {#if consiglio}<button class="link" onclick={nonMiPiace}>Non mi interessa</button>
            {:else}{#if v.stato === 'nuovo' || v.stato === 'archivio'}<button class="link" onclick={() => sala.archivia(v, v.stato !== 'archivio')}>{v.stato === 'archivio' ? 'Rimetti in Home' : 'Archivia'}</button>{/if}<button class="link" onclick={togli}>Togli dalla Sala</button>{/if}
          </div>
        </aside>
      </div>
    {/if}
  </div>
</section>
<style>
  section { min-height: 100%; background: #160811; color: #F7EAF3; padding-bottom: 56px; }
  .barra { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; padding: 0 var(--lato); }
  .torna { display: flex; align-items: center; gap: 6px; min-height: 48px; font-weight: 600; }
  .riduci { margin-left: auto; min-height: 48px; border-radius: 12px; }
  .segna { margin-left: auto; }
  .riduci + .segna { margin-left: 0; }
  /* In piccolo. I comandi stanno sotto il player, mai sopra, e il player non scende sotto i 200 px di altezza: lo chiede YouTube. */
  .mini { position: fixed; right: 24px; bottom: 24px; z-index: 7; width: 400px; min-height: 0; border-radius: 14px; padding: 0; overflow: hidden; box-shadow: 0 12px 36px rgba(42, 10, 33, .42); animation: piccolo .24s var(--curva); }
  @keyframes piccolo { from { opacity: 0; transform: translateY(24px); } }
  .mini .palco { width: 100%; min-width: 0; }
  .mini .player { border-radius: 0; }
  .mini .fermo { padding: 10px 14px; gap: 4px; font-size: 14px; line-height: 1.35; }
  .mini .fermo h2 { font-size: 20px; }
  .mini .fermo .fila { gap: 6px; padding-top: 6px; }
  .mini .fermo .tasto { padding: 0 12px; font-size: 14px; }
  .piccoli { display: flex; align-items: center; padding: 6px 6px 6px 14px; }
  .che { flex: 1; min-width: 0; font-size: 14px; line-height: 1.35; }
  .che a, .che span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .che a { color: inherit; font-size: 15px; text-decoration: none; }
  .che a:hover { text-decoration: underline; text-underline-offset: 3px; }
  .che span { color: #D9C2D0; }
  .piccoli .tondo:hover { background: #3A1A2E; }
  .quanto { font-size: 14px; line-height: 1.3; text-align: right; }
  .quanto > span { display: block; }
  .quanto b { margin-left: 14px; font-weight: 600; white-space: nowrap; }
  .quanto .poco { color: var(--arancio); }
  .quanto .vale { display: flex; align-items: center; justify-content: flex-end; gap: 7px; color: #D9C2D0; }
  .vale { flex-wrap: wrap; }
  .una { display: flex; align-items: center; gap: 6px; }
  .vale i { flex: none; width: 10px; height: 10px; border: 1.5px solid #F7EAF3; border-radius: 3px; }
  .chiuso { position: absolute; inset: 0; background: repeating-linear-gradient(90deg, #4A1439 0, #7E2C66 16px, #5C1A49 30px, #4A1439 40px); color: #fff; }
  .velo { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; border-bottom: 8px solid var(--arancio); background: rgba(42, 10, 33, .72); padding: 0 24px; text-align: center; }
  .chiuso strong { font-weight: 600; }
  .chiuso h2 { padding: 4px 0 0; font-size: 34px; line-height: 1.15; }
  .palco { width: min(100% - 2 * var(--lato), (100vh - 190px) * 16 / 9, 1280px); min-width: min(100% - 2 * var(--lato), 640px); margin: 0 auto; }
  .player { position: relative; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 12px; background: #000; }
  .sotto { position: absolute; inset: 0; opacity: .5; }
  .qui { position: absolute; inset: 0; }
  .qui :global(iframe) { display: block; width: 100%; height: 100%; border: 0; }
  .via { visibility: hidden; }
  .fermo { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; background: var(--testo); padding: 16px 24px; color: #fff; }
  .fermo h2 { font-size: 28px; }
  .fermo p { max-width: 46ch; color: #E3CDDB; }
  .fermo .fila { justify-content: center; padding-top: 12px; }
  .tasto { color: var(--testo); }
  .scuro { background: #3A1A2E; color: #fff; }
  .scuro:hover:not(:disabled) { background: #4E2740; }
  .comandi { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; padding-top: 12px; }
  .vel { display: flex; align-items: center; border-radius: 12px; background: #3A1A2E; }
  .vel button { width: 48px; height: 48px; text-align: center; font-size: 24px; }
  .vel .ora { width: 68px; font-size: 18px; font-weight: 700; }
  .manca { font-size: 15px; color: #E3CDDB; }
  .appena { margin-top: 12px; border-radius: 10px; background: var(--avviso); color: var(--testo); padding: 10px 14px; font-weight: 600; }
  .nero { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: 12px; border-radius: 12px; background: #3A1A2E; padding: 10px 10px 10px 16px; font-size: 15px; }
  .nero .tasto { flex: none; }
  .info { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 24px 56px; padding-top: 24px; }
  h1 { font-size: 28px; line-height: 1.15; letter-spacing: -.01em; text-wrap: balance; overflow-wrap: anywhere; }
  h2 { padding: 28px 0 10px; }
  .fermo h2 { padding: 0; }
  .chi { gap: 8px 20px; padding-top: 14px; }
  .chi a { display: flex; align-items: center; gap: 12px; color: inherit; text-decoration: none; font-size: 17px; }
  .chi a:hover strong { text-decoration: underline; text-underline-offset: 3px; }
  .parti button { display: flex; gap: 14px; width: 100%; border-top: 1px solid #44202F; padding: 13px 10px; font: 700 18px/1.25 var(--titoli); overflow-wrap: anywhere; }
  .parti button:hover { background: #26101D; }
  .parti span { flex: none; width: 62px; color: #FFB08A; font: 700 16px/1.4 var(--testi); }
  .parti .adesso { background: #3A1A2E; }
  details { margin-top: 28px; border-top: 1px solid #44202F; }
  summary { min-height: 48px; display: flex; align-items: center; font-weight: 600; cursor: pointer; color: #FFB08A; }
  .descr { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 15px; color: #E3CDDB; }
  .fatto { display: flex; gap: 14px; border-top: 1px solid #44202F; padding: 9px 0; font-size: 15px; }
  .fatto > span:first-child { flex: none; width: 104px; color: #CDB2C4; }
  .fatto strong { font-weight: 600; }
  .fatto :global(.nuovo), .fatto :global(.visto), .fatto :global(.archivio), .fatto :global(.iniziato) { color: #F7EAF3; font-size: 15px; }
  .fatto :global(svg) { color: #FFB08A; }
  .temi > div { flex: 1; min-width: 0; }
  .tema { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; padding-bottom: 9px; font-weight: 600; }
  .tema > i { grid-column: 1 / -1; height: 5px; border-radius: 3px; background: #3A1A2E; overflow: hidden; }
  .tema > i > i { display: block; height: 100%; background: var(--arancio); }
  small { font-size: 13px; color: #CDB2C4; }
  .motivo { display: block; padding-top: 2px; font-weight: 400; font-size: 14px; }
  .azioni { gap: 0 20px; border-top: 1px solid #44202F; padding-top: 4px; }
  .azioni .link { color: #FFB08A; font-size: 15px; }
  @media (max-width: 760px) { .mini { right: 8px; bottom: 74px; width: min(400px, calc(100vw - 16px)); } }
  @media (max-width: 1100px) { .info { grid-template-columns: 1fr; } }
</style>
