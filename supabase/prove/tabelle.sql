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
select pg_temp.ok('66 temi', (select count(*) = 66 from temi));
select pg_temp.ok('RLS accesa ovunque', (select bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'));
set role anon;
select pg_temp.rifiuta('senza accesso non si legge', 'select * from public.video');
select pg_temp.rifiuta('senza accesso non si prende la Sala', 'select public.prendi_sala()');
select pg_temp.ok('senza accesso si sa solo la versione delle tabelle', versione_sala() = 10);
set role authenticated; set sala.chi = '00000000-0000-0000-0000-000000000001';
select pg_temp.ok('il primo la prende', prendi_sala());
insert into canali (id, nome, seguito) values ('UCaaaaaaaaaaaaaaaaaaaaaa', 'Canale di prova', true);
insert into video (id, canale, titolo, durata, origine, temi) values ('aaaaaaaaaaa', 'UCaaaaaaaaaaaaaaaaaaaaaa', 'Prova', 600, 'canale', '{"economia": 97, "storia": 3}');
select pg_temp.rifiuta('percentuali che fanno 99', $$update public.video set temi = '{"economia": 96, "storia": 3}'$$);
select pg_temp.rifiuta('percentuali non numeriche', $$update public.video set temi = '{"economia": "100"}'$$);
select pg_temp.ok('una regola generale c''è già', (select count(*) = 1 from regole where generale));
reset role; update regole set id = '00000000-0000-0000-0000-0000000000aa' where generale; set role authenticated;
select pg_temp.rifiuta('le regole non si scrivono a mano', $$update public.regole set oggi = oggi$$); reset role;
select pg_temp.rifiuta('due regole generali', $$insert into public.regole (generale, oggi) values (true, '{"giorni": [1,2,3,4,5,6,7]}')$$);
select pg_temp.rifiuta('regola con sei giorni', $$insert into public.regole (nome, oggi) values ('x', '{"giorni": [1,2,3,4,5,6]}')$$);
set role authenticated;
select pg_temp.ok('segna 30 secondi', segna('aaaaaaaaaaa', '{00000000-0000-0000-0000-0000000000aa}', '{}', 30, 300, '00000000-0000-0000-0000-00000000000d'));
select pg_temp.ok('altro dispositivo: no', not segna('aaaaaaaaaaa', '{00000000-0000-0000-0000-0000000000aa}', '{}', 30, 330, '00000000-0000-0000-0000-00000000000e'));
select pg_temp.ok('i secondi non contano due volte', (select sum(secondi) = 30 from minuti));
select guarda_qui('00000000-0000-0000-0000-00000000000e');
select pg_temp.ok('Guarda qui passa il posto', segna('aaaaaaaaaaa', '{00000000-0000-0000-0000-0000000000aa}', '{}', 30, 569, '00000000-0000-0000-0000-00000000000e'));
select pg_temp.ok('al 94,8% non è visto', (select visto is null from visioni));
select segna('aaaaaaaaaaa', '{00000000-0000-0000-0000-0000000000aa}', '{}', 1, 570, '00000000-0000-0000-0000-00000000000e');
select pg_temp.ok('al 95% è visto, 61 secondi in tutto', (select visto is not null and guardati = 61 from visioni));
update visioni set fermato = now(); update impostazioni set aperture = array[oggi_sala()];
select pg_temp.ok('si segna che a fermarlo è stato il tempo, e in che giorni si apre la Sala', (select fermato is not null from visioni) and (select aperture = array[oggi_sala()] from impostazioni));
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
update interessi set stato = 'rimosso', era = 'spento' where tema = 'economia';
select pg_temp.ok('un interesse rimosso ricorda peso e interruttore', (select peso = 'molto' and era = 'spento' from interessi where tema = 'economia')); update interessi set stato = 'acceso', era = null;
select pg_temp.rifiuta('uno stato inventato', $$update public.interessi set stato = 'forse'$$);
select pg_temp.rifiuta('un peso inventato', $$update public.interessi set peso = 'tantissimo'$$);
select pg_temp.ok('percentuali salvate a gruppi', salva_temi(jsonb_build_array(jsonb_build_object('id', 'aaaaaaaaaaa', 'modello', 'x', 'temi', '{"economia": 100}'::jsonb, 'impronta', '\x' || repeat('0a', 384)), jsonb_build_object('id', 'nonesistexx'))) = 1);
select pg_temp.ok('impronta intera', (select octet_length(impronta) = 384 and temi = '{"economia": 100}' from video where id = 'aaaaaaaaaaa'));
-- Regole: stringere subito, allargare da domani, tutto o niente.
create temp table r as select '00000000-0000-0000-0000-0000000000aa'::uuid gen, '00000000-0000-0000-0000-0000000000bb'::uuid b, '{"giorni": [{},{},{},{},{},{},{}], "canali": ["x"], "attiva": true}'::jsonb d;
select salva_regole(jsonb_build_array(jsonb_build_object('id', b, 'nome', 'Svago', 'colore', 1, 'versione', null, 'dati', d))) from r;
select pg_temp.ok('una regola nuova: stamattina non c''era, vale da domani o dove stringe', (select oggi -> 'attiva' = 'false' and domani -> 'attiva' = 'true' and domani_dal = oggi_sala() + 1 and versione = 1 from regole where nome = 'Svago'));
select salva_regole(jsonb_build_array(jsonb_build_object('id', b, 'nome', 'Svago', 'colore', 2, 'versione', 1, 'dati', d || '{"canali": ["y"]}'))) from r;
select pg_temp.ok('cambiarla tiene quella di stamattina', (select oggi -> 'canali' ->> 0 = 'x' and domani -> 'canali' ->> 0 = 'y' and versione = 2 and colore = 2 from regole where nome = 'Svago'));
select pg_temp.rifiuta('cambiata altrove', $$select public.salva_regole(jsonb_build_array(jsonb_build_object('id', gen, 'nome', '', 'colore', 0, 'versione', 1, 'dati', d || '{"canali": []}'), jsonb_build_object('id', b, 'nome', 'Svago', 'colore', 2, 'versione', 1, 'dati', d))) from r$$);
select pg_temp.ok('se una non va non se ne salva nessuna', (select domani is null and versione = 1 from regole where generale));
select pg_temp.rifiuta('una regola senza sette giorni', $$select public.salva_regole(jsonb_build_array(jsonb_build_object('id', gen, 'nome', '', 'colore', 0, 'versione', 1, 'dati', '{"giorni": []}'::jsonb))) from r$$);
select pg_temp.ok('tempo_sala dice ora, minuti e regole', (select (t ->> 'giorno')::date = oggi_sala() and (t -> 'usati' ->> '00000000-0000-0000-0000-0000000000aa')::int = 61 and jsonb_array_length(t -> 'regole') = 2 and t #>> '{regole,1,generale}' = 'true' and abs((t ->> 'adesso')::numeric / 1000 - extract(epoch from now())) < 1 from tempo_sala() t));
reset role; update regole set domani_dal = oggi_sala() where nome = 'Svago'; set role authenticated;
select salva_regole('[]');
select pg_temp.ok('a mezzanotte domani diventa oggi', (select oggi -> 'canali' ->> 0 = 'y' and domani is null from regole where nome = 'Svago'));
select salva_regole('[]', array[b]) from r;
select pg_temp.ok('eliminarla la lascia fino a mezzanotte', (select domani ? 'eliminata' and domani -> 'attiva' = 'false' from regole where nome = 'Svago'));
reset role; update regole set domani_dal = oggi_sala() where nome = 'Svago'; set role authenticated;
select salva_regole('[]'); select pg_temp.ok('poi se ne va', (select count(*) = 1 from regole));
select salva_regole(jsonb_build_array(jsonb_build_object('id', b, 'nome', 'Prova', 'colore', 1, 'versione', null, 'dati', d))) from r; select salva_regole('[]', array[b, gen]) from r;
select pg_temp.ok('una regola appena fatta si toglie subito, quella generale mai', (select count(*) = 1 and bool_and(generale) and bool_and(domani is null) from regole));
-- Time Extra: i suoi secondi non toccano il limite.
select usa_extra(b, 2) from r; select usa_extra(b, 2) from r;
select pg_temp.ok('due volte di fila resta lo stesso extra', (select count(*) = 1 from extra));
select segna('aaaaaaaaaaa', '{}', array[b], 40, 100, '00000000-0000-0000-0000-00000000000e') from r; select segna('aaaaaaaaaaa', '{}', array[b], 5, 105, '00000000-0000-0000-0000-00000000000e') from r;
select pg_temp.ok('i secondi vanno all''extra', (select secondi = 45 and video = '{aaaaaaaaaaa}' from extra) and (select sum(secondi) = 61 from minuti));
select chiudi_extra(b) from r; select usa_extra(b, 2) from r; select segna('aaaaaaaaaaa', '{}', array[b], 7, 112, '00000000-0000-0000-0000-00000000000e') from r;
select pg_temp.ok('il secondo extra riparte da zero', (select array_agg(secondi order by inizio) = '{45,7}' from extra));
select chiudi_extra(b) from r; select pg_temp.rifiuta('finiti gli extra di oggi', $$select public.usa_extra(b, 2) from r$$);
select usa_extra(b, 1, 'permesso') from r; select segna('aaaaaaaaaaa', '{}', array[b], 3, 115, '00000000-0000-0000-0000-00000000000e') from r;
select pg_temp.ok('il permesso ha le sue volte e i suoi secondi', (select secondi = 3 and fine is null from extra where tipo = 'permesso') and (select array_agg(secondi order by inizio) = '{45,7}' from extra where tipo = 'extra'));
select usa_extra(b, 3) from r;
select pg_temp.ok('con un permesso aperto un Time Extra lo chiude', (select fine is not null from extra where tipo = 'permesso') and (select count(*) = 1 from extra where fine is null));
select pg_temp.rifiuta('finiti i permessi, restano finiti', $$select public.usa_extra(b, 1, 'permesso') from r$$); select pg_temp.rifiuta('un tipo inventato', $$select public.usa_extra(b, 9, 'boh') from r$$);
select chiudi_extra(b) from r;
select segna('aaaaaaaaaaa', '{00000000-0000-0000-0000-0000000000aa}', '{}', 9, 120, '00000000-0000-0000-0000-0000000000ff', oggi_sala() - 1);
select pg_temp.ok('i secondi in ritardo vanno al loro giorno, senza rubare il posto', (select secondi = 9 from minuti where giorno = oggi_sala() - 1) and (select dispositivo = '00000000-0000-0000-0000-00000000000e' from in_onda));
select segna('aaaaaaaaaaa', array['00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-0000000000cc']::uuid[], '{}', 3, 120, '00000000-0000-0000-0000-00000000000e');
select pg_temp.ok('i secondi contano per due regole, se oggi sono due', (select count(*) = 2 from minuti where giorno = oggi_sala()));
select pg_temp.rifiuta('un fuso inventato', $$update public.impostazioni set fuso = 'Luna/Mare'$$);
update impostazioni set fuso_domani = 'America/New_York', fuso_domani_dal = oggi_sala() + 1; select pg_temp.ok('il fuso nuovo vale da domani', fuso_sala() = 'Europe/Rome');
update impostazioni set fuso_domani_dal = oggi_sala() - 1; select pg_temp.ok('e poi vale', fuso_sala() = 'America/New_York'); update impostazioni set fuso_domani = null, fuso_domani_dal = null;
set sala.chi = '00000000-0000-0000-0000-000000000002';
select pg_temp.rifiuta('un altro non salva regole', $$select public.salva_regole('[]')$$);
select pg_temp.ok('un altro non vede le regole', (select jsonb_array_length(tempo_sala() -> 'regole') = 0));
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
