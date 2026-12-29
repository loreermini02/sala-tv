// Le pagine stanno dopo il # dell'indirizzo: così basta un sito di soli file. "da": la playlist da cui si è aperto un video.
const leggi = () => { const [pagina = 'home', id = '', da = ''] = location.hash.replace(/^#\/?/, '').split('/'); return { pagina: pagina || 'home', id: decodeURIComponent(id), da }; };
export const rotta = $state(leggi());
export const vai = (dove) => { location.hash = '#/' + dove; };
export const indietro = () => (passi > 0 ? history.back() : vai('home'));
let passi = 0;
export const altezze = new Map();   // dove si era in ogni pagina, per ritrovarla uguale tornando indietro
export const chiave = () => rotta.pagina + '/' + rotta.id;
addEventListener('hashchange', () => { passi++; Object.assign(rotta, leggi()); });
