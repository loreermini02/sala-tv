// Il file di Google Takeout con la cronologia di YouTube. Si legge qui nel browser: lo zip com'è arrivato, anche in più parti, la cartella già aperta o il solo file .json.
// Nomi di cartelle, file e titoli cambiano con la lingua, quindi la cronologia si riconosce da quello che c'è dentro. Il file delle ricerche non si apre.
import { leggiIscrizioni } from './iscrizioni.js';

const RICERCHE = /search|ricerch|recherch|such|b[uú]squeda|pesquisa|zoek|szuk|wyszuk|c[aă]ut|поиск|пошук|検索|검색|搜索|搜尋|arama|s[öo]k|søg|haku/i;
const guaio = (quale) => Object.assign(new Error(quale), { guaio: quale });

// ─── Lo zip ───
// Si legge solo l'indice in fondo e poi i file che servono: uno zip con dentro anche i video caricati può pesare molti giga.
const vista = async (b, da, quanti) => new DataView(await b.slice(da, da + quanti).arrayBuffer());
const lungo = (v, i) => Number(v.getBigUint64(i, true));
async function indice(b) {
  const da = Math.max(0, b.size - 65557), v = await vista(b, da, 65557); let i = v.byteLength - 22;
  while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) throw guaio('rotto');
  let quanti = v.getUint16(i + 10, true), peso = v.getUint32(i + 12, true), inizio = v.getUint32(i + 16, true);
  if (i >= 20 && v.getUint32(i - 20, true) === 0x07064b50) { const z = await vista(b, lungo(v, i - 12), 56); quanti = lungo(z, 32); peso = lungo(z, 40); inizio = lungo(z, 48); }
  const c = await vista(b, inizio, peso), voci = []; let p = 0;
  for (let n = 0; n < quanti && p + 46 <= c.byteLength && c.getUint32(p, true) === 0x02014b50; n++) {
    const nome = new TextDecoder().decode(new Uint8Array(c.buffer, p + 46, c.getUint16(p + 28, true))), extra = c.getUint16(p + 30, true), e0 = p + 46 + c.getUint16(p + 28, true);
    let grande = c.getUint32(p + 24, true), stretto = c.getUint32(p + 20, true), dove = c.getUint32(p + 42, true);
    for (let e = e0; e + 4 <= e0 + extra; e += 4 + c.getUint16(e + 2, true)) if (c.getUint16(e, true) === 1) {   // zip oltre i quattro giga
      let k = e + 4; if (grande === 0xffffffff) { grande = lungo(c, k); k += 8; } if (stretto === 0xffffffff) { stretto = lungo(c, k); k += 8; } if (dove === 0xffffffff) dove = lungo(c, k);
    }
    const metodo = c.getUint16(p + 10, true);
    voci.push({ nome, apri: async () => {
      const t = await vista(b, dove, 30), s = dove + 30 + t.getUint16(26, true) + t.getUint16(28, true), pezzo = b.slice(s, s + stretto);
      return metodo === 0 ? pezzo.stream() : metodo === 8 ? pezzo.stream().pipeThrough(new DecompressionStream('deflate-raw')) : Promise.reject(guaio('rotto'));
    } });
    p = e0 + extra + c.getUint16(p + 32, true);
  }
  return voci;
}
const tutto = async (v) => new Response(await v.apri()).text();
// Solo le prime righe: bastano a capire che file è, senza leggerlo.
async function assaggio(v) {
  const r = (await v.apri()).getReader(), d = new TextDecoder(); let t = '';
  while (t.length < 4000) { const { value, done } = await r.read(); if (done) break; t += d.decode(value, { stream: true }); }
  r.cancel().catch(() => {});
  return t.slice(0, 60000);
}

