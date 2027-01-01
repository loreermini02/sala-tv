// Il collegamento con Google Calendar. Chi scrive gli eventi è il database: qui si collega, si sceglie e si sa come va.
import { fai, tipoDi } from './rete.js';
import { sala } from './sala.svelte.js';
import { orologio, tempo } from './tempo.svelte.js';
import { conArt, hh, piuGiorni } from './orari.js';

const NO = {
  indirizzo: 'Indirizzo sbagliato: deve cominciare con «https://script.google.com» e finire con «/exec».',
  accesso: 'Google chiede di accedere. Nel deployment, in «Chi ha accesso», scegli «Chiunque».',
  parola: 'Questo script non è quello della tua Sala. Copialo di nuovo da qui, salva e fai un altro deployment.',
  script: 'Lo script non risponde come dovrebbe. Controlla di averlo incollato tutto e salvato, poi fai un altro deployment.',
  rete: 'Google non ha risposto in tempo. Riprova.'
};
const perche = (e) => /google: (\w+)/.exec(e?.message || '')?.[1] || '';

class Calendario {
  c = $state.raw(null);            // come sta nel database; null finché non si sa
  vecchio = $state(false);         // lo schema in Supabase è di prima: il collegamento non c'è ancora
  passo = $state('');              // collega, scegli; vuoto: niente da fare
  elenco = $state.raw(null);       // i calendari di Google; null finché non si chiedono
  errore = $state(''); attendo = $state(false);
  #url = null; #fila = Promise.resolve(); #n = 0;

  acceso = $derived(!!this.c?.acceso);
  pausa = $derived(this.acceso ? this.c.pausa : 5);
  async leggi() {
    try { this.c = await fai('calendario_sala'); this.vecchio = false; }
    catch (e) { if (tipoDi(e) === 'tabelle') this.vecchio = true; else if (!this.c) throw e; }
  }
  // Una domanda che passa da Google. Torna vero se è andata; altrimenti "errore" dice che cosa fare.
  async #chiedi(f) {
    this.errore = ''; this.attendo = true;
    try { await f(); return true; }
    catch (e) { const no = perche(e) || (tipoDi(e) === 'rete' ? 'rete' : ''); this.errore = NO[no] || 'Non sono riuscita a collegarlo. Riprova tra poco.'; if (!no) sala.inciampa(e); return false; }
    finally { this.attendo = false; }
  }
  accendi(si) {
    this.errore = '';
    if (!si) { this.passo = ''; if (!this.acceso) return; this.regola({ acceso: false }); sala.avverti('Non scrivo più sul calendario. Gli eventi già scritti restano.'); }
    else if (this.c?.collegato) { this.regola({ acceso: true }); sala.avverti('Da ora scrivo sul calendario «' + this.c.nome + '».'); }
    else this.passo = 'collega';
  }
  ricollega() { this.errore = ''; this.passo = 'collega'; }
  annulla() { this.errore = ''; this.passo = ''; }
  async prova(url) {
    url = url.trim();
    if (!/^https:\/\/script\.google\.com\/[\w./-]+\/exec$/.test(url)) { this.errore = NO.indirizzo; return; }
    if (await this.#chiedi(async () => { this.elenco = await fai('prova_calendario', { p_url: url }); })) { this.#url = url; this.passo = 'scegli'; }
  }
  chiediElenco() { if (!this.attendo) return this.#chiedi(async () => { this.elenco = await fai('prova_calendario'); }); }
  // x: uno dell'elenco, o niente per quello nuovo.
  async scrivi(x) {
    if (await this.#chiedi(async () => { this.c = await fai('usa_calendario', { p_url: this.passo ? this.#url : null, p_id: x?.id ?? null, p_nome: x?.nome ?? null, p_tinta: x?.tinta ?? null }); })) { this.passo = ''; if (!x) this.elenco = null; sala.avverti('Da ora scrivo sul calendario «' + this.c.nome + '».'); }
    else if (!this.passo) { sala.avverti(this.errore); this.errore = ''; }
  }
  // Le scelte si vedono subito e si salvano una alla volta. Conta la risposta dell'ultima.
  regola(d) {
    const n = ++this.#n; this.c = { ...this.c, ...d };
    return this.#fila = this.#fila.then(async () => { try { const c = await fai('regola_calendario', { p: d }); if (n === this.#n) this.c = c; } catch (e) { sala.inciampa(e); await this.leggi().catch(() => {}); } });
  }
  quando(iso) { const [g, m] = orologio(+new Date(iso), tempo.fuso); return [g === tempo.giorno ? 'oggi' : g === piuGiorni(tempo.giorno, -1) ? 'ieri' : conArt('i', g, tempo.giorno), hh(m)]; }
}
export const cal = new Calendario();
