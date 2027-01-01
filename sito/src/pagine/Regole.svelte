<script module>
  // Fuori dalla pagina: una bozza non si perde cambiando pagina.
  let banco = $state.raw({ aperta: null, bozza: null });   // bozza: { r, nuova, avvisa, guaio }
</script>
<script>
  import { tick, untrack } from 'svelte';
  import { sala } from '../lib/sala.svelte.js';
  import { rotta } from '../lib/rotta.svelte.js';
  import { tempo } from '../lib/tempo.svelte.js';
  import { COLORI, daSalvare, dataTxt } from '../lib/orari.js';
  import { controllo, insieme } from '../lib/compatibili.js';
  import { tipoDi } from '../lib/rete.js';
  import Calendario from '../pezzi/Calendario.svelte';
  import { analisi } from '../lib/analisi.svelte.js';
  import FineAvvisi from '../pezzi/FineAvvisi.svelte';
  import SchedaRegola from '../pezzi/SchedaRegola.svelte';
  analisi.apri();
  let salvo = $state(false), regole = $derived(tempo.scelte.ora), b = $derived(banco.bozza);
  const mostra = (l) => l.some((r) => !r.generale && !r.temi);
  const nome = (r) => r.generale ? (mostra(regole) || b?.nuova && !b.r.temi ? 'Tutti gli altri canali' : 'Tutti i canali') : r.nome || 'Nuova regola';
  let mostrate = $derived([...(b?.nuova && !regole.some((r) => r.id === b.r.id) ? [b.r] : []), ...regole.map((r) => b?.r.id === r.id ? b.r : r)]);
  let no = $derived(b && controllo(b.r, regole, tempo.giorno, nome, (id) => sala.nomeCanale(id)));
  const avvisa = () => { banco = { aperta: b.r.id, bozza: { ...b, avvisa: true } }; };
  const metti = (r, d) => { banco = { aperta: r.id, bozza: { nuova: !!b?.nuova, r: { ...r, ...d } } }; };
  const chiudi = () => { banco = { aperta: null, bozza: null }; };

  function nuova() {
    if (b) return avvisa();
    const libero = COLORI.findIndex((_, k) => !regole.some((x) => !x.generale && x.colore === k)), generale = regole.at(-1);
    const r = { id: crypto.randomUUID(), generale: false, nome: '', colore: libero < 0 ? regole.length % COLORI.length : libero, versione: null, attiva: true, canali: [], temi: null, giorni: generale.giorni.map((g) => ({ ...g, fasce: g.fasce.map((f) => [...f]) })), eccezioni: [] };
    banco = { aperta: r.id, bozza: { nuova: true, r } };
    vedi(r.id);
  }
  async function vedi(id) { await tick(); document.getElementById('regola-' + id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
  function apriDa(id) { if (b && b.r.id !== id) avvisa(); else if (!b) banco = { aperta: id, bozza: null }; vedi(b ? b.r.id : id); }

  // Da Statistiche si arriva sulla regola giusta: #/regole/<id>.
  if (rotta.id && tempo.scelte.ora.some((r) => r.id === rotta.id)) untrack(() => apriDa(rotta.id));

  async function manda(r, togli) {
    // Si mandano solo le regole che cambiano: questa, più quelle a cui si toglie un canale o si copia un'eccezione.
    const cambiate = insieme(regole, r, togli, tempo.giorno).filter((x) => { const v = regole.find((y) => y.id === x.id); return !v || x.id === r.id || JSON.stringify(v) !== JSON.stringify(x); });
    salvo = true;
    try { await tempo.salva(cambiate.map((x) => ({ id: x.id, nome: x.nome.trim(), colore: x.colore, versione: x.versione, dati: daSalvare(x) }))); chiudi(); tempo.sfoglia = ''; sala.ricorda(); sala.avverti('Regola «' + (r.nome.trim() || nome(r)) + '» salvata.'); }
    catch (e) {
      const t = tipoDi(e);
      if (t === 'cambiata') { await tempo.sincronizza().catch(() => {}); banco = { aperta: r.id, bozza: { ...b, r, guaio: 'altrove' } }; }
      else { banco = { aperta: r.id, bozza: { ...b, r, guaio: 'rete' } }; if (t !== 'rete') sala.inciampa(e); }
    }
    salvo = false;
  }
  function tieni(questa) {
    if (!questa) { chiudi(); sala.avverti('Tengo la regola dell’altro dispositivo.'); return; }
    // Se di là è stata eliminata, qui torna come nuova.
    const la = regole.find((x) => x.id === b.r.id);
    manda({ ...b.r, versione: la ? la.versione : null, id: la ? la.id : crypto.randomUUID() });
  }
  async function elimina(r) {
    salvo = true;
    try {
      await tempo.salva([], [r.id]); chiudi();
      sala.avverti('Regola «' + r.nome + '» eliminata.', () => { const riga = tempo.righe.find((x) => x.id === r.id); tempo.salva([{ id: r.id, nome: r.nome, colore: r.colore, versione: riga?.versione ?? null, dati: daSalvare(r) }]).catch((e) => sala.inciampa(e)); });
    } catch (e) { sala.inciampa(e); }
    salvo = false;
  }
</script>
<div class="pagina entra">
  <h1>Regole</h1><p>Quando e quanto puoi guardare. Se togli tempo la modifica vale subito, se ne aggiungi vale da domani.</p>
  <Calendario regole={mostrate} bozza={b?.r} {nome} apri={apriDa} />
  <div class="colonne">
    <section class="larga" aria-label="Le tue regole">
      <div class="capo"><h2>Le tue regole</h2><button class="tasto forte" onclick={nuova}>Aggiungi regola</button></div>
      {#each mostrate.map((r) => ({ r, mia: b?.r.id === r.id })) as { r, mia } (r.id)}
        <SchedaRegola {r} salvata={mia ? regole.find((x) => x.id === r.id) || r : r} inBozza={mia} nuova={mia && b.nuova} aperta={banco.aperta === r.id} no={mia ? no : null} {nome} guaio={mia ? b.guaio : ''} {salvo} avvisa={mia && b.avvisa}
          apri={() => { if (b) avvisa(); else banco = { aperta: banco.aperta === r.id ? null : r.id, bozza: null }; }} metti={(d) => metti(r, d)} salva={(togli) => manda(r, togli)} annulla={chiudi} elimina={() => elimina(r)} {tieni} />
      {/each}
    </section>
    <div class="lato">
      <section aria-label="Le tue abitudini su YouTube" class="abitudini"><h2>Le tue abitudini su YouTube</h2><p>{analisi.c ? 'In quali giorni e a che ora guardi YouTube. I temi sono in Interessi, i canali in Canali. Ultimo caricamento: ' + dataTxt(analisi.dati.caricato) + ' ' + analisi.dati.caricato.slice(0, 4) + '.' : 'Carica la tua cronologia di YouTube: ti propongo degli orari, e per ogni regola vedi quanti video in meno guarderesti.'}</p>
        <div class="fila"><a class="tasto" href="#/analisi">{analisi.c ? 'Vedi quando guardi' : 'Carica la cronologia'}</a>{#if analisi.c}<a class="link" href="#/guida/orari">Orari suggeriti</a>{/if}</div></section>
      <section><FineAvvisi /></section></div>
  </div>
</div>
<style>
  p { padding: 8px 0 18px; color: var(--tenue); }
  .colonne { display: flex; flex-wrap: wrap; gap: 36px 44px; align-items: flex-start; }
  .larga { flex: 1.75 1 480px; min-width: 0; }
  .abitudini { margin-bottom: 36px; }
  .abitudini .fila { align-items: center; gap: 4px 16px; }
  .abitudini .tasto { color: inherit; text-decoration: none; }
  .abitudini .link { display: flex; align-items: center; min-height: 44px; }
  .lato { flex: 1 1 280px; min-width: 0; }
  .capo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding-bottom: 14px; }
</style>
