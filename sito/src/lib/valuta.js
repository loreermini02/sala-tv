// Dà le percentuali ai video che non le hanno ancora. Il modello parte solo se serve davvero.
import { chiedi, fai, tab } from './rete.js';
import { MODELLO } from './modello.js';
let w, attesa;

const parla = (m) => new Promise((si, no) => { attesa = { si, no }; w.postMessage(m); });
async function accendi(sala) {
  if (w) return;
  sala.conti = { ...sala.conti, fase: 'scarica', scarico: 0 };
  w = new Worker(new URL('./calcolo.js', import.meta.url), { type: 'module' });
  const giu = (testo) => { w?.terminate(); w = null; attesa?.no(new Error(testo)); };
  w.onerror = (e) => giu(e.message || 'il calcolo non parte');
  w.onmessage = ({ data }) => data.scarico !== undefined ? (sala.conti = { ...sala.conti, scarico: data.scarico }) : data.errore ? giu(data.errore) : attesa.si(data.fatto);
  await parla({ temi: sala.temi.map(({ id, descrizione }) => ({ id, descrizione })) });
}

const mancano = (sala, col, opz) => tab('video').select(col, opz).or('temi.is.null,modello.neq."' + MODELLO + '"').or('tolto.eq.false,fuori.in.(attesa,primi)').neq('stato', 'rimosso')
  .or('origine.neq.consiglio,pubblicato.gte."' + new Date(Date.now() - 8 * 864e5).toISOString() + '"')   // quelli più vecchi non si propongono più
  .or('origine.neq.consiglio,formato.neq.short').or('origine.neq.consiglio,lingua.is.null' + (sala.lingue.length ? ',lingua.in.(' + sala.lingue.join(',') + ')' : ''));

async function giro(sala) {
  const { count, error, status } = await mancano(sala, 'id', { count: 'exact', head: true });
  if (error) throw Object.assign(new Error(error.message), { codice: error.code, stato: status });
  if (!count) return;
  sala.conti = { fase: 'conta', fatti: 0, tot: count, scarico: 0 };
  for (let i = 0; i < 20 && await fai('dettagli_adesso') > 0; i++);   // parole chiave e categoria dei video entrati prima che la Sala le chiedesse
  for (let i = 0; i < 8 && await fai('titoli_adesso') > 0; i++);
  let gruppo = [];
  for (;;) {
    const v = await chiedi(mancano(sala, 'id,titolo,descrizione,parole_chiave,categoria,canale,di:canali(nome,titoli)').order('entrato', { ascending: false }).limit(20));
    if (!v.length) break;
    await accendi(sala);
    sala.conti = { ...sala.conti, fase: 'conta', tot: Math.max(sala.conti.tot, sala.conti.fatti + v.length) };
    for (const x of v) {
      const suoi = sala.canaleDi.get(x.canale)?.seguito ? [...sala.video, ...v].filter((y) => y.canale === x.canale) : [], titoli = suoi.length ? [...new Set(suoi.map((y) => y.titolo))].slice(0, 5) : x.di?.titoli || [];
      gruppo.push(await parla({ video: { id: x.id, titolo: x.titolo, descrizione: x.descrizione, parole_chiave: x.parole_chiave, categoria: x.categoria, nome: x.di?.nome, titoli } }));
      sala.conti = { ...sala.conti, fatti: sala.conti.fatti + 1 };
    }
    if (!await fai('salva_temi', { p: gruppo })) break;   // niente salvato: meglio fermarsi che girare a vuoto
    const nuovi = new Map(gruppo.map((g) => [g.id, g.temi]));
    sala.video = sala.video.map((y) => nuovi.has(y.id) ? { ...y, temi: nuovi.get(y.id) } : y);
    sala.ricorda();
    gruppo = [];
  }
  sala.conti = { ...sala.conti, fase: '' };
  // Il modello occupa molta memoria: finito il lavoro si spegne. Riaccenderlo costa circa due secondi.
  w?.terminate(); w = null;
}
// Una scheda sola fa i conti, le altre leggono il risultato.
export const valutaTutti = (sala) => navigator.locks ? navigator.locks.request('sala-conti', { ifAvailable: true }, (l) => l && giro(sala)) : giro(sala);
