# Sala TV

Guardare YouTube scegliendo cosa, quando e quanto. Senza home infinita, senza consigli fatti per trattenerti.

**Stato:** in costruzione. Per ora c'è la parte in cloud; il sito arriva dopo.

## Come funziona

- Entrano i video dei canali che segui, con le regole che decidi tu.
- I video nuovi vengono proposti solo se sono in tema con i tuoi interessi. Visualizzazioni e iscritti non contano.
- Tutto sta nel tuo progetto Supabase gratuito. Nessun altro lo vede.
- I video si guardano nel player di YouTube: la Sala non scarica niente.

## Installare la parte in cloud

1. Crea un progetto gratuito su [Supabase](https://supabase.com/dashboard).
2. Crea una chiave gratuita per [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com) e limitala a quel servizio.
3. In Supabase apri Integrations, poi Vault, e aggiungi un segreto con nome `sala_youtube` e la chiave come valore.
4. Apri l'editor SQL, incolla tutto `supabase/installa.sql` e premi Run. Alla fine compare una tabella di controlli.

Non mettere mai chiavi in questo repository.

## Per chi sviluppa

`supabase/installa.sql` è l'unione dei file in `supabase/parti`: si modificano quelli e poi `cat supabase/parti/*.sql > supabase/installa.sql`.
Le prove girano in un Postgres temporaneo: `sh supabase/prove/lancia.sh`.
