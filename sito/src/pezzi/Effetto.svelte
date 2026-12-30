<script>
  // Che cosa cambierebbe con questa regola, sui video aperti su YouTube negli ultimi 3 mesi.
  // Previsione: si rifanno quei giorni uno per uno, con le stesse abitudini, e si guarda quali video la regola lascerebbe partire.
  // Contano giorni, orari, limite e Time Extra. Il file di Google non dice i minuti guardati: per il limite si usa la durata del video.
  import { analisi } from '../lib/analisi.svelte.js';
  import { MESI3 } from '../lib/abitudini.js';
  import { aperte, corto, dataTxt, extraDi, limiteDi, oltre, taglia, unisci } from '../lib/orari.js';
  import { vai } from '../lib/rotta.svelte.js';
  // carica: dove si va per il file. Da una regola si torna qui, con la bozza com'era.
  let { r, regole = [], carica = () => vai('analisi/nuova/regole') } = $props();
  analisi.apri();
  let durata = $derived(Math.min(MESI3, analisi.giorni)), periodo = $derived(durata < MESI3 - 7 ? 'In questo file' : 'Negli ultimi 3 mesi');
  let attivi = $derived([0, 1, 2, 3, 4, 5, 6].filter((i) => r.giorni[i].attivo));
  let fasce = $derived(r.giorni.map((g, i) => { const ieri = r.giorni[(i + 6) % 7]; return unisci([...taglia(aperte(g)), ...(ieri.attivo ? oltre(aperte(ieri)) : [])]); }));
  const presa = (v) => regole.some((o) => !o.generale && o.attiva && o.id !== r.id && o.canali.includes(v.canale) && o.giorni[v.giorno].attivo);
  // Un video parte se quando comincia c'è ancora tempo. Quelli rimasti fuori possono entrare con i Time Extra di quel giorno.
  function giornata(l) {
    const g = r.giorni[l[0].giorno], tetto = limiteDi(g), x = extraDi(g); let usati = 0, minuti = 0, video = 0;
    return [...l].sort((a, b) => a.minuto - b.minuto).map((v) => {
      if (fasce[v.giorno].some((f) => v.minuto >= f[0] && v.minuto < f[1]) && usati < tetto) { usati += v.dura; return { ...v, resta: true }; }
      if (x && video < x.video * x.volte && minuti < x.minuti * x.volte) { video++; minuti += v.dura; return { ...v, resta: true }; }
      return { ...v, resta: false };
    });
  }
  let miei = $derived([...Map.groupBy(analisi.recenti.filter((v) => r.giorni[v.giorno].attivo && (r.generale ? !presa(v) : r.canali.includes(v.canale))), (v) => v.fa).values()].flatMap(giornata));
  let mappa = $derived.by(() => { const q = r.giorni.map(() => Array.from({ length: 24 }, () => [0, 0])); for (const v of miei) q[v.giorno][Math.floor(v.minuto / 60)][v.resta ? 0 : 1]++; return q; });
  let massimo = $derived(Math.max(1, ...mappa.flat().map(([a, b]) => a + b)));
  // Sempre a settimana (Lorenzo, 30/12). Sotto un video si dice "meno di 1".
  const media = (l) => l.length / (durata / 7), detto = (n) => n && n < .5 ? 'meno di 1' : String(Math.round(n));
  let resta = $derived(miei.filter((v) => v.resta)), ora = $derived(media(miei)), dopo = $derived(media(resta)), fermati = $derived(resta.length < miei.length), meno = $derived(Math.round(ora) - Math.round(dopo));
