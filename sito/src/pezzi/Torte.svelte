<script module>
  // 2,7% non diventa 3%: la soglia per entrare è lì.
  export const parte = (q) => !q ? '0%' : q < 0.01 ? 'meno dell’1%' : q >= 0.025 && q < 0.03 ? (Math.floor(q * 1000) / 10).toLocaleString('it') + '%' : Math.round(q * 100) + '%';
</script>
<script>
  // Le stesse parti, viste una accanto all'altra: ogni torta divide i temi nello stesso ordine e con gli stessi colori: uno per gruppo, e dentro il gruppo una sfumatura per tema.
  // Passando su un tema lo si vede in tutte: al centro c'è quanto pesa in ognuna. Un clic lo tiene.
  import { ENTRA } from '../lib/abitudini.js';
  import { GRIGIO, GRUPPI } from '../lib/colori.js';
  // torte: { id, titolo, corto, dove, sotto, dentro, quote: Map(tema, parte), piccoli, vuota }. temi: { id, nome, gruppo }, nell'ordine in cui vanno messi dentro il gruppo.
  // piccoli: i temi che in quella torta non hanno una fetta loro. Si sommano in «Altri temi», insieme ai video dal tema incerto.
  let { torte, temi, tinta } = $props();
  const R = 92, DENTRO = 60, ALTRI = { id: '', nome: 'Altri temi', gruppo: '' };
  let sopra = $state(null), fermo = $state(null), casa = $state();
  let su = $derived(sopra ?? fermo), gruppi = Object.keys(GRUPPI);
  let ordine = $derived([...temi].sort((a, b) => gruppi.indexOf(a.gruppo) - gruppi.indexOf(b.gruppo)));   // dentro il gruppo resta l'ordine di chi chiama
  const p = (a, r) => (Math.cos(a) * r).toFixed(2) + ' ' + (Math.sin(a) * r).toFixed(2);
  function anello(da, q) {
    const a = 2 * Math.PI * da - Math.PI / 2, b = a + 2 * Math.PI * Math.min(q, .9999), g = q > .5 ? 1 : 0;
    return 'M' + p(a, R) + 'A' + R + ' ' + R + ' 0 ' + g + ' 1 ' + p(b, R) + 'L' + p(b, DENTRO) + 'A' + DENTRO + ' ' + DENTRO + ' 0 ' + g + ' 0 ' + p(a, DENTRO) + 'Z';
  }
  let viste = $derived(torte.map((x) => {
    let da = 0; const l = ordine.filter((t) => x.quote.get(t.id) && !x.piccoli?.has(t.id)).map((t) => ({ ...t, q: x.quote.get(t.id) })), resto = 1 - l.reduce((a, t) => a + t.q, 0);
    if (l.length && resto > .004) l.push({ ...ALTRI, q: resto });
    // Fra un gruppo e l'altro c'è più spazio che fra due temi dello stesso gruppo: a colpo d'occhio si vedono i gruppi.
    const fette = l.map((t, i) => {
      const s = l.length > 1 ? Math.min(.004, t.q / 4) : 0, a = l.at(i - 1).gruppo !== t.gruppo ? s : 0, b = l[(i + 1) % l.length].gruppo !== t.gruppo ? s : 0;
      const d = anello(da + a, t.q - a - b); da += t.q; return { ...t, d };
    });
    return { ...x, fette };
  }));
  // Un tema senza una fetta sua accende «Altri temi»; «Altri temi» accende nelle altre torte i temi che contiene.
  const dentro = (id) => torte.some((x) => x.piccoli?.has(id));
  const acceso = (x, id) => su === '' ? !id || dentro(id) : id === (x.piccoli?.has(su) ? '' : su);
  const pesa = (x) => su === '' ? x.fette.filter((t) => acceso(x, t.id)).reduce((a, t) => a + t.q, 0) : x.quote.get(su) || 0;
  let altri = $derived(ordine.filter((t) => dentro(t.id)).map((t) => t.nome));
  let incerti = $derived(viste.some((x) => (x.fette.find((t) => !t.id)?.q || 0) - [...(x.piccoli || [])].reduce((a, t) => a + (x.quote.get(t) || 0), 0) > .004));
  // Sotto, ogni tema una volta sola con quanto pesa in ogni torta. In due colonne, più o meno lunghe uguali.
  let colonne = $derived.by(() => {
    const fetta = (x, id) => x.fette.find((t) => t.id === id)?.q || 0;
    // parti: quanto è la fetta. q: quanto pesa davvero, anche se sta dentro «Altri temi».
    const blocchi = gruppi.map((g) => ({ gruppo: g, temi: ordine.filter((t) => t.gruppo === g && viste.some((x) => fetta(x, t.id))).map((t) => ({ ...t, parti: viste.map((x) => fetta(x, t.id)), q: viste.map((x) => x.quote.get(t.id) || 0) })) })).filter((b) => b.temi.length);
    const alto = (b) => b.temi.length + 1.4, tutto = blocchi.reduce((a, b) => a + alto(b), 0), due = [[], []]; let fin = 0;
    for (const b of blocchi) { due[fin + alto(b) / 2 <= tutto / 2 ? 0 : 1].push(b); fin += alto(b); }
    return due.filter((c) => c.length);
  });
  // «Altri temi» non è di nessun gruppo: sta da solo, al centro sotto le due colonne.
  let resto = $derived(viste.map((x) => ({ q: x.fette.find((t) => !t.id)?.q, dove: x.dove })).filter((x) => x.q));
  const cifra = (q) => q ? parte(q).replace('meno dell’1%', '<1%') : '–';
  const nome = (id) => id === '' ? ALTRI.nome : temi.find((t) => t.id === id)?.nome;
  const tieni = (id) => { fermo = fermo === id ? null : id; };
