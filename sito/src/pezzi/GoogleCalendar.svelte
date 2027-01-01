<script>
  // Facoltativo: scrive su un calendario di Google quando si guarda un video.
  import { apre } from '../lib/moto.js';
  import { sala } from '../lib/sala.svelte.js';
  import { cal } from '../lib/calendario.svelte.js';
  import { scriptCalendario } from '../lib/script-calendario.js';
  import { sessioni } from '../lib/sessioni.js';
  import Copia from './Copia.svelte';
  import Interruttore from './Interruttore.svelte';
  import Passi from './Passi.svelte';
  import SceltaCalendario from './SceltaCalendario.svelte';
  const PAUSE = [5, 10, 15, 20, 30], MINIMI = [5, 10, 15, 20, 30];
  // Un pomeriggio di esempio, in minuti da mezzanotte.
  const PEZZI = [[780, 795, 'Come nasce un ponte'], [799, 809, 'La storia della bicicletta'], [821, 832, 'Cucinare il pane in casa'], [846, 848, 'Il cielo di gennaio']];
  const DA = 775, A = 855;
  const NUOVO = { id: null, nome: 'Sala', tinta: '#4A1439' };
  let indirizzo = $state(''), scelto = $state.raw(null);   // scelto: quale si è toccato mentre si collega
  cal.leggi().catch((e) => sala.inciampa(e));
  let c = $derived(cal.c), blocchi = $derived(c ? sessioni(PEZZI, c.pausa, c.minimo) : []);
  let proposto = $derived(scelto || cal.elenco?.find((x) => x.nome === (c?.nome || 'Sala')) || cal.elenco?.find((x) => x.nome === 'Sala') || NUOVO);
  // Un intoppo di pochi minuti si risolve da solo: si dice solo se dura.
  let guasto = $derived.by(() => {
    if (!c?.acceso || !c.ko || (c.ko === 'rete' || c.ko === 'script') && Date.now() - new Date(c.ko_dal) < 30 * 6e4) return '';
    const [g, h] = cal.quando(c.ko_dal), fila = c.attesa === 1 ? 'la sessione in attesa' : 'le ' + c.attesa + ' sessioni in attesa';
    if (c.ko === 'calendario') return 'Il calendario «' + c.nome + '» non c’è più. Scegline un altro: lì scrivo anche ' + fila + '.';
    if (c.ko === 'rete' || c.ko === 'script') return 'Da ' + g + ' alle ' + h + ' Google non risponde. Continuo a riprovare, e poi scrivo anche ' + fila + '. Se domani l’avviso c’è ancora, premi «Ricollega».';
    return 'Da ' + g + ' alle ' + h + ' lo script non accetta più la Sala. Premi «Ricollega»: poi scrivo anche ' + fila + '.';
  });
  const ora = (m) => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'), min = (n) => (n === 1 ? '1 minuto' : n + ' minuti');
  const sposta = (k, lista, d) => cal.regola({ [k]: lista[lista.indexOf(c[k]) + d] });
  const posto = (da, a) => 'left:' + ((da - DA) / (A - DA)) * 100 + '%;width:' + ((a - da) / (A - DA)) * 100 + '%';
  function prova(e) { e.preventDefault(); scelto = null; cal.prova(indirizzo); }
  const schema = async () => { const r = await fetch('supabase/installa.sql'); if (!r.ok) throw new Error('schema'); return r.text(); };
</script>
<h2>Google Calendar</h2>
<div class="opzione primo"><Interruttore riga forte testo="Scrivi sul calendario quando guardi" nota="Ogni sessione diventa un evento, con l’ora di inizio e di fine" si={cal.acceso || !!cal.passo} cambia={(si) => cal.accendi(si)} /></div>

