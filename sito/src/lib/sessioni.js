// Dai pezzi guardati alle sessioni: [inizio, fine, titolo, minuti in riproduzione], in minuti, in ordine. Una pausa fino a `pausa` minuti non spezza; sotto `minimo` minuti guardati non si scrive.
export function sessioni(pezzi, pausa, minimo) {
  const r = [];
  for (const [da, a, titolo, m = a - da] of pezzi) {
    const u = r.at(-1);
    if (u && da - u.a <= pausa) { u.a = Math.max(u.a, a); u.minuti += m; if (!u.titoli.includes(titolo)) u.titoli.push(titolo); }
    else r.push({ da, a, minuti: m, titoli: [titolo] });
  }
  return r.filter((s) => s.minuti >= minimo);
}
