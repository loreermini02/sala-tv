// Le pagine stanno dopo il # dell'indirizzo: così basta un sito di soli file. "da": la playlist da cui si è aperto un video.
const leggi = () => { const [pagina = 'home', id = '', da = ''] = location.hash.replace(/^#\/?/, '').split('/'); return { pagina: pagina || 'home', id: decodeURIComponent(id), da }; };
export const rotta = $state(leggi());
export const vai = (dove) => { location.hash = '#/' + dove; };
export const indietro = () => (passi > 0 ? history.back() : vai('home'));
// Il video aperto. Uscendo dalla sua pagina resta, in piccolo, finché "vivo": lo dice il video stesso (in corso o in pausa, e col tempo per guardarlo).
// "cerca": in Home c'è una ricerca aperta; "trovato": il video è stato aperto da lì.
export const palco = $state({ id: '', da: '', vivo: false, cerca: false, trovato: false });
function segui(n) { if (n.pagina === 'video') { if (n.id !== palco.id) palco.trovato = rotta.pagina === 'home' && palco.cerca; palco.id = n.id; palco.da = n.da; } else if (rotta.pagina === 'video' && !palco.vivo) palco.id = ''; }
segui(rotta);
let passi = 0;
export const altezze = new Map();   // dove si era in ogni pagina, per ritrovarla uguale tornando indietro
export const chiave = () => rotta.pagina + '/' + rotta.id;
addEventListener('hashchange', () => { passi++; const n = leggi(); segui(n); Object.assign(rotta, n); });
