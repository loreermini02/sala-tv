// 240 ms ciò che entra, 180 ciò che esce. Con "Riduci movimento" non si muove niente.
import { fade, fly, slide } from 'svelte/transition';
const fermo = matchMedia('(prefers-reduced-motion: reduce)');
const con = (f, base) => (n, o) => f(n, { ...base, ...o, duration: fermo.matches ? 0 : base.duration });
export const sale = con(fly, { y: 12, duration: 240 }), sfuma = con(fade, { duration: 180 }), apre = con(slide, { duration: 200 });