</script>
<svelte:document onpointerdown={(e) => { if (fermo !== null && !casa?.contains(e.target)) fermo = null; }} onkeydown={(e) => { if (e.key === 'Escape') fermo = null; }} />
<div class="casa" bind:this={casa}>
  <div class="torte" style:--quante={torte.length}>
    {#each viste as x (x.id)}<div class="una" role="group" aria-label={x.titolo}><h3>{x.titolo}</h3><p class="nota">{x.sotto}</p>
      {#if !x.fette.length}<div class="vuota">{x.vuota}</div>
      {:else}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="tonda" onpointerleave={() => { sopra = null; }}>
          <svg viewBox="-100 -100 200 200" role="img" aria-label={x.fette.map((t) => t.nome + ' ' + parte(t.q)).join(', ')}>
            {#each x.fette as t (t.id)}<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions --><path d={t.d} fill={t.id ? tinta(t.id) : GRIGIO} class={{ via: su !== null && !acceso(x, t.id) }} data-fetta={t.id} onpointerenter={() => { sopra = t.id; }} onclick={() => tieni(t.id)} />{/each}
          </svg>
          <div class="centro" aria-hidden="true">{#if su !== null}<span>{nome(su)}</span><strong>{parte(pesa(x))}</strong>{#if x.piccoli?.has(su)}<span class="dove">in Altri temi</span>{/if}{:else}<span>{x.dentro}</span>{/if}</div>
        </div>
      {/if}</div>{/each}
  </div>
  <div class="colonne">{#each colonne as c, n (n)}<table>
    <thead><tr><td></td>{#each torte as x (x.id)}<th scope="col">{x.corto}</th>{/each}</tr></thead>
    {#each c as b (b.gruppo)}<tbody>
      <tr class="gruppo"><th scope="row">{b.gruppo}</th>{#each torte as x, i (x.id)}<td>{cifra(b.temi.reduce((a, t) => a + t.parti[i], 0))}</td>{/each}</tr>
      {#each b.temi as t (t.id)}<tr class={['tema', { via: su !== null && su !== t.id && !(su === '' && dentro(t.id)), su: su === t.id }]} onpointerenter={() => { sopra = t.id; }} onpointerleave={() => { sopra = null; }}><th scope="row"><button aria-pressed={fermo === t.id} onclick={() => tieni(t.id)}><i style:background={tinta(t.id)}></i><span class="nome">{t.nome}</span></button></th>{#each t.q as q, i (i)}<td class={{ niente: !t.parti[i] }} title={q && !t.parti[i] ? 'Nella torta è dentro «Altri temi»' : undefined}>{cifra(q)}</td>{/each}</tr>{/each}
    </tbody>{/each}
  </table>{/each}</div>
  {#if resto.length}<button class={['altri', { via: su !== null && su !== '' && !dentro(su), su: su === '' }]} aria-pressed={fermo === ''} onpointerenter={() => { sopra = ''; }} onpointerleave={() => { sopra = null; }} onclick={() => tieni('')}>
    <span class="capo"><i style:background={GRIGIO}></i>{ALTRI.nome}{#each resto as x (x.dove)}<span><b>{parte(x.q)}</b> {x.dove}</span>{/each}</span>
    {#if altri.length}<small>Visti per meno del {Math.round(ENTRA * 100)}% ciascuno: {altri.join(', ')}.</small>{/if}{#if incerti}<small>{altri.length ? 'Ci sono anche i video' : 'Sono i video'} di cui non riconosco il tema.</small>{/if}
  </button>{/if}
</div>
<style>
  .casa { margin-bottom: 30px; }
  .torte { display: grid; grid-template-columns: repeat(var(--quante), minmax(0, 280px)); justify-content: space-around; gap: 28px; }
  h3 { font-size: 18px; line-height: 1.25; text-align: center; }
  .una > .nota { margin-top: 2px; text-align: center; }
  .tonda { position: relative; width: 200px; margin: 14px auto 12px; }
  svg { display: block; width: 200px; height: 200px; }
  path { stroke: #fff; stroke-width: 1.4; cursor: pointer; transition: opacity .15s; }
  path.via { opacity: .18; }
  .centro { position: absolute; inset: 44px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; pointer-events: none; font-size: 14px; line-height: 1.2; color: var(--tenue); }
  .centro .dove { margin-top: 4px; font-size: 12.5px; }
  .centro strong { margin-top: 3px; font: 700 26px/1 var(--titoli); color: var(--testo); }
  .colonne { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 56px; align-items: start; margin-top: 20px; border-top: 1px solid var(--riga); padding-top: 12px; }
  table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 15px; }
  th { font-weight: 400; text-align: left; }
  td, thead th { width: 76px; padding: 0 8px 0 0; text-align: right; font-variant-numeric: tabular-nums; }
  thead td { width: auto; }
  thead th { font-size: 13px; color: var(--tenue); }
  .gruppo > * { border-bottom: 1px solid var(--riga); padding-top: 12px; padding-bottom: 3px; font-size: 13px; font-weight: 600; color: var(--tenue); }
  .tema { transition: opacity .15s; }
  .tema td { font-weight: 600; }
  .tema .niente { font-weight: 400; color: var(--tenue); }
  .tema.via { opacity: .45; }
  .tema.su { background: var(--riquadro); }
  .altri { display: block; width: fit-content; max-width: 720px; margin: 16px auto 0; border-radius: 12px; padding: 8px 18px 10px; font-size: 15px; text-align: center; transition: opacity .15s; }
  .altri.via { opacity: .45; }
  .altri.su { background: var(--riquadro); }
  .capo { display: flex; align-items: center; justify-content: center; gap: 9px; }
  small { display: block; margin-top: 3px; font-size: 13.5px; line-height: 1.4; color: var(--tenue); }
  .tema button { display: flex; align-items: center; gap: 9px; width: 100%; min-height: 28px; font-size: 15px; text-align: left; }
  .nome { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  i { flex: none; width: 11px; height: 11px; border-radius: 50%; }
  .vuota { margin-top: 14px; border-radius: 12px; background: var(--riquadro); padding: 40px 20px; text-align: center; color: var(--tenue); }
  @media (max-width: 900px) { .torte { grid-template-columns: minmax(0, 320px); justify-content: center; } .colonne { grid-template-columns: minmax(0, 1fr); } }
</style>
