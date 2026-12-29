// Le scelte sugli avvisi, da come stanno nelle tabelle a come servono, e il suono.
export const PRIMA = [1, 2, 3, 5, 10, 15, 20, 30, 45, 60], OGNI = [0, 1, 2, 3, 5, 10, 15, 20, 30];
export const avvisiDi = (i) => ({ attivi: i.avvisi_accesi !== false, prima: i.avviso_primo ?? 15, ogni: i.avviso_ogni ?? 5, fascia: ['fascia', 'tutti'].includes(i.avviso_per ?? 'tutti'), limite: ['limite', 'tutti'].includes(i.avviso_per ?? 'tutti'), ferma: !!i.avviso_ferma, suono: !!i.avviso_suono });
export const perCosa = (fascia, limite) => fascia && limite ? 'tutti' : fascia ? 'fascia' : limite ? 'limite' : 'nessuno';
let audio;
export function suona() {
  try {
    const c = audio ??= new AudioContext(), o = c.createOscillator(), g = c.createGain(); c.resume?.();
    o.connect(g); g.connect(c.destination); o.frequency.value = 660;
    g.gain.setValueAtTime(0.15, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.7); o.start(); o.stop(c.currentTime + 0.7);
  } catch { /* senza audio resta l'avviso scritto */ }
}
