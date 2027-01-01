// Lo script da incollare in Google Apps Script: gira nell'account Google di chi usa la Sala e scrive nel suo calendario. Risponde solo a chi sa la parola.
export const scriptCalendario = (parola) => `// Sala: scrive sul tuo Google Calendar quando guardi.
// Questa parola la sa solo la tua Sala. Non condividere lo script.
const PAROLA = ${JSON.stringify(parola)};

function doPost(e) {
  let r;
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.parola !== PAROLA) r = { errore: 'parola' };
    else if (d.cosa === 'calendari') r = { calendari: CalendarApp.getAllOwnedCalendars().map(breve) };
    else if (d.cosa === 'crea') r = { calendario: breve(CalendarApp.getOwnedCalendarsByName('Sala')[0] || nuovo()) };
    else if (d.cosa === 'scrivi') r = { eventi: d.eventi.map(scrivi) };
    else r = { errore: 'cosa' };
  } catch (x) {
    r = { errore: String((x && x.message) || x) };
  }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function nuovo() {
  const c = CalendarApp.createCalendar('Sala');
  try { c.setColor('#4A1439'); } catch (x) { /* senza colore va bene lo stesso */ }
  return c;
}

function breve(c) {
  return { id: c.getId(), nome: c.getName(), tinta: c.getColor(), principale: c.isMyPrimaryCalendar() };
}

// Ogni evento porta un segno: se la Sala lo manda due volte si aggiorna, non si raddoppia.
function scrivi(s) {
  const c = CalendarApp.getCalendarById(s.calendario);
  if (!c) return { id: s.id, esito: 'calendario' };
  const da = new Date(s.da), a = new Date(s.a), giorno = 24 * 60 * 60 * 1000;
  let e = c.getEvents(new Date(s.da - giorno), new Date(s.a + giorno)).find((x) => x.getTag('sala') === s.id);
  if (e) e.setTime(da, a).setTitle(s.titolo).setDescription(s.testo);
  else {
    e = c.createEvent(s.titolo, da, a, { description: s.testo });
    e.setTag('sala', s.id);
  }
  e.setTransparency(CalendarApp.EventTransparency.TRANSPARENT);
  e.removeAllReminders();
  return { id: s.id, esito: 'fatto' };
}
`;
