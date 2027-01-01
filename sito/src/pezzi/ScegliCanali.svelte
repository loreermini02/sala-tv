<script>
  // I canali di una regola: icone col nome sotto. Prima quelli già scelti; se sono tanti, il resto si apre con la ricerca.
  import { sala } from '../lib/sala.svelte.js';
  import { piano } from '../lib/testi.js';
  import Logo from './Logo.svelte';
  let { scelti, cambia, dove = () => '', preso = () => false } = $props();
  const PRIMI = 13;
  // L'ordine si decide aprendo la regola: toccando un canale le icone restano ferme.
  // svelte-ignore state_referenced_locally
  const inizio = scelti, su = (c) => inizio.includes(c.id) ? 0 : preso(c.id) ? 2 : 1;
  let tutti = $state(false), cerca = $state('');
  let fila = $derived([...sala.seguiti].sort((a, b) => su(a) - su(b))), primi = $derived(Math.max(PRIMI, inizio.length));
  let mostrati = $derived(tutti ? fila.filter((c) => (' ' + piano(c.nome)).includes(' ' + piano(cerca).trim())) : fila.length <= primi + 1 ? fila : fila.slice(0, primi));
</script>
<div class="capo"><strong>Canali</strong><span class="nota">{!sala.seguiti.length ? 'Non segui ancora nessun canale' : !scelti.length ? 'Premi i canali per cui vale la regola' : scelti.length === 1 ? '1 scelto' : scelti.length + ' scelti'}</span></div>
{#if tutti}<input class="campo" type="text" autocomplete="off" bind:value={cerca} aria-label="Cerca tra i canali che segui" placeholder="Cerca tra i canali che segui">{/if}
<div class={['icone', { tutti }]}>
  {#each mostrati as c (c.id)}{const si = $derived(scelti.includes(c.id))}{const d = $derived(dove(c.id))}<button aria-pressed={si} class={{ preso: !si && preso(c.id) }} title={c.nome + (d ? ', ' + d : '')} onclick={() => cambia(si ? scelti.filter((x) => x !== c.id) : [...scelti, c.id])}><span class="tondo2"><Logo {c} lato={44} /></span><span class="nome">{c.nome}</span></button>{/each}
  {#if !tutti && mostrati.length < fila.length}<button onclick={() => { tutti = true; }}><span class="tondo2 piu">+{fila.length - mostrati.length}</span><span class="nome">Altri canali</span></button>{/if}
</div>
{#if tutti && !mostrati.length}<div class="nota">Nessun canale con questo nome.</div>{/if}
{#if tutti}<button class="link" onclick={() => { tutti = false; cerca = ''; }}>Mostra meno</button>{/if}
<style>
  .capo { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
  .campo { height: 44px; margin-top: 8px; }
  .icone { display: grid; grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); gap: 2px; margin: 6px -8px 0; }
  .icone.tutti { max-height: 304px; overflow-y: auto; }
  button:not(.link) { display: flex; flex-direction: column; align-items: center; gap: 7px; min-width: 0; border-radius: 12px; padding: 8px 3px 6px; font-size: 13px; font-weight: 500; line-height: 1.2; text-align: center; }
  button:not(.link):hover { background: var(--riquadro); }
  .nome { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; max-width: 100%; overflow-wrap: anywhere; }
  .tondo2 { position: relative; width: 44px; height: 44px; border-radius: 22px; }
  .piu { display: grid; place-items: center; background: var(--soffice); font-size: 15px; font-weight: 700; }
  [aria-pressed=true] { font-weight: 700 !important; }
  [aria-pressed=true] .tondo2 { box-shadow: 0 0 0 2px #fff, 0 0 0 5px var(--arancio); }
  [aria-pressed=true] .tondo2::after { content: '✓'; position: absolute; right: -7px; bottom: -5px; display: grid; place-items: center; width: 20px; height: 20px; border: 2px solid #fff; border-radius: 10px; background: var(--arancio); font-size: 12px; }
  .preso .tondo2 { opacity: .45; }
  .preso { color: var(--tenue2); }
</style>
