// Il modello che capisce di cosa parla un video, acceso in processi a parte. Lo usano la Sala per i suoi video e l'analisi della cronologia.
// Con tanti video si usa la scheda grafica, che è molto più veloce. Se non c'è, sbaglia, è lenta o si blocca, si passa al processore, con più calcoli insieme.
const TANTI = 40;       // sotto, prepararla costa più di quanto fa risparmiare
const FERMA = 45e3;     // se per un gruppo di video ci mette più di così, si è bloccata
let senzaScheda = false;   // finché la Sala resta aperta non la si riprova

// Un processo. Risponde a una richiesta per volta.
function processo(scarico) {
  const w = new Worker(new URL('./calcolo.js', import.meta.url), { type: 'module' }); let attesa, fermo, sveglia;
  const giu = (testo) => { w.terminate(); clearTimeout(sveglia); fermo = new Error(testo); attesa?.no(fermo); };
  w.onerror = (e) => giu(e.message || 'il calcolo non parte');
  w.onmessage = ({ data }) => { if (data.scarico !== undefined) return scarico?.(data.scarico); clearTimeout(sveglia); if (data.errore) giu(data.errore); else attesa.si(data.fatto); };
  const chiedi = (m, limite) => new Promise((si, no) => { if (fermo) return no(fermo); attesa = { si, no }; if (limite) sveglia = setTimeout(giu, limite, 'la scheda grafica non risponde'); w.postMessage(m); });
  return { chiedi, spegni: () => { clearTimeout(sveglia); w.terminate(); } };
}

// Sul processore al massimo due calcoli insieme: in due occupano 2 giga di memoria, in tre quasi 4. Safari non dice quanta ce n'è.
const dueInsieme = (video) => video >= TANTI && navigator.hardwareConcurrency >= 6 && (navigator.deviceMemory ?? 8) >= 8;

// video: quanti ce ne sono da fare, più o meno. valuta ne prende un gruppo, grande circa "insieme", e chiama "uno" per ognuno appena è pronto.
export async function accendi(temi, video, scarico) {
  const ids = temi.map((t) => t.id), accesi = new Set(); let spento = false, scheda = null, pronti = null;
  const nuovo = async (conScheda, s) => {
    if (spento) return null;
    const p = processo(s); accesi.add(p);
    try { if (await p.chiedi({ temi: ids, scheda: conScheda })) return p; } catch (e) { if (!conScheda) throw e; }
    p.spegni(); accesi.delete(p); return null;
  };
  // Il secondo parte dopo, perché il modello si scarichi una volta sola. Intanto il primo lavora.
  async function processore() {
    pronti = [await nuovo(false, scarico)];
    if (dueInsieme(video)) nuovo(false).then((p) => { if (!spento) pronti.push(p); }, () => {});
  }
  async function insiemeAgliAltri(lista, uno) {
    const fila = [...lista.keys()], r = [];
    const fa = async (p) => {
      for (let k; !spento && (k = fila.shift()) !== undefined;) {
        try { [r[k]] = await p.chiedi({ video: [lista[k]] }); }
        catch (e) { pronti = pronti.filter((x) => x !== p); if (!pronti.length) throw e; fila.push(k); return; }   // caduto uno, il suo video lo fa un altro
        uno?.(r[k]);
      }
    };
    while (fila.length && !spento) await Promise.all(pronti.map(fa));
    return r;
  }
  if (video >= TANTI && !senzaScheda) scheda = await nuovo(true, scarico);
  if (!scheda) { await processore(); if (video >= TANTI) senzaScheda = true; }
  return {
    get insieme() { return scheda ? 32 : 4 * pronti.length; },
    async valuta(lista, uno) {
      if (scheda) {
        try { const r = await scheda.chiedi({ video: lista }, FERMA); r.forEach((x) => uno?.(x)); return r; }
        catch (e) { if (spento) throw e; console.warn('Temi: passo al processore.', e?.message || e); scheda = null; senzaScheda = true; await processore(); }
      }
      return insiemeAgliAltri(lista, uno);
    },
    spegni() { spento = true; for (const p of accesi) p.spegni(); },
  };
}
