-- Controlli finali: il risultato è la tabella che appare sotto.
create or replace function pg_temp.prova(q text) returns text language plpgsql as $$
declare r text;
begin execute q into r; return r; exception when others then return 'errore: ' || left(sqlerrm, 120); end $$;
select * from (values
  (1, 'Temi (63)', pg_temp.prova('select count(*)::text from public.temi')),
  (2, 'Tabelle della Sala protette (16 su 16)', pg_temp.prova($q$select count(*) filter (where c.relrowsecurity) || ' su ' || count(*) from pg_class c join pg_policy p on p.polrelid = c.oid where p.polname = 'solo_mia'$q$)),
  (3, 'Chiave di YouTube nella cassaforte', pg_temp.prova($q$select case when exists (select 1 from vault.secrets where name = 'sala_youtube') then 'c''è' else 'manca' end$q$)),
  (4, 'Risposta di YouTube con la tua chiave', pg_temp.prova($q$select 'canale letto: ' || (public.yt('channels', '{"part": "snippet", "forHandle": "@veritasium"}') #>> '{items,0,snippet,title}')$q$)),
  (5, 'Ricerca di prova', pg_temp.prova($q$select jsonb_array_length(public.yt('search', '{"part": "id", "type": "video", "q": "matematica", "maxResults": "15"}') -> 'items') || ' video trovati'$q$)),
  (6, 'Lavori a orario accesi (3)', pg_temp.prova($q$select count(*)::text from cron.job where jobname like 'sala-%' and active$q$)),
  (7, 'Spazio usato', pg_temp.prova('select pg_size_pretty(pg_database_size(current_database()))'))
) t(n, controllo, esito) order by n;
