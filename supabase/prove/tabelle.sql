-- Prove in locale: imita auth e vault di Supabase. Mai da lanciare su Supabase.
\set ON_ERROR_STOP 1
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('sala.chi', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
create schema vault; create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text);
create function vault.create_secret(s text, n text) returns uuid language sql as $$ insert into vault.secrets (name, secret) values (n, s) returning id $$;
create function vault.update_secret(i uuid, s text) returns void language sql as $$ update vault.secrets set secret = s where id = i $$;
\i ../parti/1-tabelle.sql
\i ../parti/2-temi.sql
\i ../parti/1-tabelle.sql
\i ../parti/2-temi.sql
create function pg_temp.ok(n text, x boolean) returns void language plpgsql as $$ begin raise notice '%  %', case when x then 'ok    ' else 'ERRORE' end, n; end $$;
create function pg_temp.rifiuta(n text, q text) returns void language plpgsql as $$ begin execute q; raise notice 'ERRORE  %', n; exception when others then raise notice 'ok      % (%)', n, left(sqlerrm, 70); end $$;
\o /dev/null
select pg_temp.ok('63 temi', (select count(*) = 63 from temi));
select pg_temp.ok('RLS accesa ovunque', (select bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'));
set role anon;
select pg_temp.rifiuta('senza accesso non si legge', 'select * from public.video');
select pg_temp.rifiuta('senza accesso non si prende la Sala', 'select public.prendi_sala()');
select pg_temp.ok('senza accesso si sa solo la versione delle tabelle', versione_sala() = 3);
set role authenticated; set sala.chi = '00000000-0000-0000-0000-000000000001';
select pg_temp.ok('il primo la prende', prendi_sala());
insert into canali (id, nome, seguito) values ('UCaaaaaaaaaaaaaaaaaaaaaa', 'Canale di prova', true);
insert into video (id, canale, titolo, durata, origine, temi) values ('aaaaaaaaaaa', 'UCaaaaaaaaaaaaaaaaaaaaaa', 'Prova', 600, 'canale', '{"economia": 97, "storia": 3}');
select pg_temp.rifiuta('percentuali che fanno 99', $$update public.video set temi = '{"economia": 96, "storia": 3}'$$);
select pg_temp.rifiuta('percentuali non numeriche', $$update public.video set temi = '{"economia": "100"}'$$);
select pg_temp.ok('una regola generale c''è già', (select count(*) = 1 from regole where generale));
update regole set id = '00000000-0000-0000-0000-0000000000aa' where generale;
select pg_temp.rifiuta('due regole generali', $$insert into public.regole (generale, oggi) values (true, '{"giorni": [1,2,3,4,5,6,7]}')$$);
select pg_temp.rifiuta('regola con sei giorni', $$insert into public.regole (nome, oggi) values ('x', '{"giorni": [1,2,3,4,5,6]}')$$);
select pg_temp.ok('segna 30 secondi', segna('aaaaaaaaaaa', '00000000-0000-0000-0000-0000000000aa', 30, 300, '00000000-0000-0000-0000-00000000000d'));
select pg_temp.ok('altro dispositivo: no', not segna('aaaaaaaaaaa', '00000000-0000-0000-0000-0000000000aa', 30, 330, '00000000-0000-0000-0000-00000000000e'));
select pg_temp.ok('i secondi non contano due volte', (select sum(secondi) = 30 from minuti));
select guarda_qui('00000000-0000-0000-0000-00000000000e');
select pg_temp.ok('Guarda qui passa il posto', segna('aaaaaaaaaaa', '00000000-0000-0000-0000-0000000000aa', 30, 569, '00000000-0000-0000-0000-00000000000e'));
select pg_temp.ok('al 94,8% non è visto', (select visto is null from visioni));
select segna('aaaaaaaaaaa', '00000000-0000-0000-0000-0000000000aa', 1, 570, '00000000-0000-0000-0000-00000000000e');
select pg_temp.ok('al 95% è visto, 61 secondi in tutto', (select visto is not null and guardati = 61 from visioni));
select pg_temp.rifiuta('i minuti non si ritoccano a mano', 'update public.minuti set secondi = 0');
select salva_chiave_youtube('chiave-finta-9kQc'); select salva_chiave_youtube('chiave-nuova-7xYz');
select pg_temp.ok('della chiave si vedono 4 lettere', (select chiave_youtube_fine = '7xYz' from impostazioni));
select pg_temp.rifiuta('la chiave non si rilegge', 'select * from vault.secrets');
select pg_temp.rifiuta('la lista dei temi non si cambia', $$delete from public.temi$$);
select pg_temp.rifiuta('la pulizia non si lancia dalla pagina', 'select public.pulisci()');
insert into interessi (tema, stato) values ('economia', 'acceso');
select pg_temp.ok('il peso lo decide la Sala, finché non si sceglie', (select peso = 'automatico' and peso_dal is not null from interessi));
update interessi set peso = 'molto', peso_dal = now();
select pg_temp.ok('ogni interesse ha il suo peso', (select peso = 'molto' from interessi where tema = 'economia')); update impostazioni set consigli_al_giorno = 8, consigli_canali = 3, consigli_in_tema = 'molto', consigli_accesi = false;
select pg_temp.ok('le impostazioni dei consigli si cambiano', (select consigli_al_giorno = 8 and not consigli_accesi from impostazioni));
select pg_temp.rifiuta('più di 20 consigli al giorno', $$update public.impostazioni set consigli_al_giorno = 21$$);
select pg_temp.rifiuta('più di 5 dallo stesso canale', $$update public.impostazioni set consigli_per_canale = 6$$);
select pg_temp.rifiuta('canali senza limite', $$update public.impostazioni set consigli_canali = 0$$);
select pg_temp.rifiuta('un peso inventato', $$update public.interessi set peso = 'tantissimo'$$);
select pg_temp.ok('percentuali salvate a gruppi', salva_temi(jsonb_build_array(jsonb_build_object('id', 'aaaaaaaaaaa', 'modello', 'x', 'temi', '{"economia": 100}'::jsonb, 'impronta', '\x' || repeat('0a', 384)), jsonb_build_object('id', 'nonesistexx'))) = 1);
select pg_temp.ok('impronta intera', (select octet_length(impronta) = 384 and temi = '{"economia": 100}' from video where id = 'aaaaaaaaaaa'));
set sala.chi = '00000000-0000-0000-0000-000000000002';
select pg_temp.ok('un altro non la può prendere', not prendi_sala());
select pg_temp.ok('un altro non vede niente', (select count(*) = 0 from video) and (select count(*) = 0 from impostazioni) and (select count(*) = 0 from proprietario));
select pg_temp.rifiuta('un altro non scrive', $$insert into public.playlist (nome) values ('x')$$);
select pg_temp.rifiuta('un altro non cambia la chiave', $$select public.salva_chiave_youtube('x')$$);
reset role;
insert into video (id, canale, titolo, origine, entrato) values ('bbbbbbbbbbb', 'UCaaaaaaaaaaaaaaaaaaaaaa', 'Vecchio', 'consiglio', now() - interval '40 days'), ('ccccccccccc', 'UCaaaaaaaaaaaaaaaaaaaaaa', 'Vecchio non gradito', 'consiglio', now() - interval '40 days'), ('ddddddddddd', 'UCaaaaaaaaaaaaaaaaaaaaaa', 'Vecchio seguito', 'canale', now() - interval '40 days');
insert into consigli (video, tema, esito) values ('ccccccccccc', 'economia', 'non_interessa');
select pulisci();
select pg_temp.ok('la pulizia toglie solo il consiglio mai aperto', (select string_agg(id, ',' order by id) = 'aaaaaaaaaaa,ccccccccccc,ddddddddddd' from video));
-- Quanto pesa: 10.000 video con descrizione, percentuali e impronta.
insert into video (id, canale, titolo, descrizione, durata, origine, temi, impronta)
  select lpad(i::text, 11, 'x'), 'UCaaaaaaaaaaaaaaaaaaaaaa', 'Un titolo di lunghezza normale per un video ' || i, (select string_agg(md5(i::text || k), ' ') from generate_series(1, 45) k), 900, 'canale', '{"economia": 60, "storia": 20, "politica": 12, "geopolitica": 5, "diritto": 3}', decode(repeat(md5(i::text), 24), 'hex') from generate_series(1, 10000) i;
\o
select pg_size_pretty(pg_total_relation_size('video')) as diecimila_video;