</script>
{#if !analisi.letta}<div class="nota">Guardo la tua cronologia…</div>
{:else if !analisi.c}
  <div class="riquadro invito"><div>Con la tua cronologia di YouTube vedi quanti video in meno sarebbero, prima di salvare.</div><button class="tasto bianco" onclick={carica}>Carica la cronologia</button></div>
{:else if !r.generale && !r.canali.length}<div class="nota">Scegli almeno un canale per vedere l’effetto.</div>
{:else if !miei.length}<div class="nota">{periodo} non hai aperto video di questi canali su YouTube.</div>
{:else}
  <div class="riquadro">
    <div class="tanti">{!resta.length ? 'Nessun video' : dopo < .5 ? 'Meno di 1 video a settimana' : 'Circa ' + detto(dopo) + ' video a settimana'}</div>
    <div>{fermati && dopo < .5 ? 'Adesso sono ' + (ora < .5 ? 'già ' : 'circa ') + detto(ora) : meno > 0 ? meno + ' in meno di adesso' : fermati ? 'Poco meno di adesso' : 'Come adesso'}.</div>
    <div class="paragone">{#each [['Adesso', ora], ['Con la regola', dopo]] as [n, x] (n)}<span>{n}</span><i><b style:width="{100 * x / ora}%"></b></i><strong>{detto(x)}</strong>{/each}</div>
    <div class="dati"><span>Ultimo caricamento: <strong>{dataTxt(analisi.dati.caricato)} {analisi.dati.caricato.slice(0, 4)}</strong></span><button class="link" onclick={carica}>Carica una nuova analisi</button></div>
  </div>
  <div class="legenda">{#if fermati}<span><i></i>Potresti ancora vederli</span><span><i class="no"></i>Li ferma la regola</span>{:else}<span><i></i>Restano tutti</span>{/if}</div>
  <div class="ore" aria-hidden="true"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
  {#each attivi as i (i)}<div class="giorno"><span class="nome">{corto(i)}</span><span class="celle">{#each mappa[i] as [si, no], h (h)}<i class={{ no: no > si }} style:--quanto="{si + no ? 22 + 78 * (si + no) / massimo : 0}%" title="{corto(i)}, dalle {h} alle {h + 1}: {si + no} video{no ? ', ' + no + ' fermati' : ''}"></i>{/each}</span><span class="lim"></span></div>{/each}
  <div class="nota">I video che hai aperto {durata < MESI3 - 7 ? 'in ' + durata + ' giorni' : 'negli ultimi 3 mesi'}, ora per ora. Più il colore è forte, più sono.</div>
{/if}
<style>
  .riquadro { margin-top: 8px; }
  .invito { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; }
  .invito div { flex: 1 1 260px; }
  .bianco { background: #fff; }
  .tanti { font: 700 24px/1.15 var(--titoli); }
  .paragone { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 6px 12px; align-items: center; padding: 10px 0; }
  .paragone i { height: 12px; border-radius: 6px; background: #E3D3DE; overflow: hidden; }
  .paragone b { display: block; height: 100%; border-radius: 6px; background: var(--prugna3); transition: width .25s; }
  .paragone strong { min-width: 24px; text-align: right; }
  .dati { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 16px; margin-top: 10px; border-top: 1px solid #D9C6D3; padding-top: 4px; font-size: 14px; }
  .dati strong { font-weight: 600; }
  .legenda { display: flex; flex-wrap: wrap; gap: 4px 20px; padding: 14px 0 6px; font-size: 14px; }
  .legenda span { display: flex; align-items: center; gap: 8px; }
  .legenda i { width: 16px; height: 16px; border-radius: 4px; background: var(--prugna3); }
  .legenda .no { background: #F2590D; }
  .ore { display: flex; justify-content: space-between; padding: 0 78px 0 48px; font-size: 13px; color: var(--tenue2); }
  .giorno { display: flex; align-items: center; gap: 12px; height: 27px; }
  .nome { flex: none; width: 36px; font-weight: 500; }
  .celle { flex: 1; display: grid; grid-template-columns: repeat(24, minmax(0, 1fr)); gap: 2px; }
  .celle i { height: 24px; border-radius: 4px; background: color-mix(in srgb, var(--prugna3) var(--quanto), var(--soffice)); }
  .celle .no { background: color-mix(in srgb, #F2590D var(--quanto), var(--soffice)); }
  .lim { flex: none; width: 66px; }
  .nota { padding-top: 6px; }
</style>
