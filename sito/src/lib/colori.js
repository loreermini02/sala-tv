// Un colore per ogni gruppo di temi, uguale nelle torte, sui ripiani e accanto ai canali. L'ordine è quello in cui stanno vicini nelle torte:
// i vicini si distinguono anche per chi non vede bene i colori (controllato). Cambiandone uno si ricontrolla.
export const GRUPPI = { Tecnologia: '#2F5FC4', Scienza: '#D9622F', Società: '#0F9A6B', Sport: '#8A2468', 'Cultura e tempo libero': '#8E7BE0', Intrattenimento: '#E05A9C' };
export const GRIGIO = '#C4B4BE';
export const tintaDi = (gruppo) => GRUPPI[gruppo] || GRIGIO;

// Dentro il gruppo ogni tema ha la sua sfumatura, dalla più scura alla più chiara: temi è [{ id, gruppo }] nell'ordine in cui darle.
const mischia = (a, b, q) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - q) + parseInt(b.slice(i, i + 2), 16) * q).toString(16).padStart(2, '0')).join('');
export function sfumature(temi) {
  const m = new Map();
  for (const g of new Set(temi.map((t) => t.gruppo))) {
    const l = temi.filter((t) => t.gruppo === g), base = tintaDi(g);
    l.forEach((t, i) => { const p = l.length < 2 ? .36 : i / (l.length - 1); m.set(t.id, p < .36 ? mischia(base, '#1A0614', .42 * (1 - p / .36)) : mischia(base, '#FFFFFF', .62 * (p - .36) / .64)); });
  }
  return m;
}
export const chiara = (hex) => .299 * parseInt(hex.slice(1, 3), 16) + .587 * parseInt(hex.slice(3, 5), 16) + .114 * parseInt(hex.slice(5, 7), 16) > 150;
