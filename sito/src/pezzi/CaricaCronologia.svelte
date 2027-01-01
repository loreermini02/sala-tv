<script>
  // Come avere il file da Google e dove metterlo. Nel primo avvio, nella pagina dell'analisi e in Canali.
  // iscrizioni: dove servono solo i canali va bene anche un file senza cronologia, e qui arriva l'elenco.
  // Aprendo Takeout si segna che il file è chiesto: in Home resta un promemoria finché non arriva.
  import { analisi } from '../lib/analisi.svelte.js';
  import { guida } from '../lib/guida.svelte.js';
  let { fatto, iscrizioni } = $props();
  const GUAI = {
    html: ['La cronologia è in formato HTML', 'La Sala legge solo il JSON. Su Takeout apri «Più formati», poi alla voce Cronologia scegli JSON, e scarica di nuovo.'],
    senza: ['Qui dentro la cronologia non c’è', 'Su Takeout, tra i dati di YouTube, spunta anche la cronologia. Se vuoi solo i canali delle tue iscrizioni, importali da Canali.'],
    vuota: ['La cronologia è vuota', 'Forse su YouTube è in pausa. Riattivala, e tra qualche settimana chiedi un file nuovo.'],
    pezzi: ['Manca una parte del file', 'Google ha diviso lo zip in più parti e quella con la cronologia non c’è. Scaricale tutte e sceglile insieme.'],
    rotto: ['Non riesco a leggere questo file', 'Forse lo scaricamento si è interrotto. Scaricalo di nuovo da Takeout e riprova.']
  };
  let guaio = $state(''), leggo = $state(false), sopra = $state(false);
  async function leggi(file) {
    if (!file.length || leggo) return;
    guaio = ''; leggo = true;
    try { await analisi.carica([...file]); leggo = false; fatto(); }
    catch (e) {
      const l = iscrizioni && e?.guaio ? await (await import('../lib/takeout.js')).soloIscrizioni([...file]).catch(() => []) : []; leggo = false;
      if (l.length) return iscrizioni(l);
      guaio = GUAI[e?.guaio] ? e.guaio : 'rotto'; if (!e?.guaio) console.warn('Cronologia:', e); }
  }
  const scelto = (e) => { const l = [...e.target.files]; e.target.value = ''; leggi(l); };
  // Anche trascinando qui il file, o la cartella già aperta.
  async function dentro(voce) {
    if (voce.isFile) return [await new Promise((si, no) => voce.file(si, no))];
    const r = voce.createReader(), l = [];
    for (let p; (p = await new Promise((si, no) => r.readEntries(si, no))).length;) for (const v of p) l.push(...await dentro(v));
    return l;
  }
  async function lasciato(e) {
    e.preventDefault(); sopra = false;
    const voci = [...e.dataTransfer.items].map((x) => x.webkitGetAsEntry?.()).filter(Boolean);
    try { leggi((await Promise.all(voci.map(dentro))).flat()); } catch { guaio = 'rotto'; }
  }
</script>
<ol class={['passi', { sopra }]} ondragover={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); sopra = true; } }} ondragleave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) sopra = false; }} ondrop={lasciato}>
  <li><div><h3>Chiedi il file a Google</h3><div>Su <a href="https://takeout.google.com" target="_blank" rel="noopener" onclick={() => guida.chiedi()}>Google Takeout</a> togli la spunta a tutto tranne YouTube, e di YouTube tieni cronologia e iscrizioni. Poi in «Più formati», alla voce Cronologia, scegli JSON.{iscrizioni ? ' Se ti servono solo i canali delle tue iscrizioni, lascia solo quelle.' : ''}</div></div></li>
  <li><div><h3>Aspetta l’email</h3><div>Di solito arriva in giornata, a volte dopo qualche giorno.{iscrizioni ? ' Con le sole iscrizioni bastano pochi minuti.' : ''} Intanto usa la Sala: te lo ricordo in Home. Poi hai circa 7 giorni per scaricarlo.</div></div></li>
  <li><div><h3>Carica il file</h3><div>La Sala lo legge qui, sul tuo computer. Vanno bene lo zip, la cartella già aperta o il file {iscrizioni ? '.json o .csv' : '.json'}.</div>
    {#if guaio}<div class="errore" role="alert"><strong>{GUAI[guaio][0]}</strong><div>{GUAI[guaio][1]}</div></div>{/if}
    <div class="fila">
      <label class={['tasto forte file', { leggo }]}>{leggo ? 'Leggo il file…' : guaio ? 'Scegli un altro file' : 'Scegli il file'}<input type="file" multiple accept=".zip,.json,.csv,application/zip,application/json,text/csv" disabled={leggo} onchange={scelto} class="solo-voce"></label>
      {#if !leggo}<label class="link file">Scegli la cartella<input type="file" webkitdirectory onchange={scelto} class="solo-voce"></label>{/if}
    </div></div></li>
</ol>
<style>
  .file { position: relative; display: inline-flex; align-items: center; cursor: pointer; }
  .file:focus-within { outline: 3px solid var(--arancio); outline-offset: 2px; }
  .tasto.file { min-height: 48px; color: var(--testo); }
  .leggo { opacity: .7; cursor: default; }
  .fila { gap: 8px 18px; margin-top: 12px; }
  .errore { margin-top: 12px; font-weight: 400; color: var(--testo); }
  .errore strong { display: block; }
  .sopra { border-radius: 12px; outline: 3px dashed var(--arancio); outline-offset: 10px; }
</style>
