\set ON_ERROR_STOP 1
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('sala.chi', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
create schema vault; create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text);
create function vault.create_secret(s text, n text) returns uuid language sql as $$ insert into vault.secrets (name, secret) values (n, s) returning id $$;
create function vault.update_secret(i uuid, s text) returns void language sql as $$ update vault.secrets set secret = s where id = i $$;
create schema cron; create table cron.job (jobname text primary key, schedule text, command text);
create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job values (n, s, c) on conflict (jobname) do update set command = excluded.command returning 1::bigint $$;
create schema extensions;
create type extensions.http_header as (field varchar, value varchar);
create type extensions.http_request as (method varchar, uri varchar, headers extensions.http_header[], content_type varchar, content varchar);
create type extensions.http_response as (status int, content_type varchar, headers extensions.http_header[], content varchar);
create function extensions.http_set_curlopt(varchar, varchar) returns boolean language sql as 'select true';
-- Google finto: lo script scrive nella tabella "scritti", e sa di un calendario che non c'è più.
create table public.finto (modo text, chieste int default 0); insert into public.finto values ('ok'); create table public.scritti (id text primary key, calendario text, da bigint, a bigint, titolo text, testo text);
create function extensions.http(r extensions.http_request) returns extensions.http_response language plpgsql as $$
declare d jsonb := r.content::jsonb; m text; x jsonb; e jsonb := '[]';
begin
  update public.finto set chieste = chieste + 1 returning modo into m;
  if m = 'giu' then raise exception 'timeout'; end if;
  if m = 'chiuso' then return (200, 'text/html', null, '<a href="https://accounts.google.com/ServiceLogin">')::extensions.http_response; end if;
  if m = 'rotto' then return (200, 'text/html', null, '<html>Errore</html>')::extensions.http_response; end if;
  if m = 'altra' or d ->> 'parola' <> (select parola from public.calendario) then return (200, 'application/json', null, '{"errore": "parola"}')::extensions.http_response; end if;
  if d ->> 'cosa' = 'calendari' then return (200, 'application/json', null, '{"calendari": [{"id": "io", "nome": "Personale", "tinta": "#123456", "principale": true}]}')::extensions.http_response; end if;
  if d ->> 'cosa' = 'crea' then return (200, 'application/json', null, '{"calendario": {"id": "nuovo", "nome": "Sala", "tinta": "#4A1439"}}')::extensions.http_response; end if;
  for x in select * from jsonb_array_elements(d -> 'eventi') loop
    if x ->> 'calendario' = m then e := e || jsonb_build_object('id', x ->> 'id', 'esito', 'calendario'); continue; end if;
    insert into public.scritti values (x ->> 'id', x ->> 'calendario', (x ->> 'da')::bigint, (x ->> 'a')::bigint, x ->> 'titolo', x ->> 'testo') on conflict (id) do update set da = excluded.da, a = excluded.a, titolo = excluded.titolo, testo = excluded.testo;
    e := e || jsonb_build_object('id', x ->> 'id', 'esito', 'fatto');
  end loop;
  return (200, 'application/json', null, jsonb_build_object('eventi', e)::text)::extensions.http_response;
