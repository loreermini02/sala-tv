<script module>
  // 2,7% non diventa 3%: la soglia per entrare è lì.
  export const parte = (q) => q < 0.01 ? 'meno dell’1%' : q >= 0.025 && q < 0.03 ? (Math.floor(q * 1000) / 10).toLocaleString('it') + '%' : Math.round(q * 100) + '%';
</script>
<script>
  // Una torta con i nomi fuori, una linea verso ogni spicchio e nessun nome sopra un altro.
  // fette: { nome, q, tinta, dentro?, ora? }. "ora": quanto se ne guarda davvero. Allora lo spicchio chiaro è quello che si vorrebbe e il pieno, in proporzione, quello che si guarda: può restare più piccolo o uscire dal bordo.
  // "dentro": quello che raccoglie la fetta, si vede cliccandola.
  let { fette, vuota = '' } = $props();
  let L = $state(0), aperta = $state(false), el = $state();
  const punto = (a, r) => (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1), RIGA = 17;
  const FUORI = 1.3, spicchio = (da, a, r) => 'M0 0L' + punto(da, r) + 'A' + r + ' ' + r + ' 0 ' + (a - da > Math.PI ? 1 : 0) + ' 1 ' + punto(a, r) + 'Z';
  let doppia = $derived(fette.some((f) => f.ora !== undefined));
  const dice = (f) => parte(f.q) + (doppia ? ', ora ' + (f.ora ? parte(f.ora) : '0%') : '');
  let g = $derived.by(() => {
    if (!L || !fette.length) return null;
    const R = (L < 420 ? L * .12 : Math.min(100, L * .21)) * (doppia ? .82 : 1), bordo = doppia ? R * FUORI : R, X = bordo + (L < 420 ? 17 : doppia ? 22 : 28), lettere = Math.floor((L / 2 - X - 4) / 7.3), lati = [[], []]; let a = -Math.PI / 2;
    const s = fette.map((f) => {
      const da = a, fino = a += f.q * 2 * Math.PI, m = (da + fino) / 2, righe = [''];
      for (const p of f.nome.split(' ')) { const k = righe.length - 1; if (righe[k] && (righe[k] + ' ' + p).length > lettere) righe.push(p); else righe[k] += (righe[k] ? ' ' : '') + p; }
      const sotto = doppia || righe.at(-1).length + 5 > lettere, pieno = doppia ? R * Math.min(FUORI, Math.sqrt((f.ora || 0) / f.q)) : 0, o = { ...f, m, righe, sotto, alto: RIGA * (righe.length + (sotto ? 1 : 0)) + 9, y: Math.sin(m) * (bordo + 20), destra: Math.cos(m) >= 0,
        forma: spicchio(da, fino, R), pieno, dentroForma: pieno > 1 ? spicchio(da, fino, pieno) : '' };
      lati[o.destra ? 0 : 1].push(o); return o;
    });
    let su = -bordo, giu = bordo;
    for (const l of lati) {   // i nomi di un lato si spingono in giù finché non si toccano, poi si tirano su se escono
      l.sort((p, q) => p.y - q.y); let y = -1e9;
      for (const o of l) { o.cima = Math.max(o.y - o.alto / 2, y); y = o.cima + o.alto; }
      let fondo = Math.max(l.reduce((n, o) => n + o.alto, 0) / 2, bordo + 14);
      if (y > fondo) for (const o of [...l].reverse()) { if (o.cima + o.alto > fondo) o.cima = fondo - o.alto; fondo = o.cima; }
      if (l.length) { su = Math.min(su, l[0].cima); giu = Math.max(giu, l.at(-1).cima + l.at(-1).alto); }
    }
    su -= 6; giu += 6;
    for (const o of s) {
      const v = o.destra ? 1 : -1, mezzo = o.cima + o.alto / 2, q = Math.max(R, o.pieno) - 7, px = Math.cos(o.m) * q, py = Math.sin(o.m) * q, freccia = (k) => (px + Math.cos(o.m + k) * 9).toFixed(1) + ' ' + (py + Math.sin(o.m + k) * 9).toFixed(1);
      o.x = v * X; o.testo = mezzo - (o.righe.length + (o.sotto ? 1 : 0) - 1) * RIGA / 2 + 5;
      o.linea = 'M' + (o.x - v * 5) + ' ' + mezzo.toFixed(1) + 'L' + punto(o.m, bordo + (doppia ? 5 : 10)) + 'L' + px.toFixed(1) + ' ' + py.toFixed(1); o.punta = 'M' + px.toFixed(1) + ' ' + py.toFixed(1) + 'L' + freccia(.45) + 'L' + freccia(-.45) + 'Z';
    }
    return { R, X, s, su, alta: giu - su };
  });
  let piccola = $derived(g?.s.find((o) => o.dentro)), largo = $derived(Math.min(270, L));
  let dove = $derived(piccola && Math.max(0, Math.min(L - largo, L / 2 + (piccola.destra ? g.X : -g.X - largo))));
  const gira = () => { aperta = !aperta; }, tasto = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); gira(); } };