// Tutti i file scelti, zip compresi, come un elenco solo.
async function voci(file) {
  const l = [];
  for (const f of file) {
    const nome = f.webkitRelativePath || f.name;
    if (/\.zip$/i.test(nome)) l.push(...await indice(f)); else l.push({ nome, solo: file.length === 1, apri: async () => f.stream() });
  }
  const buone = l.filter((v) => !v.nome.endsWith('/') && !v.nome.includes('__MACOSX/')), sue = buone.filter((v) => /youtube.*\//i.test(v.nome));
  return sue.length ? sue : buone;   // la cartella si chiama YouTube in ogni lingua: il resto dell'archivio di Google non interessa
}

// ─── La cronologia ───
const VIDEO = /(?:[?&]v=|\/shorts\/|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/, CANALE = /\/channel\/(UC[A-Za-z0-9_-]{22})/;
// "Hai guardato …" cambia con la lingua, e in qualcuna sta in fondo: si toglie quello che hanno in comune tutti i titoli.
function comune(titoli) {
  const l = titoli.slice(0, 400); if (l.length < 5) return [0, 0];
  const uguali = (f) => { let n = 0; const primo = l[0]; for (; n < 40 && l.every((t) => t.length > n && f(t, n) === f(primo, n)); n++); return n; };
  let su = uguali((t, n) => t[n]), giu = uguali((t, n) => t[t.length - 1 - n]);
  while (su && !/\s/.test(l[0][su - 1])) su--;   // solo parole intere
  return [su, giu > 2 ? giu : 0];
}
export function leggiCronologia(righe) {
  const video = [], pubblicita = [], musica = [];
  for (const r of righe) {
    const id = r?.titleUrl?.match(VIDEO)?.[1], t = Date.parse(r?.time);
    if (!id || !t) continue;                                     // post, sondaggi, video che Google non dice più quali fossero
    if (r.details?.length) { pubblicita.push(t); continue; }           // le pubblicità stanno in mezzo ai video: solo loro hanno "details"
    if (r.header === 'YouTube Music' || r.titleUrl.includes('music.youtube.')) { musica.push(t); continue; }
    const c = r.subtitles?.[0];
    video.push({ id, t, titolo: r.title || '', canale: c?.url?.match(CANALE)?.[1] || '', nome: c?.name || '' });
  }
  const [su, giu] = comune(video.filter((v) => v.canale).map((v) => v.titolo));
  for (const v of video) v.titolo = v.canale ? v.titolo.slice(su, v.titolo.length - giu) : '';   // senza canale il titolo è solo l'indirizzo
  return { video: video.sort((a, b) => a.t - b.t), pubblicita, musica };   // delle altre cose resta solo quando
}

// Da quello che si è scelto alla cronologia e alle iscrizioni. Se non si può, dice perché: html, senza, vuota, pezzi, rotto.
export async function leggiTakeout(file) {
  const l = await voci(file), json = l.filter((v) => /\.json$/i.test(v.nome) && !RICERCHE.test(v.nome.split('/').at(-1))), iscritti = await iscrizioniDa(l);
  let vuota = false, righe = [];
  for (const v of json) {
    const inizio = await assaggio(v);
    if (/^\s*\[\s*\]\s*$/.test(inizio)) { vuota = true; continue; }
    if (!/^\s*\[/.test(inizio) || !/"titleUrl"|"header"/.test(inizio) || /search_query/.test(inizio.slice(0, 4000))) continue;
    try { righe = righe.concat(JSON.parse(await tutto(v))); } catch { throw guaio('rotto'); }
  }
  const c = leggiCronologia(righe);
  if (c.video.length) return { ...c, iscritti };
  if (vuota || righe.length) throw guaio('vuota');
  for (const v of l) if (/\.html?$/i.test(v.nome) && !/archive_browser/i.test(v.nome) && !RICERCHE.test(v.nome.split('/').at(-1)) && /youtube\.com\/watch|content-cell/.test(await assaggio(v))) throw guaio('html');
  // Google divide gli zip grandi: "…-001.zip", "…-002.zip". Dalla seconda parte in poi, o se la prima è piena, la cronologia può essere altrove.
  throw guaio(file.some((f) => { const n = Number(f.name.match(/-(\d{3})\.zip$/i)?.[1]); return n > 1 || (n === 1 && f.size > 9e8); }) ? 'pezzi' : 'senza');
}
async function iscrizioniDa(l) {
  // Anche il file del proprio canale e quello dei commenti hanno un identificativo: le iscrizioni hanno accanto l'indirizzo.
  for (const v of l.filter((x) => /\.csv$/i.test(x.nome))) if (v.solo || /UC[A-Za-z0-9_-]{22}["\t,; ]+https?:[^\s,;]*\/channel\/UC/.test(await assaggio(v))) { const i = leggiIscrizioni(await tutto(v)); if (i.length) return i; }
  return [];
}
// Solo le iscrizioni, dallo stesso zip o dal file .csv.
export const soloIscrizioni = async (file) => iscrizioniDa(await voci(file));
