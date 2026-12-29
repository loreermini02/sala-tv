// Il file delle iscrizioni di Google Takeout: una riga per canale, con identificativo, indirizzo e nome. Le intestazioni cambiano con la lingua, quindi si riconoscono le righe dall'identificativo.
function celle(riga) {
  const r = []; let x = '', dentro = false;
  for (let i = 0; i < riga.length; i++) {
    const c = riga[i];
    if (dentro) { if (c !== '"') x += c; else if (riga[i + 1] === '"') { x += '"'; i++; } else dentro = false; }
    else if (c === '"') dentro = true; else if (c === ',' || c === ';' || c === '\t') { r.push(x); x = ''; } else x += c;
  }
  return [...r, x].map((y) => y.trim());
}
export function leggiIscrizioni(testo) {
  const visti = new Map();
  for (const riga of testo.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const c = celle(riga), id = c.map((x) => x.match(/(?:^|\/channel\/)(UC[A-Za-z0-9_-]{22})$/)?.[1]).find(Boolean);
    if (id && !visti.has(id)) visti.set(id, { id, nome: c.find((x) => x && !x.includes(id) && !/^https?:/.test(x)) || 'Canale senza nome' });
  }
  return [...visti.values()];
}
