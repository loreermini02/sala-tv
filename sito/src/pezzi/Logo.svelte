<script>
  let { c, lato = 44 } = $props();
  let rotto = $state(false);
</script>
{#if c.logo && !rotto}<img src={c.logo} alt="" width={lato} height={lato} loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror={() => { rotto = true; }}>
{:else}<span aria-hidden="true" style:width="{lato}px" style:height="{lato}px" style:font-size="{lato * .45}px">{(c.nome || '?')[0].toUpperCase()}</span>{/if}
<style>
  img, span { flex: none; border-radius: 50%; object-fit: cover; background: var(--soffice); box-shadow: 0 0 0 1px #DCC9D6; }
  span { display: flex; align-items: center; justify-content: center; background: var(--prugna3); color: #fff; font-family: var(--titoli); font-weight: 700; }
</style>
