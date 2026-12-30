// Come si scrivono numeri, date e durate.
export const piano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function durata(s) {
  if (s == null) return '';
  if (s < 60) return s + ' s';
  const m = Math.round(s / 60), o = Math.floor(m / 60);
  return [o && o + ' h', m % 60 && m % 60 + ' min'].filter(Boolean).join(' ');
}
export const minuto = (s) => { s = Math.max(0, Math.floor(s)); const o = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return o ? o + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x; };
const GIORNO = new Intl.DateTimeFormat('it', { day: 'numeric', month: 'long' }), ANNO = new Intl.DateTimeFormat('it', { day: 'numeric', month: 'long', year: 'numeric' }), ORA = new Intl.DateTimeFormat('it', { hour: '2-digit', minute: '2-digit' });
export function quando(t) {
  if (!t) return '';
  const d = new Date(t), oggi = new Date(), giorni = Math.round((new Date(oggi.toDateString()) - new Date(d.toDateString())) / 864e5);
  return giorni === 0 ? 'oggi' : giorni === 1 ? 'ieri' : (d.getFullYear() === oggi.getFullYear() ? GIORNO : ANNO).format(d);
}
export const ora = (t) => ORA.format(new Date(t));
const NUM = new Intl.NumberFormat('it');
export const iscritti = (n) => n == null ? 'Iscritti nascosti' : n >= 1e6 ? NUM.format(Math.round(n / 1e5) / 10) + (n < 1.05e6 ? ' milione di iscritti' : ' milioni di iscritti') : n >= 1e4 ? NUM.format(Math.round(n / 1e3)) + ' mila iscritti' : NUM.format(n) + (n === 1 ? ' iscritto' : ' iscritti');
export const conta = (n, uno = 'video', tanti = 'video') => NUM.format(n) + ' ' + (n === 1 ? uno : tanti);
export const elenco = (l) => l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l.at(-1) : l[0] || '';
export const minuscola = (t) => t.replace(/^\p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase());   // non tocca AI e simili
export const maiuscola = (t) => t.replace(/^./u, (x) => x.toUpperCase());
export const LINGUE = { it: 'italiano', en: 'inglese', es: 'spagnolo', fr: 'francese', de: 'tedesco', pt: 'portoghese', nl: 'olandese', pl: 'polacco', ro: 'rumeno', ru: 'russo', ja: 'giapponese', ko: 'coreano' };
const ALTRE = new Intl.DisplayNames('it', { type: 'language' });
export const lingua = (l) => { try { return LINGUE[l] || ALTRE.of(l); } catch { return l; } };

// I canali trovati su YouTube: prima il nome uguale, poi quelli che cominciano così, poi gli altri. In ogni gruppo dal più seguito, come arrivano.
export function mettiInFila(canali, q) {
  const s = (t) => piano(t).replace(/[^\p{L}\p{N}]+/gu, ''), q1 = s(q), posto = (c) => [c.nome, c.indirizzo].some((x) => s(x) === q1) ? 0 : s(c.nome).startsWith(q1) ? 1 : 2;
  return q1 ? [...canali].sort((a, b) => posto(a) - posto(b)) : canali;
}

// Sottotitoli solo nei video in lingua straniera, e solo se li si vuole. Se la lingua non si conosce restano spenti.
export const conSottotitoli = (lingua, imp) => !!imp.sottotitoli && !!lingua && lingua !== (imp.sottotitoli_lingua || 'it');

// Da un link di YouTube all'identificativo del video. Vuoto: non è il link di un video.
export function videoDa(testo) {
  const t = testo.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(t)) return t;
  return t.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|live|embed)\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/)?.[1] || null;
}
export const eCanale = (t) => /(^|[\s/])@[^/?#\s]+|UC[A-Za-z0-9_-]{22}/.test(t);
