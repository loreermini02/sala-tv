# Sala TV

Guardare YouTube scegliendo cosa, quando e quanto. Senza home infinita, senza consigli fatti per trattenerti.

**Aprila qui: https://loreermini02.github.io/sala-tv/**

Al primo avvio ti accompagna passo per passo. Non serve installare niente né saper programmare: bastano un computer con Mac o Windows e un browser.

**Stato:** ci sono canali, interessi, video suggeriti, playlist, orari e limiti di tempo. È pensata per il computer: la cura del telefono arriva dopo.

## Come funziona

- Entrano i video dei canali che segui, con le regole che decidi tu.
- I video suggeriti arrivano da canali che non segui, e solo se sono in tema con i tuoi interessi. Visualizzazioni e iscritti non contano.
- Quanto pesa ogni interesse lo scegli tu, oppure lo impara la Sala da quello che guardi. Decidi anche quanti video suggeriti al giorno e in quali lingue.
- La Sala capisce di cosa parla un video da titolo, descrizione, parole chiave e categoria di YouTube, con un piccolo modello che gira nel tuo browser. La prima volta scarica circa 265 MB, poi restano sul computer.
- Quando e quanto guardare lo decidi tu: fasce orarie, limite di minuti e giorni di pausa, anche diversi per canale, con eccezioni per vacanze ed esami. Se stringi vale subito, se allarghi vale da domani.
- Se vuoi, carichi la cronologia di YouTube che Google ti fa scaricare: vedi quando guardi, di cosa parlano i video e quali canali tornano, e scegli cosa portare nella Sala. Quando cambi una regola, vedi quanti video in meno sarebbero. L’elenco dei video resta nel tuo browser.
- I canali che segui già su YouTube si possono importare tutti insieme, dal file che Google ti fa scaricare.
- I tuoi dati stanno nel tuo progetto Supabase gratuito. Nessun altro li vede.
- I video si guardano nel player di YouTube.

## Che cosa serve

Tutto gratis:

1. un progetto su [Supabase](https://supabase.com/dashboard), dove la Sala tiene i tuoi dati;
2. una chiave per [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com), con cui cerca i video.

La Sala ti chiede l'uno e l'altra al primo avvio e ti dice dove trovarli. La chiave di YouTube finisce solo nel tuo Supabase, cifrata. Per aprire la Sala su un altro computer tocca «Ho già una Sala».

Non mettere mai chiavi in questo repository.

## Per chi sviluppa

- `sito/`: il codice della pagina, in Svelte. Dentro la cartella: `npm install`, poi `npm run dev` per provarla, `npm run prova` per le prove, `npm run build` per costruirla.
- `index.html`, `servizio.js` e `app/` sono il sito già costruito, quello che serve GitHub Pages: li scrive `npm run build`, non si toccano a mano.
- `supabase/installa.sql` è l'unione dei file in `supabase/parti`: si modificano quelli e poi `cat supabase/parti/*.sql > supabase/installa.sql`. Le prove girano in un Postgres temporaneo: `sh supabase/prove/lancia.sh`.
