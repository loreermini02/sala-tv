<script module>
  const FORME = {
    home: 'M4 11L12 4L20 11V20H14V14H10V20H4Z', visti: 'M2.5 12.5L7 17L16 7.5M12 16.5L12.6 17L21.5 7.5', canali: 'M4 5H20V16H4ZM9 20H15', playlist: 'M4 6H20M4 12H12M4 18H12M16 12L21 15L16 18Z', regole: 'M12 7V12L15 14M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3Z', archivio: 'M3 5H21V9.5H3ZM5 9.5V19H19V9.5M10 13.5H14',
    statistiche: 'M4 20H20M7 16V11M12 16V5M17 16V8', salita: 'M3.5 17L10 10.5L13.5 14L20.5 7M14.5 7H20.5V13', discesa: 'M3.5 7L10 13.5L13.5 10L20.5 17M14.5 17H20.5V11',
    occhio: 'M2.5 12C5 7.5 8.3 5.5 12 5.5S19 7.5 21.5 12C19 16.5 15.7 18.5 12 18.5S5 16.5 2.5 12ZM12 9A3 3 0 1 0 12 15A3 3 0 1 0 12 9',
    interessi: 'M12 3.5L14.6 9L20.5 9.7L16.1 13.8L17.3 19.7L12 16.8L6.7 19.7L7.9 13.8L3.5 9.7L9.4 9Z',
    impostazioni: 'M4 7H13.5M18.5 7H20M4 17H5.5M10.5 17H20M16 4.5A2.5 2.5 0 1 0 16 9.5A2.5 2.5 0 1 0 16 4.5M8 14.5A2.5 2.5 0 1 0 8 19.5A2.5 2.5 0 1 0 8 14.5',
    cerca: 'M10.5 4A6.5 6.5 0 1 0 10.5 17A6.5 6.5 0 1 0 10.5 4M15.5 15.5L20 20', piu: 'M12 5V19M5 12H19', meno: 'M5 12H19', via: 'M6 6L18 18M18 6L6 18', sinistra: 'M14.5 5L7.5 12L14.5 19', destra: 'M9.5 5L16.5 12L9.5 19', giu: 'M5 9L12 16L19 9', su: 'M5 15L12 8L19 15',
    youtube: 'M6 5H18A4 4 0 0 1 22 9V15A4 4 0 0 1 18 19H6A4 4 0 0 1 2 15V9A4 4 0 0 1 6 5ZM10 9L15 12L10 15Z',
    riduci: 'M20 10V6A1 1 0 0 0 19 5H5A1 1 0 0 0 4 6V18A1 1 0 0 0 5 19H10M13 13H20V19H13ZM7.5 8L11 11.5M11 8.5V11.5H8', ingrandisci: 'M14 5H19V10M19 5L13 11M10 19H5V14M5 19L11 13',
    esci: 'M13 4H5V20H13M10 12H21M17 8L21 12L17 16',
    fatto: 'M4 12.5L9.5 18L20 6.5', cerchio: 'M12 4A8 8 0 1 0 12 20A8 8 0 1 0 12 4', parti: 'M7 4.5V19.5L19 12Z', tutti: 'M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z'
  };
</script>
<script>
  let { nome = '', forma = FORME[nome], lato = 22, spesso = 2, pieno = false } = $props();
</script>
<svg aria-hidden="true" width={lato} height={lato} viewBox="0 0 24 24" fill={pieno ? 'currentColor' : 'none'} stroke="currentColor" stroke-width={spesso} stroke-linecap="round" stroke-linejoin="round"><path d={forma} /></svg>
<style>svg { flex: none; }</style>