{#if cal.passo === 'collega' && cal.vecchio}
  <div class="riquadro" transition:apre>
    <p class="nota intro">Prima serve un aggiornamento in Supabase. I tuoi dati restano.</p>
    <ol class="passi">
      <li><div><h3>Copia lo schema</h3><div class="fila su"><Copia testo="Copia lo schema" fatto="Schema copiato" prendi={schema} /></div></div></li>
      <li><div><h3>Avvialo in Supabase</h3>Su <a href="https://supabase.com/dashboard" target="_blank" rel="noopener">supabase.com</a>, nell’SQL Editor del progetto: incolla e premi Run.</div></li>
      <li><div><h3>Torna qui</h3><div class="fila su"><button class="tasto forte" onclick={async () => { await cal.leggi().catch((e) => sala.inciampa(e)); if (cal.vecchio) sala.avverti('Lo schema è ancora quello di prima.'); }}>Fatto, continua</button></div></div></li>
    </ol>
  </div>
{:else if cal.passo === 'collega' && c}
  <div class="riquadro" transition:apre>
    <p class="nota intro">Si fa una volta sola. Lo script resta nel tuo account Google.</p>
    <ol class="passi">
      <li><div><h3>Crea lo script</h3>Copia lo script, apri Google Apps Script e incollalo al posto di quello che trovi. Poi salva.
        <div class="fila su"><Copia testo="Copia lo script" fatto="Script copiato" prendi={() => scriptCalendario(c.parola)} /><a href="https://script.google.com/create" target="_blank" rel="noopener">Apri Google Apps Script</a></div></div></li>
      <li><div><h3>Attiva lo script</h3>Premi «Esegui il deployment», poi «Nuovo deployment», e scegli «App web». In «Esegui come» lascia il tuo account; in «Chi ha accesso» scegli «Chiunque».
        <p class="nota su">Se Google dice che l’app non è verificata è normale, lo script è tuo: premi «Avanzate» e vai avanti. Risponde solo alla tua Sala.</p></div></li>
      <li><div><h3>Incolla l’indirizzo</h3>
        <form onsubmit={prova}><label class="etichetta" for="cal-url">Indirizzo dell’app web</label>
          <input id="cal-url" class="campo" autocomplete="off" autocapitalize="off" spellcheck="false" bind:value={indirizzo} placeholder="https://script.google.com/…/exec">
          {#if cal.errore}<div class="errore su" role="alert">{cal.errore}</div>{/if}
          <div class="fila su"><button class="tasto forte" disabled={cal.attendo || !indirizzo.trim()}>{cal.attendo ? 'Controllo…' : 'Prova il collegamento'}</button>{#if cal.acceso}<button type="button" class="link" onclick={() => cal.annulla()}>Annulla</button>{/if}</div></form></div></li>
    </ol>
  </div>
{:else if cal.passo === 'scegli'}
  <div class="riquadro" transition:apre>
    <strong>Collegamento riuscito. Su quale calendario scrivo?</strong>
    <p class="nota intro">Ti consiglio un calendario nuovo: lo nascondi o gli cambi colore senza toccare gli altri.</p>
    <SceltaCalendario scelto={proposto} cambia={(x) => { scelto = x; }} />
    <p class="nota su">Se il calendario è condiviso, anche gli altri vedono quando guardi.</p>
    {#if cal.errore}<div class="errore su" role="alert">{cal.errore}</div>{/if}
    <div class="su"><button class="tasto forte" disabled={cal.attendo} onclick={() => cal.scrivi(proposto.id ? proposto : null)}>{cal.attendo ? 'Un momento…' : proposto.id ? 'Scrivi su «' + proposto.nome + '»' : 'Crea «Sala» e inizia'}</button></div>
  </div>
{/if}

{#if cal.acceso}
  <div transition:apre>
    {#if guasto}<div class="errore guasto" role="alert">{guasto}</div>{/if}
    <div class="opzione"><span><strong>Calendario</strong><span class="nota">Se lo cambi, gli eventi già scritti restano dove sono</span></span>
      <SceltaCalendario scelto={{ id: c.calendario, nome: c.nome, tinta: c.tinta }} cambia={(x) => { if (x.id !== c.calendario) cal.scrivi(x.id ? x : null); }} destra /></div>
    <Passi nome="Pausa massima" nota="Se riprendi entro {c.pausa} min, è ancora la stessa sessione" val={c.pausa + ' min'} meno={() => sposta('pausa', PAUSE, -1)} piu={() => sposta('pausa', PAUSE, 1)} noMeno={c.pausa === PAUSE[0]} noPiu={c.pausa === PAUSE.at(-1)} />
    <Passi nome="Durata minima" nota="Se guardi per meno di {c.minimo} min, non scrivo l’evento" val={c.minimo + ' min'} meno={() => sposta('minimo', MINIMI, -1)} piu={() => sposta('minimo', MINIMI, 1)} noMeno={c.minimo === MINIMI[0]} noPiu={c.minimo === MINIMI.at(-1)} />
    <div class="opzione"><Interruttore riga forte testo="Titoli dei video nell’evento" nota="Spento, l’evento dice solo quanto hai guardato" si={c.titoli} cambia={(x) => cal.regola({ titoli: x })} /></div>
    <div class="opzione"><span><strong>Collegamento</strong><span class="nota">Per usare un altro script o un altro account Google</span></span>
      <button class="tasto vuoto" onclick={() => { indirizzo = ''; cal.ricollega(); }}>Ricollega</button></div>

    <div class="riquadro esempio">
      <strong>Esempio con queste scelte</strong>
      <div class="linea" aria-hidden="true"><span class="lato">Guardi</span><div class="pista">{#each PEZZI as [da, a] (da)}<i class="pezzo" style={posto(da, a)}></i>{/each}</div>
        <span class="lato">Calendario</span><div class="pista">{#each blocchi as b (b.da)}<i class="blocco" style={posto(b.da, b.a)}></i>{/each}</div>
        <span></span><div class="ore">{#each [780, 810, 840] as m (m)}<span style="left:{((m - DA) / (A - DA)) * 100}%">{ora(m)}</span>{/each}</div></div>
      <ul>{#each blocchi as b (b.da)}<li><b>{ora(b.da)}-{ora(b.a)}</b><span><strong>Sala: {min(b.minuti)} di video</strong>{#if c.titoli}<span class="nota">{b.titoli.join(', ')}</span>{/if}</span></li>{:else}<li>Nessun evento con queste scelte.</li>{/each}</ul>
    </div>
    <p class="nota su">L’evento arriva qualche minuto dopo che smetti, anche a Sala chiusa, e non ti segna come occupato.{' '}{#if c.ultimo}{@const [g, h] = cal.quando(c.ultimo.da)}Ultimo evento: {g}, {h}-{cal.quando(c.ultimo.a)[1]}.{/if}</p>
  </div>
{/if}
<style>
  h2 { padding-bottom: 8px; }
  p { margin: 0; }
  .primo { border-top: 0; }
  .intro { padding: 2px 0 16px; }
  .su { padding-top: 12px; }
  .errore.su { padding: 10px 14px; margin-top: 12px; }
  .guasto { margin-bottom: 12px; }
  form { padding-top: 6px; }
  .esempio { margin-top: 14px; }
  .linea { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 6px 12px; align-items: center; padding: 14px 0 4px; }
  .lato { font-size: 14px; color: var(--tenue2); }
  .pista { position: relative; height: 26px; border-radius: 6px; background: #fff; overflow: hidden; }
  .pista i { position: absolute; top: 0; bottom: 0; border-radius: 6px; transition: width .24s var(--curva); }
  .pezzo { background: var(--arancio); }
  .blocco { background: var(--prugna3); }
  .ore { position: relative; height: 20px; font-size: 14px; color: var(--tenue2); }
  .ore span { position: absolute; transform: translateX(-50%); }
  ul { margin: 8px 0 0; padding: 0; list-style: none; }
  li { display: flex; gap: 12px; }
  ul li { border-top: 1px solid var(--riga); padding: 8px 0; }
  ul b { flex: none; white-space: nowrap; width: 100px; font-variant-numeric: tabular-nums; }
  ul .nota, ul strong { display: block; }
</style>
