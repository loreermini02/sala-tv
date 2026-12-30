// Il modello che capisce di cosa parla un video, acceso in un processo a parte. Lo usano la Sala per i suoi video e l'analisi della cronologia.
export async function accendi(temi, scarico = () => {}) {
  const w = new Worker(new URL('./calcolo.js', import.meta.url), { type: 'module' }); let attesa, fermo;
  const giu = (testo) => { w.terminate(); fermo = new Error(testo); attesa?.no(fermo); };
  w.onerror = (e) => giu(e.message || 'il calcolo non parte');
  w.onmessage = ({ data }) => data.scarico !== undefined ? scarico(data.scarico) : data.errore ? giu(data.errore) : attesa.si(data.fatto);
  const parla = (m) => new Promise((si, no) => { if (fermo) return no(fermo); attesa = { si, no }; w.postMessage(m); });
  await parla({ temi: temi.map(({ id, descrizione }) => ({ id, descrizione })) });
  return { valuta: (video) => parla({ video }), spegni: () => w.terminate() };
}
