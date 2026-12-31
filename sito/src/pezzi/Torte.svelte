<script module>
  // 2,7% non diventa 3%: la soglia per entrare è lì.
  export const parte = (q) => !q ? '0%' : q < 0.01 ? 'meno dell’1%' : q >= 0.025 && q < 0.03 ? (Math.floor(q * 1000) / 10).toLocaleString('it') + '%' : Math.round(q * 100) + '%';
</script>
<script>
  // Le stesse parti, viste una accanto all'altra: ogni torta divide i temi nello stesso ordine e con gli stessi colori, uno per gruppo.
  // Passando su un tema lo si vede in tutte: al centro c'è quanto pesa in ognuna. Un clic lo tiene.
  import { GRIGIO, GRUPPI, tintaDi } from '../lib/colori.js';
  // torte: { id, titolo, sotto, quote: Map(tema, parte), vuota }. temi: { id, nome, gruppo }, nell'ordine in cui vanno messi dentro il gruppo.
  let { torte, temi } = $props();
  const R = 92, DENTRO = 60, PRIMI = 4, INCERTO = { id: '', nome: 'Tema incerto', gruppo: '' };
  let sopra = $state(null), fermo = $state(null), casa = $state();
  let su = $derived(sopra ?? fermo), gruppi = Object.keys(GRUPPI);
  let ordine = $derived([...temi].sort((a, b) => gruppi.indexOf(a.gruppo) - gruppi.indexOf(b.gruppo)));   // dentro il gruppo resta l'ordine di chi chiama
  let usati = $derived(gruppi.filter((g) => ordine.some((t) => t.gruppo === g && torte.some((x) => x.quote.get(t.id)))));
  const p = (a, r) => (Math.cos(a) * r).toFixed(2) + ' ' + (Math.sin(a) * r).toFixed(2);
  function anello(da, q) {
    const a = 2 * Math.PI * da - Math.PI / 2, b = a + 2 * Math.PI * Math.min(q, .9999), g = q > .5 ? 1 : 0;
    return 'M' + p(a, R) + 'A' + R + ' ' + R + ' 0 ' + g + ' 1 ' + p(b, R) + 'L' + p(b, DENTRO) + 'A' + DENTRO + ' ' + DENTRO + ' 0 ' + g + ' 0 ' + p(a, DENTRO) + 'Z';
  }
  let viste = $derived(torte.map((x) => {
    let da = 0; const l = ordine.filter((t) => x.quote.get(t.id)).map((t) => ({ ...t, q: x.quote.get(t.id) })), resto = 1 - l.reduce((a, t) => a + t.q, 0);
    if (l.length && resto > .004) l.push({ ...INCERTO, q: resto });
    // Fra un gruppo e l'altro c'è più spazio che fra due temi dello stesso gruppo: a colpo d'occhio si vedono i gruppi.
    const fette = l.map((t, i) => {
      const s = l.length > 1 ? Math.min(.004, t.q / 4) : 0, a = l.at(i - 1).gruppo !== t.gruppo ? s : 0, b = l[(i + 1) % l.length].gruppo !== t.gruppo ? s : 0;
      const d = anello(da + a, t.q - a - b); da += t.q; return { ...t, d };
    });
    return { ...x, fette, primi: l.filter((t) => t.id).sort((a, b) => b.q - a.q).slice(0, PRIMI) };
  }));
  const nome = (id) => id === '' ? INCERTO.nome : temi.find((t) => t.id === id)?.nome;
  const tieni = (id) => { fermo = fermo === id ? null : id; };
</script>
<svelte:document onpointerdown={(e) => { if (fermo !== null && !casa?.contains(e.target)) fermo = null; }} onkeydown={(e) => { if (e.key === 'Escape') fermo = null; }} />
<div class="casa" bind:this={casa}>
  <div class="torte" style:--quante={torte.length}>
    {#each viste as x (x.id)}<div class="una" role="group" aria-label={x.titolo}><h3>{x.titolo}</h3><p class="nota">{x.sotto}</p>
      {#if !x.fette.length}<div class="vuota">{x.vuota}</div>
      {:else}{const q = $derived(su === null ? 0 : x.fette.find((t) => t.id === su)?.q || 0)}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="tonda" onpointerleave={() => { sopra = null; }}>
          <svg viewBox="-100 -100 200 200" role="img" aria-label={x.fette.map((t) => t.nome + ' ' + parte(t.q)).join(', ')}>
            {#each x.fette as t (t.id)}<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions --><path d={t.d} fill={tintaDi(t.gruppo)} class={{ via: su !== null && su !== t.id }} data-fetta={t.id} onpointerenter={() => { sopra = t.id; }} onclick={() => tieni(t.id)} />{/each}
          </svg>
          <div class="centro" aria-hidden="true">{#if su !== null}<span>{nome(su)}</span><strong>{parte(q)}</strong>{:else}<span>{x.fette.filter((t) => t.id).length === 1 ? '1 tema' : x.fette.filter((t) => t.id).length + ' temi'}</span>{/if}</div>
        </div>
        <ul>{#each x.primi as t (t.id)}<li><button aria-pressed={fermo === t.id} class={{ via: su !== null && su !== t.id }} onpointerenter={() => { sopra = t.id; }} onpointerleave={() => { sopra = null; }} onclick={() => tieni(t.id)}><i style:background={tintaDi(t.gruppo)}></i><span class="nome">{t.nome}</span><b>{parte(t.q)}</b></button></li>{/each}</ul>
      {/if}</div>{/each}
  </div>
  <div class="legenda" aria-label="Colori">{#each usati as g (g)}<span><i style:background={tintaDi(g)}></i>{g}</span>{/each}{#if viste.some((x) => x.fette.some((t) => !t.id))}<span><i style:background={GRIGIO}></i>Tema incerto</span>{/if}</div>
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
  .centro strong { margin-top: 3px; font: 700 26px/1 var(--titoli); color: var(--testo); }
  ul { list-style: none; width: 220px; max-width: 100%; margin: 0 auto; padding: 0; }
  li button { display: flex; align-items: center; gap: 9px; width: 100%; min-height: 32px; border-radius: 8px; padding: 0 8px; font-size: 15px; transition: opacity .15s; }
  li button:is(:hover, [aria-pressed=true]) { background: var(--riquadro); }
  li .via { opacity: .5; }
  .nome { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  b { margin-left: auto; font-weight: 600; }
  i { flex: none; width: 11px; height: 11px; border-radius: 50%; }
  .legenda { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 20px; margin-top: 18px; border-top: 1px solid var(--riga); padding-top: 14px; font-size: 14px; color: var(--tenue); }
  .legenda span { display: flex; align-items: center; gap: 7px; }
  .vuota { margin-top: 14px; border-radius: 12px; background: var(--riquadro); padding: 40px 20px; text-align: center; color: var(--tenue); }
  @media (max-width: 900px) { .torte { grid-template-columns: minmax(0, 320px); justify-content: center; } }
</style>