</script>
<svelte:document onclick={(e) => { if (aperta && !el?.contains(e.target)) aperta = false; }} onkeydown={(e) => { if (e.key === 'Escape') aperta = false; }} />
<div class="torta" bind:clientWidth={L} bind:this={el}>
  {#if !fette.length}<div class="vuota">{vuota}</div>
  {:else if g}
    <svg viewBox="{-L / 2} {g.su} {L} {g.alta}" height={g.alta} role={piccola ? 'group' : 'img'} aria-label={fette.map((f) => f.nome + ' ' + dice(f)).join(', ')}>
      {#each g.s as o (o.nome)}{#if o.q > .999}<circle r={g.R} fill={o.tinta} fill-opacity={doppia ? .22 : 1} />{#if o.pieno}<circle r={o.pieno} fill={o.tinta} />{/if}
        {:else if o.dentro}<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions --><path class="apre" d={o.forma} fill={o.tinta} fill-opacity={doppia ? .22 : 1} stroke="#fff" stroke-width="2" onclick={gira} />
        {:else}<path d={o.forma} fill={o.tinta} fill-opacity={doppia ? .22 : 1} stroke="#fff" stroke-width="2" />{/if}{/each}
      {#if doppia}<g class="ferma">{#each g.s as o (o.nome)}{#if o.dentroForma && o.q <= .999}<path d={o.dentroForma} fill={o.tinta} stroke="#fff" stroke-width="2" />{/if}{/each}<circle r={g.R} fill="none" stroke="#fff" stroke-width="1.5" /></g>{/if}
      {#each g.s as o (o.nome)}
        <g class="ferma"><path d={o.linea} fill="none" stroke="#fff" stroke-width="4" /><path d={o.linea} fill="none" stroke="#2A0A21" stroke-width="1.5" /><path d={o.punta} fill="#2A0A21" stroke="#fff" /></g>
        {#snippet nome()}{#each o.righe as r, k (k)}<tspan x={o.x} dy={k ? RIGA : 0}>{r}</tspan>{/each}<tspan class="pc" x={o.sotto ? o.x : undefined} dy={o.sotto ? RIGA : undefined}>{(o.sotto ? '' : ' ') + dice(o)}</tspan>{/snippet}
        {#if o.dentro}{const w = $derived(Math.max(...o.righe.map((r) => r.length + (o.sotto ? 0 : 5))) * 7.3 + 12)}
          <g class="apre" role="button" tabindex="0" aria-expanded={aperta} onclick={gira} onkeydown={tasto}><rect x={o.destra ? o.x - 6 : o.x - w + 6} y={o.cima - 3} width={w} height={o.alto + 6} rx="6" fill="#fff" fill-opacity="0" /><text x={o.x} y={o.testo} text-anchor={o.destra ? 'start' : 'end'}>{@render nome()}</text></g>
        {:else}<text x={o.x} y={o.testo} text-anchor={o.destra ? 'start' : 'end'}>{@render nome()}</text>{/if}
      {/each}
    </svg>
    {#if aperta && piccola}<div class="elenco" role="region" aria-label={piccola.nome} style:width="{largo}px" style:left="{dove}px" style:top="{piccola.cima + piccola.alto - g.su + 4}px"><ul>{#each piccola.dentro as t (t.nome)}<li><i style:background={t.tinta}></i>{t.nome}<b>{parte(t.q)}</b></li>{/each}</ul></div>{/if}
  {/if}
</div>
<style>
  .torta { position: relative; min-width: 0; }
  svg { display: block; width: 100%; }
  text { font: 600 14px var(--testi); fill: var(--testo); white-space: pre; }
  .pc { font-weight: 500; fill: var(--tenue); }
  .ferma { pointer-events: none; }
  .apre { cursor: pointer; }
  g.apre { text-decoration: underline; text-underline-offset: 3px; }
  g.apre:focus-visible { outline: none; }
  g.apre:focus-visible rect { stroke: var(--prugna3); stroke-width: 2; }
  .vuota { border-radius: 12px; background: var(--riquadro); padding: 40px 20px; text-align: center; color: var(--tenue); }
  .elenco { position: absolute; z-index: 5; max-height: 320px; overflow-y: auto; border-radius: 12px; background: #fff; box-shadow: 0 0 0 1px #C9B0C1, 0 10px 28px rgb(58 15 46 / .24); padding: 12px 16px; font-size: 14px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; align-items: center; gap: 8px; min-height: 30px; font-weight: 600; }
  li i { flex: none; width: 11px; height: 11px; border-radius: 50%; }
  li b { margin-left: auto; font-weight: 500; color: var(--tenue2); }
</style>
