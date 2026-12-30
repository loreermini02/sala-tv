// Tutto quello che passa da Supabase. La libreria si carica dopo aver mostrato la pagina.
let c, conf, pronto;
// La pagina si vede prima che il collegamento sia pronto: chi chiede qualcosa in quel momento aspetta.
export const collegata = new Promise((r) => { pronto = r; });
// L'ultimo pezzo guardato deve arrivare anche se si chiude la pagina.
const manda = (u, o) => fetch(u, String(u).endsWith('/rpc/segna') ? { ...o, keepalive: true } : o);
export const ACCESSO = 'sala:accesso';

export async function collega(p, ascolta) {
  if (c && conf?.url === p.url && conf.chiave === p.chiave) return c;
  const { createClient } = await import('@supabase/supabase-js');
  if (c) await c.auth.stopAutoRefresh();
  conf = p;
  c = createClient(p.url, p.chiave, { auth: { storageKey: ACCESSO }, global: { fetch: manda } });
  if (ascolta) c.auth.onAuthStateChange((che, s) => setTimeout(() => ascolta(che, s)));   // fuori dal suo giro: dentro si blocca
  pronto();
  return c;
}
export async function sessione() {
  const { data, error } = await c.auth.getSession();
  if (error?.name === 'AuthRetryableFetchError') throw Object.assign(new Error('failed to fetch'), { stato: 0 });   // non è scaduto: non si riesce a chiedere
  return data.session;
}
export const esci = async () => { if (c) await c.auth.signOut({ scope: 'local' }).catch(() => {}); c = null; conf = null; };

export async function chiedi(domanda) {
  const { data, error, status } = await domanda;
  if (error) throw Object.assign(new Error(error.message), { codice: error.code, stato: status });
  return data;
}
export const tab = (t) => c.from(t);
export const fai = async (f, dati) => { await collegata; return chiedi(c.rpc(f, dati)); };

export async function mandaLink(email) {
  const { error } = await c.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
  if (error) throw Object.assign(new Error(error.message), { codice: error.code, stato: error.status });
}

// Prima di salvare indirizzo e chiave si guarda se rispondono e se dentro c'è una Sala.
export async function prova({ url, chiave }) {
  let r;
  try { r = await fetch(url + '/rest/v1/rpc/versione_sala', { method: 'POST', headers: { apikey: chiave, 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(12000) }); }
  catch { throw new Error('fermo'); }
  if (r.ok) return Number(await r.json());
  if (r.status === 401 || r.status === 403) throw new Error('chiave');
  if (r.status === 404) return 0;
  throw new Error('fermo');
}

// Come si dice, quando una ricerca su YouTube non va.
export const DETTI = { ytFinite: 'Per oggi le ricerche su YouTube sono finite. Tornano domani mattina; intanto puoi incollare un link.', ytChiave: 'Google rifiuta la chiave di YouTube. Puoi cambiarla nelle Impostazioni.', ytRete: 'YouTube non risponde. Riprova tra poco.', rete: 'Supabase non risponde. Riprova tra poco.' };
export function tipoDi(e) {
  const m = String(e?.message || e), k = e?.codice, s = e?.stato;
  if (m.includes('regola: cambiata')) return 'cambiata';
  if (m.includes('youtube: chiave')) return 'ytChiave';
  if (m.includes('youtube: finite')) return 'ytFinite';
  if (m.includes('youtube: rete')) return 'ytRete';
  if (/invalid api key|no api key|unregistered api key/i.test(m)) return 'chiaveSb';
  if (s === 401 || /^PGRST30/.test(k || '') || /\bJWT\b/.test(m)) return 'accesso';
  if (/^(42703|42P01|42883|PGRST20\d)$/.test(k || '')) return 'tabelle';
  if (!s || s >= 500 || /failed to fetch|networkerror|load failed/i.test(m)) return 'rete';
  return 'errore';
}
