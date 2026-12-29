// I fusi orari tra cui scegliere, per città. Se il computer è altrove si aggiunge il suo.
export const FUSI = [['Europe/Rome', 'Roma'], ['Europe/London', 'Londra'], ['Europe/Lisbon', 'Lisbona'], ['Atlantic/Canary', 'Isole Canarie'], ['Europe/Paris', 'Parigi'], ['Europe/Madrid', 'Madrid'], ['Europe/Berlin', 'Berlino'], ['Europe/Zurich', 'Zurigo'], ['Europe/Athens', 'Atene'], ['Europe/Bucharest', 'Bucarest'], ['Europe/Istanbul', 'Istanbul'], ['Europe/Moscow', 'Mosca'],
  ['Africa/Cairo', 'Il Cairo'], ['Asia/Dubai', 'Dubai'], ['Asia/Kolkata', 'Nuova Delhi'], ['Asia/Bangkok', 'Bangkok'], ['Asia/Singapore', 'Singapore'], ['Asia/Shanghai', 'Pechino'], ['Asia/Tokyo', 'Tokyo'], ['Asia/Seoul', 'Seul'], ['Australia/Sydney', 'Sydney'], ['Pacific/Auckland', 'Auckland'],
  ['Atlantic/Azores', 'Azzorre'], ['America/Sao_Paulo', 'San Paolo'], ['America/Argentina/Buenos_Aires', 'Buenos Aires'], ['America/New_York', 'New York'], ['America/Toronto', 'Toronto'], ['America/Chicago', 'Chicago'], ['America/Mexico_City', 'Città del Messico'], ['America/Denver', 'Denver'], ['America/Los_Angeles', 'Los Angeles'], ['Pacific/Honolulu', 'Honolulu']];
export const fusoQui = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const cittaDi = (f) => FUSI.find((x) => x[0] === f)?.[1] || String(f).split('/').pop().replaceAll('_', ' ');
export const fusi = (...altri) => [...FUSI, ...[...new Set(altri)].filter((f) => f && !FUSI.some((x) => x[0] === f)).map((f) => [f, cittaDi(f)])].sort((a, b) => a[1].localeCompare(b[1], 'it'));
const ore = (f, ms) => new Intl.DateTimeFormat('en-GB', { timeZone: f, day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(ms);
// Contano le ore, non il nome: Roma e Parigi segnano la stessa.
export const stessaOra = (a, b, ms = Date.now()) => { try { return ore(a, ms) === ore(b, ms); } catch { return true; } };