end $$;
\i ../parti/1-tabelle.sql
create function public.solo_io() returns void language plpgsql stable set search_path = '' as $$ begin if not public.e_mia() then raise exception 'Non è la tua Sala'; end if; end $$; grant execute on function public.solo_io() to authenticated;
\i ../parti/5-calendario.sql
\i ../parti/5-calendario.sql
create function pg_temp.ok(n text, x boolean) returns void language plpgsql as $$ begin raise notice '%  %', case when x then 'ok    ' else 'ERRORE' end, n; end $$;
create function pg_temp.rifiuta(n text, q text, come text default '') returns void language plpgsql as $$ begin execute q; raise notice 'ERRORE  %', n; exception when others then raise notice '%  % (%)', case when sqlerrm like '%' || come || '%' then 'ok    ' else 'ERRORE' end, n, left(sqlerrm, 70); end $$;
create function pg_temp.visto(v text, da int, a int) returns void language sql as $$ insert into public.pezzi (video, inizio, fine, secondi) values (v, now() - make_interval(mins => da), now() - make_interval(mins => a), (da - a) * 60) $$;   -- da "da" minuti fa ad "a" minuti fa
create view public.v as select calendario, round((extract(epoch from now()) * 1000 - da) / 60000)::int da, round((extract(epoch from now()) * 1000 - a) / 60000)::int a, titolo, testo from public.scritti;
\o /dev/null
set role authenticated; set sala.chi = '00000000-0000-0000-0000-000000000001'; select prendi_sala(); reset role;
insert into canali (id, nome) values ('UCaaaaaaaaaaaaaaaaaaaaaa', 'C'); insert into video (id, canale, titolo, durata, origine) values ('aaaaaaaaaaa', 'UCaaaaaaaaaaaaaaaaaaaaaa', 'Primo', 600, 'canale'), ('bbbbbbbbbbb', 'UCaaaaaaaaaaaaaaaaaaaaaa', 'Secondo', 600, 'canale');
set role authenticated;
select pg_temp.ok('di partenza è spento', (select not (c ->> 'acceso')::boolean and not (c ->> 'collegato')::boolean and length(c ->> 'parola') = 64 and not c ? 'url' from calendario_sala() c));
select pg_temp.rifiuta('un indirizzo che non è di Google', $$select public.prova_calendario('https://esempio.it/exec')$$, 'indirizzo');
select pg_temp.rifiuta('un indirizzo finto', $$select public.prova_calendario('https://script.google.com.esempio.it/macros/s/a/exec')$$, 'indirizzo');
select pg_temp.rifiuta('le domande dirette allo script', $$select public.google('https://script.google.com/macros/s/a/exec', '{}')$$, 'permission');
select pg_temp.rifiuta('accendere senza collegamento', $$select 1 / (public.regola_calendario('{"acceso": true}') ->> 'acceso')::boolean::int$$, 'zero');
select pg_temp.ok('i calendari', prova_calendario(' https://script.google.com/macros/s/a/exec ') #>> '{0,nome}' = 'Personale');
select pg_temp.ok('provare non collega', not (calendario_sala() ->> 'collegato')::boolean);
reset role; update finto set modo = 'chiuso'; set role authenticated; select pg_temp.rifiuta('accesso non a Chiunque', $$select public.prova_calendario('https://script.google.com/macros/s/a/exec')$$, 'accesso');
reset role; update finto set modo = 'altra'; set role authenticated; select pg_temp.rifiuta('lo script di un’altra Sala', $$select public.prova_calendario('https://script.google.com/macros/s/a/exec')$$, 'parola');
reset role; update finto set modo = 'rotto'; set role authenticated; select pg_temp.rifiuta('uno script sbagliato', $$select public.prova_calendario('https://script.google.com/macros/s/a/exec')$$, 'script');
reset role; update finto set modo = 'giu'; set role authenticated; select pg_temp.rifiuta('Google giù', $$select public.prova_calendario('https://script.google.com/macros/s/a/exec')$$, 'rete');
reset role; update finto set modo = 'ok'; select pg_temp.visto('aaaaaaaaaaa', 200, 180); set role authenticated;
select pg_temp.ok('collegato, su un calendario nuovo', (select (c ->> 'acceso')::boolean and c ->> 'nome' = 'Sala' from usa_calendario('https://script.google.com/macros/s/a/exec') c));
reset role; select giro_calendario(); select pg_temp.ok('quello di prima non si scrive', (select count(*) = 0 from scritti));
-- Una sessione: 15 minuti, pausa di 4, altri 10. Poi 3 minuti dopo una pausa lunga, e un video ancora in corso.
update calendario set dal = now() - interval '170 minutes'; select pg_temp.visto('aaaaaaaaaaa', 160, 145); select pg_temp.visto('bbbbbbbbbbb', 141, 131); select pg_temp.visto('aaaaaaaaaaa', 100, 97); select pg_temp.visto('bbbbbbbbbbb', 30, 2);
select giro_calendario(); select pg_temp.ok('un evento solo, coi titoli; niente per 3 minuti o finché si guarda', (select count(*) = 1 and min(da) = 160 and min(a) = 131 and min(titolo) = 'Sala: 25 minuti di video' and min(testo) = E'Primo\nSecondo' and min(calendario) = 'nuovo' from v));
update finto set chieste = 0; select giro_calendario(); select pg_temp.ok('niente di nuovo, niente domande a Google', (select chieste = 0 from finto));
select pg_temp.visto('aaaaaaaaaaa', 131, 121); select giro_calendario(); select pg_temp.ok('i secondi in ritardo allungano l’evento', (select count(*) = 1 and min(a) = 121 and min(titolo) = 'Sala: 35 minuti di video' from v));
-- Google giù: si aspetta e si riprova.
update finto set modo = 'giu'; update pezzi set inizio = inizio - interval '20 minutes', fine = fine - interval '20 minutes' where fine > now() - interval '10 minutes'; select giro_calendario();
set role authenticated; select pg_temp.ok('Google giù: si sa da quando, e quanti aspettano', (select c ->> 'ko' = 'rete' and c ->> 'ko_dal' is not null and c ->> 'attesa' = '1' from calendario_sala() c)); reset role;
update finto set modo = 'ok'; select giro_calendario(); set role authenticated; select pg_temp.ok('torna, e scrive quello che aspettava', (select c ->> 'ko' is null and c ->> 'ko_dal' is null and c ->> 'attesa' = '0' and c -> 'ultimo' ->> 'a' is not null from calendario_sala() c)); reset role;
select pg_temp.ok('adesso sono due', (select count(*) = 2 from scritti));
-- Le scelte valgono da qui in poi.
set role authenticated; select regola_calendario('{"pausa": 30, "minimo": 10, "titoli": false}'); reset role; select giro_calendario();
select pg_temp.ok('una pausa più lunga non unisce gli eventi già scritti', (select count(*) = 2 and bool_and(testo <> '') from scritti));
set role authenticated; select pg_temp.rifiuta('una pausa sotto i 5 minuti', $$select public.regola_calendario('{"pausa": 3}')$$); select pg_temp.rifiuta('una durata sotto i 5 minuti', $$select public.regola_calendario('{"minimo": 1}')$$);
select usa_calendario(null, 'io', 'Personale', '#123456'); reset role;
update calendario set pausa = 5, dal = now() - interval '22 minutes'; update pezzi set fine = inizio where false; insert into pezzi (video, inizio, fine, secondi) values ('aaaaaaaaaaa', now() - interval '20 minutes', now() - interval '6 minutes', 840);
select giro_calendario(); select pg_temp.ok('sul calendario nuovo, senza titoli', (select count(*) = 1 and bool_and(testo = '' and titolo = 'Sala: 14 minuti di video') from v where calendario = 'io'));
-- Il calendario scelto non c'è più.
update finto set modo = 'io'; insert into eventi (inizio, fine, secondi) values (now() - interval '3 hours', now() - interval '110 minutes', 4200); select giro_calendario();
set role authenticated; select pg_temp.ok('il calendario non c’è più: si dice', (select c ->> 'ko' = 'calendario' and c ->> 'attesa' = '1' from calendario_sala() c));
select usa_calendario(null, 'nuovo', 'Sala', null); reset role; select giro_calendario(); select pg_temp.ok('scelto un altro, l’evento va lì', (select count(*) = 1 from v where titolo = 'Sala: 1 h 10 min di video' and calendario = 'nuovo'));
set role authenticated; select pg_temp.ok('spento', not (regola_calendario('{"acceso": false}') ->> 'acceso')::boolean); reset role; select pg_temp.visto('aaaaaaaaaaa', 60, 40); update calendario set dal = now() - interval '1 day'; select giro_calendario();
select pg_temp.ok('spento non scrive', (select count(*) = 4 from scritti)); set role authenticated;
select pg_temp.ok('riacceso senza rifare il collegamento, da adesso', (regola_calendario('{"acceso": true}') ->> 'acceso')::boolean); reset role; select giro_calendario(); select pg_temp.ok('e il tempo di prima non si scrive', (select count(*) = 4 from scritti));
set role authenticated; select pg_temp.rifiuta('le tabelle non si scrivono a mano', $$update public.calendario set url = 'x'$$); set sala.chi = '00000000-0000-0000-0000-000000000002';
select pg_temp.rifiuta('un altro non legge niente', $$select public.calendario_sala()$$, 'Non è'); select pg_temp.rifiuta('un altro non collega niente', $$select public.usa_calendario('https://script.google.com/macros/s/a/exec', 'io')$$, 'Non è');
\o
