<script>
  // Come si usa la Sala: quanto, quando, che cosa e come. Conta solo il tempo in cui un video va avanti.
  import { vai } from '../lib/rotta.svelte.js';
  import { sala } from '../lib/sala.svelte.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { cal } from '../lib/calendario.svelte.js';
  import { guardato } from '../lib/guardato.svelte.js';
  import { PERIODI, POCHI, SUBITO, andamento, conti, diSessione, differenze, limiti, punte, spiega } from '../lib/statistiche.js';
  import { GIORNI, colore, corto, conArt, dataTxt, ore as inOre, piuGiorni, settimana } from '../lib/orari.js';
  import { conta, maiuscola } from '../lib/testi.js';
  import GoogleCalendar from '../pezzi/GoogleCalendar.svelte';
  import Copertina from '../pezzi/Copertina.svelte';
  import Icona from '../pezzi/Icona.svelte';
  import RegolaVista from '../pezzi/RegolaVista.svelte';
  import Logo from '../pezzi/Logo.svelte';
  const leggi = () => guardato.leggi().catch((e) => sala.inciampa(e));
  leggi();
  let pezzi = $derived(guardato.pezzi), dati = $derived(guardato.dati);
  let giorni = $state(30), fine = $state(tempo.giorno), scelto = $state(''), sopra = $state(null), cella = $state(null), tuttiC = $state(false);
  let dal = $derived(pezzi[0]?.giorno || tempo.giorno), soglia = $derived(sala.imp.soglia_visto);
  // I giorni del periodo per cui ci sono dati: la media non conta quelli in cui la Sala ancora non registrava.
  const giorniFra = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5) + 1;
  let c = $derived(conti(pezzi, dati, fine, giorni, soglia, cal.pausa)), prec = $derived(piuGiorni(fine, 1 - 2 * giorni) >= dal ? conti(pezzi, dati, piuGiorni(fine, -giorni), giorni, soglia, cal.pausa) : null);
  const min = (n) => inOre(n > 0 ? Math.max(1, Math.round(n)) : 0), pct = (a, b) => (b ? Math.round(a * 100 / b) : 0), due = (h) => String(h % 24).padStart(2, '0') + ':00', ora = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');
  const finitiDi = (r) => (r.video ? numero(r.finiti) + ' di ' + numero(r.video) : 'Nessuno');
  const numero = (n) => n.toLocaleString('it', { useGrouping: 'always' }), breve = (g) => dataTxt(g).replace(/ (...).*/, ' $1');
  const giornoTxt = (g) => maiuscola(GIORNI[settimana(g)]) + ' ' + dataTxt(g, tempo.giorno);
  function cambia(g) { giorni = g; fine = tempo.giorno; scelto = ''; }
  const sposta = (n) => { const f = piuGiorni(fine, n * giorni); fine = f > tempo.giorno ? tempo.giorno : f; scelto = ''; };
  // Le colonne: un giorno l'una, o una settimana se si guardano 12 mesi.
  let passo = $derived(giorni > 60 ? 7 : 1);
  let colonne = $derived(Array.from({ length: giorni / passo }, (_, i) => { const g = piuGiorni(c.inizio, i * passo); let m = 0; for (let k = 0; k < passo; k++) m += c.perGiorno.get(piuGiorni(g, k)) || 0; return { g, m }; }));
  let tacca = $derived([15, 30, 60, 120, 180, 240, 300, 480, 600].find((t) => t * 3 >= Math.max(...colonne.map((x) => x.m))) || 900), alto = $derived(tacca * 3);
  let giorno = $derived(passo > 1 ? '' : scelto || [...colonne].reverse().find((x) => x.m)?.g || fine);
  let letto = $derived(sopra || colonne.find((x) => x.g === giorno));
  const sigla = (x, i) => giorni === 7 ? corto(settimana(x.g)) : giorni === 30 ? (i % 5 === 4 ? breve(x.g) : '') : (i % 9 === 4 ? dataTxt(x.g).split(' ')[1].slice(0, 3) : '');
  function tocca(x) { if (passo > 1) { giorni = 7; const f = piuGiorni(x.g, 6); fine = f > tempo.giorno ? tempo.giorno : f; scelto = ''; } else scelto = x.g; }
  // Il giorno scelto, sessione per sessione.
  let delGiorno = $derived(pezzi.filter((p) => p.giorno === giorno)), diario = $derived(diSessione(delGiorno, (p) => p, cal.pausa).map((s) => {
    const m = new Map(); for (const p of s.titoli) { const v = m.get(p.video) || m.set(p.video, { ...dati.get(p.video), id: p.video, m: 0, q: 0 }).get(p.video); v.m += p.m; v.q = v.durata ? Math.max(v.q, p.punto * 100 / v.durata) : null; } return { ...s, video: [...m.values()] }; }));
  // Un giorno con tanti video non allunga la pagina: prima i primi 5, poi 10 per volta. Se ne resta fuori uno solo, si mostra anche quello.
  const PRIMI = 5, ALTRI = 10; let aperti = $state({ g: '', n: PRIMI });
  let quantiV = $derived(diario.reduce((n, s) => n + s.video.length, 0)), voluti = $derived(aperti.g === giorno ? aperti.n : PRIMI), visibili = $derived(quantiV - voluti <= 1 ? quantiV : voluti);
  let mostrati = $derived.by(() => { let n = visibili; return diario.map((s) => { const video = s.video.slice(0, Math.max(0, n)); n -= video.length; return { ...s, video }; }).filter((s) => s.video.length); });
  const mostra = (n) => { aperti = { g: giorno, n }; };
  // Ogni giorno si conta con le regole che valevano quel giorno; le schede dicono quelle di adesso. Oggi vale ancora quella di stamattina.
  let lista = $derived(tempo.scelte.ora), allora = $derived(guardato.regoleDi), chieste = $derived(guardato.richieste), vista = $state(null);
  // Una modifica conta dal giorno dopo: qui si dice il giorno in cui è stata fatta.
  // Prima le regole di adesso, poi quelle in pausa o non ancora partite, in fondo quelle eliminate.
  function schede(l) {
    const con = l.map((o) => { const adesso = lista.find((r) => r.id === o.id); return { ...o, regola: adesso || o.regola, eliminata: adesso ? '' : guardato.tolte.get(o.id) || o.al, aggiunta: o.dal > daQuando ? piuGiorni(o.dal, -1) : '' }; });
    const nuove = lista.filter((r) => !l.some((o) => o.id === r.id)).map((r) => ({ id: r.id, regola: r, giorni: 0, caselle: [], cambi: [], eliminata: '', aggiunta: fine === tempo.giorno ? fine : '' })), posto = (o) => (o.eliminata ? 1e3 : o.giorni ? 0 : 100) + lista.findIndex((r) => r.id === o.id);
    return [...con, ...nuove].sort((a, b) => posto(a) - posto(b));
  }
  const novita = (o) => o.eliminata ? 'Eliminata il ' + dataTxt(o.eliminata) : o.aggiunta ? 'Aggiunta il ' + dataTxt(o.aggiunta) : o.cambi.length ? 'Cambiata il ' + dataTxt(piuGiorni(o.cambi.at(-1).g, -1)) + (o.cambi.length > 1 ? ', ' + o.cambi.length + ' volte in tutto' : '') : '';
  const modifica = (id) => vai('regole/' + id);
  const nomeDi = (r) => tempo.k.nome(r);
  let daQuando = $derived(c.inizio > dal ? c.inizio : dal), regole = $derived(schede(limiti(guardato.minuti, allora, chieste, daQuando, giorniFra(daQuando, fine))));
  const PERMESSO = ['permesso', 'permessi'];
  // Ogni numero delle schede contro il periodo prima: serve la stessa regola, presente in tutti e due i periodi.
  let andati = $derived.by(() => { if (!prec) return new Map(); const da = piuGiorni(fine, 1 - 2 * giorni), con = (n) => new Map(limiti(guardato.minuti, allora, chieste, da, n).map((x) => [x.id, x])), p = con(giorni), t = con(2 * giorni); return new Map(regole.map((o) => [o.id, o.giorni ? andamento(o, p.get(o.id), t.get(o.id), da, fine, maiuscola(PERMESSO[1])) : null])); });
  const arriva = (o) => o.aggiunta && !o.eliminata && fine === tempo.giorno && giorni < 60 ? 'Regola nuova: il confronto c’è dal ' + dataTxt(piuGiorni(o.aggiunta, 2 * giorni), tempo.giorno) + '.' : '';
  // Il fondo del quadratino dice se hai guardato o finito il limite; in basso si aggiunge il Time Extra, il permesso, o tutti e due.
  const TINTE = { niente: '#F0E4EC', guardato: '#C795B8', finito: '#5C1A49', extra: '#FF7A3D', permesso: '#2C7FB8' };
  const tinta = (x) => { const l = [x.extra && TINTE.extra, x.permessi && TINTE.permesso].filter(Boolean), b = TINTE[x.stato]; return !l.length ? b : 'linear-gradient(' + [b + ' 50%', l[0] + ' 50% ' + (l[1] ? 75 : 100) + '%', ...(l[1] ? [l[1] + ' 75%'] : [])].join(', ') + ')'; };
  let casella = $state(null);
  // Le schede stanno in fila: quante ne entrano intere, le altre con le frecce o scorrendo di lato.
  const SCHEDA = 300, ARIA = 16;
  let nastro = $state(), largo = $state(1000), prima = $state(0), quante = $derived(Math.max(1, Math.floor((largo + ARIA) / (SCHEDA + ARIA)))), larga = $derived((largo - ARIA * (quante - 1)) / quante), passoS = $derived(larga + ARIA);
  // Ogni scheda è alta quanto il suo contenuto, e la fila quanto la più alta tra quelle che si vedono.
  let alta = $state(0);
  $effect(() => { regole; larga; vista; if (nastro) alta = Math.max(0, ...[...nastro.children].slice(prima, prima + quante).map((x) => Math.ceil(x.getBoundingClientRect().height) + 2)); });
  const scorri = (n) => nastro.scrollTo({ left: Math.max(0, Math.min(regole.length - quante, prima + n * quante)) * passoS, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const volteTxt = (x) => (x.volte === 1 ? 'volta' : 'volte') + (x.volte ? ', ' + min(x.minuti) : '');
  const giorniSu = (n, tot) => (n === 1 ? 'giorno' : 'giorni') + ' su ' + tot;
  const dice = (x) => breve(x.g) + ': ' + (x.assente ? 'la regola non c’era' : x.stato === 'fuori' ? 'la regola non valeva' : x.m ? min(x.m) : 'nessun video') + (x.cambiata ? ', con la regola cambiata' : '') + (x.extra ? ', ' + conta(x.extra, 'Time Extra', 'Time Extra') : '') + (x.permessi ? ', ' + conta(x.permessi, ...PERMESSO) : '');
  // Di quali canali parla una regola.
  const chi = (r) => { if (r.generale) return lista.some((x) => !x.generale && !x.temi) ? 'I canali senza una regola loro' : ''; const l = r.canali.map((id) => sala.nomeCanale(id));
    return (r.temi?.length ? (r.temi.length > 1 ? 'Temi: ' : 'Tema: ') + r.temi.map(nomeTema).join(', ') : l.length > 3 ? l.slice(0, 2).join(', ') + ' e altri ' + (l.length - 2) + ' canali' : l.join(', ')); };
  let punta = $derived(punte(c.ore)), massimo = $derived(Math.max(1, ...c.ore.flat())), basta = $derived(c.video >= POCHI);
  let canali = $derived(tuttiC ? c.canali : c.canali.slice(0, 6));
  const ESITI = [['finiti', 'Finiti', '#4A1439'], ['meta', 'Lasciati a metà', '#A0558A'], ['subito', 'Lasciati subito', '#D9B5CC']];
  const nomeTema = (t) => sala.temaDi.get(t)?.nome || t || 'Tema incerto';
</script>
{#snippet barre(righe, q, testo, nome = (r) => r.nome)}
  <ul class="barre">{#each righe as r (r.id)}<li><span class="nome">{nome(r)}</span><span class="asta"><i style:width="{q(r)}%"></i></span><b>{testo(r)}</b></li>{/each}</ul>
{/snippet}
{#snippet cifra(n, dopo, colore, nome, d = null, scrivi = numero)}<div><dd>{n}{#if dopo}<small>{dopo}</small>{/if}</dd><dt>{#if colore}<i style:background={TINTE[colore]}></i>{/if}{nome}</dt>
  {#if d === 'cambiata'}<span class="verso">Regola cambiata</span>{:else if d != null}<span class={['verso', { su: d > 0, giu: d < 0 }]}>{#if d}<Icona nome={d > 0 ? 'salita' : 'discesa'} lato={14} spesso={2.6} />{scrivi(Math.abs(d))} in {d > 0 ? 'più' : 'meno'}{:else}Come prima{/if}</span>{/if}</div>{/snippet}
{#snippet confronto(ora, prima, scrivi = min, neutro = false)}{@const d = Math.round(ora) - Math.round(prima)}
  <span class={['freccia', { su: !neutro && d > 0, giu: !neutro && d < 0 }]}>{#if d}<Icona nome={d > 0 ? 'salita' : 'discesa'} lato={16} spesso={2.6} />{scrivi(Math.abs(d))} {d > 0 ? 'in più' : 'in meno'}{:else}Come prima{/if}</span>
  {#if scrivi === min}<span class="nota">rispetto ai {giorni} giorni prima</span>{/if}
{/snippet}
<div class="pagina entra">
  <h1>Statistiche</h1><p class="capo">Come usi la Sala. Conta solo il tempo in cui un video è in riproduzione.</p>
  <div class="periodo">
    <div class="fila" role="group" aria-label="Periodo">{#each PERIODI as [g, n] (g)}<button class="scegli" aria-pressed={giorni === g} onclick={() => cambia(g)}>{n}</button>{/each}</div>
    <div class="fila"><button class="tondo" aria-label="Periodo precedente" disabled={c.inizio <= dal} onclick={() => sposta(-1)}><Icona nome="sinistra" lato={18} /></button><strong role="status">{dataTxt(c.inizio, tempo.giorno)} - {fine === tempo.giorno ? 'oggi' : dataTxt(fine, tempo.giorno)}</strong><button class="tondo" aria-label="Periodo successivo" disabled={fine >= tempo.giorno} onclick={() => sposta(1)}><Icona nome="destra" lato={18} /></button></div>
  </div>
  {#if guardato.errore}<div class="riquadro avviso" role="alert">{guardato.pronto ? 'Non riesco ad aggiornare le statistiche: questi sono i dati di prima.' : 'Non riesco a leggere le statistiche.'} <button class="link" onclick={leggi}>Riprova</button></div>{/if}
  {#if !guardato.pronto}{#if !guardato.errore}<p class="nota aspetta" role="status">Leggo i dati…</p>{/if}
  {:else}
  {#if giorniFra(dal, tempo.giorno) < 7}<div class="riquadro avviso"><strong>Raccolgo i dati {dal === tempo.giorno ? 'da oggi' : conArt('da', dal)}.</strong> Per vedere le tue abitudini serve almeno qualche giorno.</div>{/if}
  {#if !c.video}<div class="riquadro avviso">In questo periodo non hai guardato nessun video.</div>{:else}
  <dl class="cifre">
    <div><dt>Tempo guardato</dt><dd>{min(c.minuti)}</dd>
      {#if prec}{@render confronto(c.minuti, prec.minuti)}{:else}<span class="nota">Nessun confronto: mancano i dati dei {giorni > 60 ? '12 mesi' : giorni + ' giorni'} prima</span>{/if}</div>
    <div><dt>Media al giorno</dt><dd>{min(c.minuti / Math.max(1, giorniFra(daQuando, fine)))}</dd>{#if prec}{@render confronto(c.minuti / giorni, prec.minuti / giorni)}{/if}</div>
    <div><dt>Video aperti</dt><dd>{numero(c.video)}</dd>{#if prec}{@render confronto(c.video, prec.video, numero)}{/if}<span class="nota">Di {conta(c.canali.length, 'canale', 'canali')}. Se riprendi un video, conta una volta sola</span></div>
    <div><dt>Video finiti</dt><dd>{numero(c.finiti)}</dd>{#if prec}{@render confronto(c.finiti, prec.finiti, numero, true)}{/if}<span class="nota">{pct(c.finiti, c.video)}% dei video aperti</span></div>
    <div><dt>Sessioni</dt><dd>{numero(c.sessioni)}</dd>{#if prec}{@render confronto(c.sessioni, prec.sessioni, numero)}{/if}<span class="nota">Video di fila, con pause fino a {cal.pausa} min. {c.sessioni === 1 ? 'È durata ' + min(c.media) : 'In media ' + min(c.media) + ', la più lunga ' + min(c.massima)}</span></div>
  </dl>

  <section><div class="testa"><h2>Quanto guardi ogni {passo > 1 ? "settimana" : "giorno"}</h2><span class="letto" role="status">{#if letto}<strong>{min(letto.m)}</strong> {passo > 1 ? 'nella settimana ' + (['1', '8', '11'].includes(String(Number(letto.g.slice(8)))) ? 'dell’' : 'del ') + dataTxt(letto.g, tempo.giorno) : giornoTxt(letto.g).toLowerCase()}{/if}</span></div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="grafico" onpointerleave={() => { sopra = null; }}>
      {#each [3, 2, 1, 0] as t (t)}<div class="linea" style:bottom="{t * 100 / 3}%"><span>{t ? inOre(t * tacca) : '0'}</span></div>{/each}
      <div class="colonne" style:gap={giorni === 7 ? '0' : '2px'}>{#each colonne as x (x.g)}<button class={{ su: x.g === giorno }} aria-label="{giornoTxt(x.g)}: {min(x.m)}" aria-pressed={passo > 1 ? undefined : x.g === giorno} onpointerenter={() => { sopra = x; }} onfocus={() => { sopra = x; }} onblur={() => { sopra = null; }} onclick={() => tocca(x)}><i style:height="{x.m * 100 / alto}%"></i></button>{/each}</div>
    </div>
    <div class="sigle" aria-hidden="true">{#each colonne as x, i (x.g)}<span>{sigla(x, i)}</span>{/each}</div>
    {#if passo > 1}<p class="nota">Premi una settimana per vederne i giorni.</p>
    {:else}<p class="nota invito">Premi un giorno per vedere i video guardati.</p><div class="riquadro diario"><h3>{giornoTxt(giorno)}</h3><p class="nota">{diario.length ? min(diario.reduce((n, s) => n + s.minuti, 0)) + ' in ' + conta(diario.length, 'sessione', 'sessioni') : 'Nessun video guardato.'}</p>
      {#each mostrati as s (s.da)}<div class="sessione"><b>{ora(s.da)}-{ora(s.a)}</b><ul>{#each s.video as v, i (i)}<li><a class="viva" href="#/video/{v.id}"><span class="mini"><Copertina v={{ id: v.id, canale: v.canale, nome: '', tinta: sala.perId.get(v.id)?.tinta || '#6B5264' }} soloFoto /></span><span class="detti"><span class="righe2 titolo">{v.titolo}</span><span class="nota">{v.nome}, guardato per {min(v.m)}{v.q === null ? '' : v.q >= soglia ? ', finito' : ', fino al ' + Math.max(1, Math.round(v.q)) + '%'}</span></span></a></li>{/each}</ul></div>{/each}
      {#if quantiV > PRIMI + 1}<div class="altri">{#if visibili < quantiV}<button class="tasto vuoto" onclick={() => mostra(visibili + ALTRI)}>Mostra {quantiV - visibili <= ALTRI + 1 ? 'gli altri ' + (quantiV - visibili) : 'altri ' + ALTRI}</button>{/if}{#if visibili > PRIMI}<button class="link" onclick={() => mostra(PRIMI)}>Mostra solo i primi {PRIMI}</button>{/if}<span class="nota" role="status">{visibili < quantiV ? visibili + ' di ' + quantiV + ' video' : quantiV + ' video'}</span></div>{/if}</div>{/if}
  </section>

  <section id="le-regole"><div class="testa"><h2>Rispetti le tue regole?</h2><div class="fila giro"><a href="#/regole">Apri Regole</a>{#if regole.length > quante}<span class="nota" role="status">{prima + 1}{quante > 1 ? '-' + Math.min(regole.length, prima + quante) : ''} di {regole.length}</span><button class="tondo" aria-label="Regole precedenti" disabled={prima <= 0} onclick={() => scorri(-1)}><Icona nome="sinistra" lato={18} /></button><button class="tondo" aria-label="Regole successive" disabled={prima + quante >= regole.length} onclick={() => scorri(1)}><Icona nome="destra" lato={18} /></button>{/if}</div></div>
    {#if prec && regole.some((o) => andati.get(o.id))}<p class="nota">Le frecce sono il confronto con i {giorni} giorni prima.</p>{/if}
    <div class="regole" bind:this={nastro} bind:clientWidth={largo} onscroll={() => { prima = Math.round(nastro.scrollLeft / passoS); }} style:grid-auto-columns="{larga}px" style:height={alta ? alta + 'px' : null}>{#each regole as o (o.id)}<article class={{ ferma: !o.giorni || o.eliminata }}>
      <h3><i style:background={colore(o.regola)}></i>{nomeDi(o.regola)}<button class="tondo" aria-label="Vedi la regola {nomeDi(o.regola)}" title="Vedi la regola" onclick={() => { vista = o; }}><Icona nome="occhio" lato={22} /></button></h3><p class="nota">{chi(o.regola)}</p>
      {#if novita(o)}<p class={['novita', { via: o.eliminata }]}>{novita(o)}</p>{/if}
      <ul class="cosa">{#each spiega(o.regola, maiuscola(PERMESSO[1])) as [nome, valore] (nome)}<li><span>{nome}</span><b>{valore}</b></li>{/each}</ul>
      {#if !o.eliminata && tempo.k.daDomani(o.regola, sala.seguiti.map((c) => c.id))}<p class="domani" role="status">La modifica vale da domani.</p>{/if}
      {#if o.giorni}<!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class={['caselle', { anno: o.caselle.length > 60, poche: o.caselle.length < 8 }]} aria-hidden="true" onpointerleave={() => { casella = null; }}>{#each o.caselle as x, i (x.g)}<i class={{ fuori: x.stato === 'fuori', cambiata: x.cambiata }} style:background={tinta(x)} style:grid-row-start={i || o.caselle.length <= 60 ? null : settimana(x.g) + 1} onpointerenter={() => { casella = { id: o.id, x }; }}></i>{/each}</div>
      <div class="estremi nota" aria-hidden="true">{#if casella?.id === o.id}<strong>{dice(casella.x)}</strong>{:else}<span>{breve(o.caselle[0].g)}</span><span>{fine === tempo.giorno ? 'oggi' : breve(fine)}</span>{/if}</div>
      {@const v = andati.get(o.id)}<dl>{@render cifra(min(o.media), '', '', 'in media al giorno', v?.media, min)}
        {@render cifra(o.attivi, giorniSu(o.attivi, o.giorni), 'guardato', 'hai guardato', v?.attivi)}
        {#if o.conLimite}{@render cifra(o.pieni, giorniSu(o.pieni, o.conLimite), 'finito', 'limite raggiunto', v?.pieni)}{/if}
        {#if o.extraSi}{@render cifra(o.extra.volte, volteTxt(o.extra), 'extra', 'Time Extra', v?.extra)}{/if}
        {#if o.permessoSi}{@render cifra(o.permesso.volte, volteTxt(o.permesso), 'permesso', PERMESSO[o.permesso.volte === 1 ? 0 : 1], v?.permesso)}{/if}</dl>{#if prec && !v && arriva(o)}<p class="nota attesa">{arriva(o)}</p>{/if}{/if}</article>{/each}</div>
    {#if vista}<RegolaVista regola={vista.regola} nome={nomeDi(vista.regola)} permessi={maiuscola(PERMESSO[1])} eliminata={vista.eliminata} cambi={vista.cambi.map((x) => ({ g: piuGiorni(x.g, -1), righe: differenze(x.prima, x.poi, maiuscola(PERMESSO[1])) }))} modifica={() => modifica(vista.id)} chiudi={() => { vista = null; }} />{/if}
  </section>

  {#if basta}
  <section><div class="testa"><h2>Quando guardi</h2><span class="letto" role="status">{#if cella}<strong>{min(c.ore[cella[0]][cella[1]])}</strong> {GIORNI[cella[0]]}, {due(cella[1])}-{due(cella[1] + 1)}{/if}</span></div>
    {#if punta}<p class="frase">Soprattutto tra le {punta.da} e le {punta.a}: {min(punta.parte * c.minuti)} su {min(c.minuti)}. Il giorno in cui guardi di più è {punta.giorno === 6 ? 'la ' : 'il '}{GIORNI[punta.giorno]}.</p>{/if}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="mappa" role="img" aria-label="Minuti guardati in ogni ora della settimana" onpointerleave={() => { cella = null; }}>
      {#each c.ore as r, g (g)}<div class="g">{corto(g)}</div>{#each r as n, h (h)}<div class="cella" onpointerenter={() => { cella = [g, h]; }} style:--quanto="{n ? 14 + 86 * n / massimo : 0}%"></div>{/each}{/each}
      <div></div>{#each [0, 6, 12, 18] as h (h)}<div class="o">{h}:00</div>{/each}</div>
    <div class="scala nota"><span>Tempo guardato in quell’ora: 0</span><i></i><span>{min(massimo)}</span></div>
  </section>

  <div class="due">
    <section><h2>Quali temi guardi</h2><p class="nota">Tempo guardato{c.temi.length > 8 ? ', i primi 8 temi' : ''}</p>{@render barre(c.temi.slice(0, 8), (r) => r.minuti * 100 / c.temi[0].minuti, (r) => min(r.minuti), (r) => nomeTema(r.id))}</section>
    <section><h2>Quali canali guardi</h2><p class="nota">Finiti: i video finiti su quelli aperti</p>
      <table><thead><tr><th scope="col">Canale</th><th scope="col">Tempo totale</th><th scope="col">Finiti</th></tr></thead><tbody>{#each canali as r (r.id)}<tr><th scope="row"><a class="chi" href="#/canale/{r.id}"><Logo c={sala.canaleDi.get(r.id) || r} lato={28} />{r.nome}</a></th><td>{min(r.minuti)}</td><td>{r.finiti} di {r.video}</td></tr>{/each}</tbody></table>
      {#if c.canali.length > 6}<button class="link" onclick={() => { tuttiC = !tuttiC; }}>{tuttiC ? 'Mostra solo i primi 6' : 'Mostra tutti e ' + c.canali.length}</button>{/if}</section>
  </div>

  <section><h2>Come guardi</h2><p class="frase">Hai finito {numero(c.finiti)} video su {numero(c.video)}.{' '}{#if c.meta50 != null && c.video - c.finiti >= 5}Quando ne lasci uno, una volta su due lo fai prima del {Math.max(5, Math.ceil(c.meta50 / 5) * 5)}% della durata.{/if}</p>
    <div class="pila" aria-hidden="true">{#each ESITI as [k, , t] (k)}{#if c[k]}<i style:flex={c[k]} style:background={t}></i>{/if}{/each}</div>
    <div class="legenda">{#each ESITI as [k, n, t] (k)}<span><i style:background={t}></i>{n} <b>{numero(c[k])}</b></span>{/each}<span class="nota">Finiti: visti almeno al {soglia}%, si cambia in Impostazioni. Lasciati subito: prima del {SUBITO}%.</span></div>
    <div class="tre">
      <div><h3>Finisci i video lunghi?</h3><p class="nota">Video finiti su quelli aperti, per durata</p>{@render barre(c.lunghezze, (r) => pct(r.finiti, r.video), finitiDi)}</div>
      <div><h3>Da dove apri i video?</h3><p class="nota">Tempo guardato, per provenienza</p>{@render barre(c.vie, (r) => pct(r.minuti, c.minuti), (r) => min(r.minuti))}</div>
      <div><h3>Quali finisci di più?</h3><p class="nota">Video finiti su quelli aperti, per provenienza</p>{@render barre(c.vie, (r) => pct(r.finiti, r.video), finitiDi)}</div>
    </div>
  </section>
  {:else}<section><h2>Quando, che cosa e come guardi</h2><p class="frase">Per questa parte servono almeno {POCHI} video. In questo periodo ne hai {c.video === 1 ? 'aperto 1' : 'aperti ' + c.video}.</p></section>{/if}
  {/if}
  {/if}
  <section id="google-calendar"><GoogleCalendar /></section>
</div>
<style>
  .capo { padding: 8px 0 20px; color: var(--tenue); }
  .periodo { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px 24px; }
  .periodo strong { min-width: 150px; text-align: center; }
  .avviso { margin-top: 20px; }
  .avviso .link { min-height: 0; }
  .aspetta { padding: 40px 0; }
  .cifre { display: grid; grid-template-columns: 1.25fr 1fr 1fr .8fr 1.15fr; gap: 24px; margin: 26px 0 0; border: solid var(--riga); border-width: 1px 0; padding: 18px 0; }
  .cifre > div { min-width: 0; }
  .cifre .nota { display: block; }
  .freccia { display: inline-flex; align-items: center; gap: 5px; margin: 4px 0; border-radius: 8px; padding: 3px 9px 3px 7px; background: var(--riquadro); font-size: 15px; font-weight: 700; white-space: nowrap; }
  .freccia.su { background: #FFE0D6; color: #9A2A12; }
  .freccia.giu { background: #DCF1E4; color: #17633D; }
  dt { font-size: 15px; color: var(--tenue); }
  dd { margin: 4px 0 2px; font: 700 28px/1.1 var(--titoli); }
  section { padding-top: 40px; }
  .testa { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 20px; }
  .letto { min-height: 24px; color: var(--tenue); }
  .letto strong { color: var(--testo); }
  .frase { padding: 4px 0 16px; max-width: 70ch; color: var(--tenue); }
  .grafico { position: relative; height: 200px; margin: 22px 0 0 58px; }
  .linea { position: absolute; left: 0; right: 0; border-top: 1px solid var(--riga); }
  .linea span { position: absolute; right: 100%; top: -10px; padding-right: 10px; font-size: 13px; color: var(--tenue2); white-space: nowrap; }
  .colonne { position: absolute; inset: 0; display: flex; }
  .colonne button { flex: 1; min-width: 0; display: flex; align-items: flex-end; justify-content: center; height: 100%; }
  .colonne i { width: 100%; max-width: 24px; border-radius: 4px 4px 0 0; background: #A0558A; transition: height .24s var(--curva), background-color .16s; }
  .colonne button:hover i { background: var(--prugna3); }
  .colonne .su i { background: var(--prugna); }
  .invito { padding-bottom: 10px; }
  .sigle { display: flex; margin: 6px 0 12px 58px; font-size: 13px; color: var(--tenue2); }
  .sigle span { flex: 1; width: 0; display: flex; justify-content: center; white-space: nowrap; height: 20px; }
  h3 { font-size: 18px; line-height: 1.3; }
  .sessione { display: flex; gap: 16px; margin-top: 10px; border-top: 1px solid var(--riga); padding-top: 10px; }
  .sessione b { flex: none; width: 100px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  ul { margin: 0; padding: 0; list-style: none; min-width: 0; }
  .sessione li + li { margin-top: 10px; }
  .sessione a { display: flex; align-items: center; gap: 12px; text-decoration: none; }
  .mini { flex: none; width: 88px; } .mini :global(.cop) { border-radius: 8px; }
  .detti { min-width: 0; } .detti .titolo { font-weight: 600; } .detti .nota { display: block; font-weight: 400; }
  .altri { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; margin-top: 14px; }
  .mappa { display: grid; grid-template-columns: 38px repeat(24, minmax(0, 1fr)); gap: 3px; }
  .cella { height: 26px; border-radius: 4px; background: color-mix(in srgb, var(--prugna) var(--quanto), var(--soffice)); }
  .cella:hover { outline: 2px solid var(--arancio); }
  .g { display: flex; align-items: center; font-size: 14px; color: var(--tenue); }
  .o { grid-column: span 6; font-size: 13px; color: var(--tenue2); }
  .scala { display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
  .scala i { width: 120px; height: 10px; border-radius: 4px; background: linear-gradient(90deg, var(--soffice), var(--prugna)); }
  .due { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 48px; }
  .barre { padding: 10px 0; }
  .barre li { display: grid; grid-template-columns: 148px minmax(0, 1fr) 84px; align-items: center; gap: 10px; min-height: 36px; }
  .barre .nome { line-height: 1.25; overflow-wrap: anywhere; }
  .asta { display: block; height: 14px; }
  .asta i { display: block; height: 100%; border-radius: 0 4px 4px 0; background: var(--prugna3); transition: width .24s var(--curva); }
  .barre b { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  table { width: 100%; margin-top: 4px; border-collapse: collapse; }
  th { text-align: left; font-weight: 600; }
  td, th + th { text-align: right; font-variant-numeric: tabular-nums; }
  thead th { padding: 6px 0; font-size: 13px; color: var(--tenue2); }
  tbody tr { border-top: 1px solid var(--riga); height: 46px; }
  .chi { display: inline-flex; align-items: center; gap: 10px; }
  .pila { display: flex; gap: 2px; height: 24px; }
  .pila i { border-radius: 4px; }
  .regole { display: grid; align-items: start; grid-auto-flow: column; overflow-y: hidden; transition: height .24s var(--curva); gap: 16px; margin-top: 16px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
  .giro { align-items: center; gap: 4px 10px; }
  .giro a { margin-right: 8px; }
  article { min-width: 0; scroll-snap-align: start; border: 1px solid var(--riga); border-radius: 14px; padding: 18px 20px; background: #fff; }
  .ferma { align-self: start; background: none; }
  article h3 { display: flex; align-items: center; gap: 9px; }
  article h3 button { margin: -8px -10px -8px auto; color: var(--prugna3); }
  .domani { padding-top: 8px; font-size: 14px; font-weight: 600; }
  article h3 i { width: 12px; height: 12px; border-radius: 3px; }
  .cosa { margin-top: 12px; border-radius: 10px; padding: 8px 14px; background: var(--riquadro); font-size: 15px; }
  .cosa li { display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 8px; padding: 3px 0; }
  .cosa span { color: var(--tenue); } .cosa b { font-weight: 600; }
  .caselle { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 3px; margin-top: 16px; }
  .caselle i { height: 24px; border-radius: 4px; }
  .caselle i:hover { outline: 2px solid var(--testo); }
  .poche { grid-auto-columns: 44px; }
  .anno { grid-template-rows: repeat(7, auto); gap: 2px; }
  .anno i { height: auto; aspect-ratio: 1; border-radius: 2px; }
  .novita { display: inline-block; margin-top: 8px; border-radius: 8px; padding: 2px 10px; background: var(--avviso); font-size: 14px; font-weight: 600; }
  .novita.via { background: var(--riga); }
  .caselle:not(.anno) .cambiata { position: relative; }
  .caselle:not(.anno) .cambiata::before { content: ''; position: absolute; left: -3px; top: -6px; bottom: -6px; width: 3px; border-radius: 2px; background: var(--testo); }
  .fuori { box-shadow: inset 0 0 0 1px var(--riga); }
  .estremi { display: flex; justify-content: space-between; min-height: 22px; padding-top: 4px; }
  .estremi strong { color: var(--testo); }
  .poche + .estremi { max-width: 326px; }
  article dl { display: grid; grid-template-columns: repeat(auto-fill, minmax(125px, 1fr)); gap: 14px 12px; margin: 12px 0 0; }
  article dd { margin: 0 0 2px; font-size: 24px; white-space: nowrap; }
  .verso { display: flex; align-items: center; gap: 4px; margin-top: 3px; font-size: 14px; color: var(--tenue); white-space: nowrap; }
  .verso.su, .verso.giu { font-weight: 700; } .verso.su { color: #9A2A12; } .verso.giu { color: #17633D; }
  .attesa { padding-top: 12px; }
  article small { margin-left: 5px; font: 500 14px var(--testi); color: var(--tenue); }
  article dt { display: flex; align-items: center; gap: 7px; font-size: 14px; }
  article dt i { flex: none; width: 11px; height: 11px; border-radius: 3px; }
  .legenda { display: flex; flex-wrap: wrap; gap: 4px 22px; padding-top: 10px; }
  .legenda span i { display: inline-block; width: 12px; height: 12px; margin-right: 8px; border-radius: 3px; }
  .tre { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px 40px; padding-top: 28px; }
  .tre .barre li { grid-template-columns: 118px minmax(0, 1fr) 102px; }
  @media (max-width: 1100px) { .tre { grid-template-columns: minmax(0, 1fr); } .cifre { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); } }
  @media (max-width: 860px) { .due { grid-template-columns: minmax(0, 1fr); } .sessione { flex-direction: column; gap: 2px; } .mappa { gap: 1px; } }
</style>
