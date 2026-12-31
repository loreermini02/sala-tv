\set ON_ERROR_STOP 1
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('sala.chi', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
create schema vault; create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text);
create view vault.decrypted_secrets as select *, secret decrypted_secret from vault.secrets;
create function vault.create_secret(s text, n text) returns uuid language sql as $$ insert into vault.secrets (name, secret) values (n, s) returning id $$;
create function vault.update_secret(i uuid, s text) returns void language sql as $$ update vault.secrets set secret = s where id = i $$;
create schema cron; create table cron.job (jobname text primary key, schedule text, command text); create table cron.job_run_details (end_time timestamptz);
create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job values (n, s, c) on conflict (jobname) do update set command = excluded.command returning 1::bigint $$;
create schema extensions;
create type extensions.http_header as (field varchar, value varchar);
create type extensions.http_request as (method varchar, uri varchar, headers extensions.http_header[], content_type varchar, content varchar);
create type extensions.http_response as (status int, content_type varchar, headers extensions.http_header[], content varchar);
create function extensions.http_header(f varchar, v varchar) returns extensions.http_header language sql as $$ select f, v $$;
create function extensions.http_set_curlopt(varchar, varchar) returns boolean language sql as 'select true';
create function extensions.urlencode(d jsonb) returns text language sql as $$ select string_agg(key || '=' || value, '&') from jsonb_each_text(d) $$;
create table public.finto (modo text); insert into public.finto values ('ok');
-- YouTube finto: canale A pubblica a01..a07; la ricerca trova s1..s3, uno di un canale seguito e un'anteprima.
create function extensions.http(r extensions.http_request) returns extensions.http_response language plpgsql as $$
declare u text := r.uri; m text := (select modo from public.finto); j jsonb; ids text[];
begin
  if (r.headers[1]).value <> 'chiave-finta' or u like '%chiave-finta%' then raise exception 'chiave non passata bene'; end if;
  if m = 'finite' then return (403, '', null, '{"error":{"errors":[{"reason":"quotaExceeded"}]}}')::extensions.http_response; end if;
  if m = 'rete' then raise exception 'timeout'; end if;
  if u like '%/playlistItems?%' then
    select jsonb_agg(jsonb_build_object('snippet', jsonb_build_object('title', 'Titolo ' || n), 'contentDetails', jsonb_build_object('videoId', 'aaaaaaaaa0' || n, 'videoPublishedAt', case when n = 7 and m = 'nuovo' then now() + interval '1 minute' else now() - (8 - n) * interval '1 day' end)) order by n desc) into j
      from generate_series(case when m = 'nuovo' then 1 else 2 end, case when m = 'nuovo' then 7 else 6 end) n;
  elsif u like '%/search?%type=channel%' or (u like '%/search?%' and u like '%channel&%' and u not like '%videoEmbeddable%') then j := '[{"id":{"channelId":"UCaaaaaaaaaaaaaaaaaaaaaa"}}]';
  elsif u like '%/search?%' and u like '%q=brevi%' then j := '[{"id":{"videoId":"aaaaaaaaa05"}},{"id":{"videoId":"aaaaaaaaa03"}},{"id":{"videoId":"aaaaaaaaa04"}},{"id":{"videoId":"sssssssss01"}}]';
  elsif u like '%/search?%' then
    j := '[{"id":{"videoId":"sssssssss01"},"snippet":{"channelId":"UCbbbbbbbbbbbbbbbbbbbbbb"}},{"id":{"videoId":"sssssssss02"},"snippet":{"channelId":"UCaaaaaaaaaaaaaaaaaaaaaa"}},{"id":{"videoId":"sssssssss03"},"snippet":{"channelId":"UCbbbbbbbbbbbbbbbbbbbbbb"}}]';
  elsif u like '%/channels?%' then j := case when u like '%nessuno%' then '[]' else '[{"id":"UCaaaaaaaaaaaaaaaaaaaaaa","snippet":{"title":"Canale A","customUrl":"@canalea","thumbnails":{"default":{"url":"https://yt3.ggpht.com/a"}}},"statistics":{"subscriberCount":"1200"}}]'::jsonb end;
  else
    ids := string_to_array(substring(u from '[?&]id=([^&]*)'), ',');
    select jsonb_agg(jsonb_build_object('id', x, 'snippet', jsonb_build_object('channelId', case when x like 's%' then 'UCbbbbbbbbbbbbbbbbbbbbbb' else 'UCaaaaaaaaaaaaaaaaaaaaaa' end, 'channelTitle', 'Canale', 'title', 'Titolo ' || x, 'publishedAt', now(), 'defaultAudioLanguage', 'it-IT', 'categoryId', case when x <> 'aaaaaaaaa05' then '27' end, 'tags', case when x like 's%' then '["economia", "borsa"]'::jsonb end,
      'liveBroadcastContent', case when x = 'sssssssss03' then 'upcoming' else 'none' end, 'description', E'Ciao\n0:00 Intro\n1:05 - Parte uno\n01:02:03 Fine'),
      'contentDetails', jsonb_build_object('duration', case when x = 'aaaaaaaaa03' then 'PT58S' else 'PT1H2M3S' end), 'status', jsonb_build_object('embeddable', x <> 'aaaaaaaaa04'),
      'player', jsonb_build_object('embedHeight', '720', 'embedWidth', case when x = 'aaaaaaaaa03' then '405' else '1280' end))) into j from unnest(ids) x where x <> 'rimossooooo';
    j := jsonb_strip_nulls(j);   -- quello che non c'è YouTube non lo manda proprio
  end if;
  return (200, 'application/json', null, jsonb_build_object('items', coalesce(j, '[]')))::extensions.http_response;
end $$;
\o /dev/null
\i ../parti/1-tabelle.sql
\i ../parti/2-temi.sql
\i ricerca-locale.sql
\i ../parti/4-parole.sql
\i ricerca-locale.sql
create function pg_temp.ok(n text, x boolean) returns void language plpgsql as $$ begin raise notice '%  %', case when x then 'ok    ' else 'ERRORE' end, n; end $$;
create function pg_temp.rifiuta(n text, q text, come text default '') returns void language plpgsql as $$ begin execute q; raise notice 'ERRORE  %', n; exception when others then raise notice '%  % (%)', case when sqlerrm like '%' || come || '%' then 'ok    ' else 'ERRORE' end, n, left(sqlerrm, 60); end $$;
\o /dev/null
select pg_temp.ok('tutti i temi hanno parole da cercare in dodici lingue', (select count(*) = 66 from temi where cerca ?& '{it,en,es,fr,de,pt,nl,pl,ro,ru,ja,ko}' and not exists (select 1 from jsonb_each_text(cerca) where value = '')));
select pg_temp.ok('riconosce la lingua dal testo', lingua_di('Come funziona la borsa e perché non è per tutti: ecco gli errori della gente') = 'it' and lingua_di('How the stock market works and why you should care about it') = 'en'
  and lingua_di('Cómo funciona la bolsa y por qué es para todos los que ahorran') = 'es' and lingua_di('Comment fonctionne la bourse et pourquoi les Français ne sont pas dans le marché') = 'fr'
  and lingua_di('Wie die Börse funktioniert und warum das nicht für jeden ist') = 'de' and lingua_di('Como funciona a bolsa e por que não é para todos os que poupam em casa') = 'pt'
  and lingua_di('Hoe de beurs werkt en waarom het niet voor iedereen is') = 'nl' and lingua_di('Jak działa giełda i dlaczego nie jest dla każdego, czy to się opłaca') = 'pl' and lingua_di('Cum funcționează bursa și de ce nu este pentru toți cei care economisesc') = 'ro');
select pg_temp.ok('riconosce gli altri alfabeti, e poche parole non bastano', lingua_di('Как работает фондовый рынок и что это значит') = 'ru' and lingua_di('株式市場の仕組みをわかりやすく解説') = 'ja' and lingua_di('주식 시장은 어떻게 움직이나') = 'ko' and lingua_di('शेयर बाजार कैसे काम करता है') = 'altra' and lingua_di('Як працює фондовий ринок і чому це важливо') = 'altra' and lingua_di('MotoGP 2026 Mugello') is null and lingua_di('') is null and lingua_di(null) is null);
select pg_temp.ok('senza chiave i giri non fanno niente', giro_canali() = 0 and giro_consigli() = 0);
set role authenticated; set sala.chi = '00000000-0000-0000-0000-000000000001'; select prendi_sala();
select pg_temp.rifiuta('senza chiave lo dice', $$select public.segui_canale('@canalea')$$, 'youtube: chiave');
select salva_chiave_youtube('chiave-finta');
select pg_temp.ok('trova un canale da un link', trova_canale('https://www.youtube.com/@canalea/videos') ->> 'nome' = 'Canale A');
select pg_temp.ok('nome che non esiste', trova_canale('@nessuno') is null);
select pg_temp.ok('testo a caso', trova_canale('ciao') is null);
select pg_temp.ok('cerca canali per nome', jsonb_array_length(cerca_canali('canale')) = 1);
select pg_temp.ok('di base niente Short e nessun limite', (select count(*) = 1 and min(valore) = 'short' from filtri) and (select count(*) = 1 from regole where generale));
select pg_temp.ok('gli Short restano fuori già all''inizio', segui_canale('@canalea') = 4 and not exists (select 1 from video where formato = 'short'));
select pg_temp.ok('cerca video: nell''ordine di YouTube, senza Short e senza chi non si può guardare qui', (select string_agg(x ->> 'id', ',') = 'aaaaaaaaa05,sssssssss01' from jsonb_array_elements(cerca_video('brevi')) x));
select pg_temp.ok('cercare video non salva niente, ma si conta', not exists (select 1 from video where id = 'sssssssss01') and (select count(*) = 1 from ricerche where tipo = 'video' and parole = 'brevi'));
delete from filtri; reset role; delete from video; set role authenticated;
select pg_temp.ok('senza quella regola gli Short si trovano, con durata e canale', (select count(*) = 3 and bool_or(x ->> 'formato' = 'short' and x ->> 'durata' = '58' and x ->> 'nome' = 'Canale') from jsonb_array_elements(cerca_video('brevi')) x));
select pg_temp.ok('le dirette non ancora cominciate restano fuori', jsonb_array_length(cerca_video('altro')) = 2);
select pg_temp.ok('seguendo un canale entrano gli ultimi 5', segui_canale('@canalea') = 5);
select pg_temp.ok('Short riconosciuto', (select formato = 'short' from video where id = 'aaaaaaaaa03'));
select pg_temp.ok('solo su YouTube riconosciuto', (select stato = 'solo_youtube' from video where id = 'aaaaaaaaa04'));
select pg_temp.ok('durata e capitoli', (select durata = 3723 and lingua = 'it' and capitoli = '[[0, "Intro"], [65, "Parte uno"], [3723, "Fine"]]' from video where id = 'aaaaaaaaa06'));
select pg_temp.rifiuta('la pagina non chiama YouTube da sola', $$select public.yt('videos', '{}')$$, 'permission denied');
select pg_temp.ok('video singolo', aggiungi_video('zzzzzzzzzzz') and not aggiungi_video('rimossooooo'));
insert into interessi (tema, stato) values ('economia', 'acceso'), ('storia', 'spento');
reset role;
select pg_temp.ok('niente di nuovo, niente entra', giro_canali() = 0);
update finto set modo = 'nuovo';
select giro_canali();
select pg_temp.ok('entra solo il video uscito dopo', exists (select 1 from video where id = 'aaaaaaaaa07' and not tolto) and not exists (select 1 from video where id = 'aaaaaaaaa01'));
select pg_temp.ok('ora dell''ultimo controllo', (select ultimo_controllo is not null and errore_youtube is null from impostazioni));
-- Regole di ingresso: si prova sempre con a07, che si chiama "Titolo aaaaaaaaa07", dura 62 minuti ed è in italiano.
create function pg_temp.entra(campo text, verso text, valore text) returns boolean language plpgsql as $$ begin
  delete from filtri; delete from video where id = 'aaaaaaaaa07'; insert into filtri (canale, campo, verso, valore) values ('UCaaaaaaaaaaaaaaaaaaaaaa', $1, $2, $3);
  perform controlla_canale('UCaaaaaaaaaaaaaaaaaaaaaa'); return (select not tolto from video where id = 'aaaaaaaaa07'); end $$;
select pg_temp.ok('titolo contiene', pg_temp.entra('titolo', 'si', 'altro, TITÒLO') and not pg_temp.entra('titolo', 'si', 'altro'));
select pg_temp.ok('titolo non contiene', not pg_temp.entra('titolo', 'no', 'titol') and pg_temp.entra('titolo', 'no', 'tit') and pg_temp.entra('titolo', 'no', 'itolo'));
select pg_temp.ok('regola ancora vuota: entra', pg_temp.entra('titolo', 'si', ' , ') and pg_temp.entra('durata', 'piu', ''));
select pg_temp.ok('durata', pg_temp.entra('durata', 'piu', '62') and not pg_temp.entra('durata', 'piu', '63') and not pg_temp.entra('durata', 'meno', '60') and pg_temp.entra('durata', 'meno', '90'));
select pg_temp.ok('lingua e formato', pg_temp.entra('lingua', 'si', 'it') and not pg_temp.entra('lingua', 'si', 'en') and pg_temp.entra('formato', 'no', 'short') and not pg_temp.entra('formato', 'si', 'diretta'));
select pg_temp.ok('chi resta fuori non si richiede ogni ora', controlla_canale('UCaaaaaaaaaaaaaaaaaaaaaa') = 0);
select pg_temp.ok('chi resta fuori dice perché', (select tolto and fuori = 'formato' from video where id = 'aaaaaaaaa07'));
-- Con un massimo, o con una regola sull'interesse, decide la pagina quando sa di cosa parlano: intanto si aspetta fuori.
delete from filtri; delete from video where id = 'aaaaaaaaa07'; update canali set quanti = 5, ogni = 'mese' where seguito;
select controlla_canale('UCaaaaaaaaaaaaaaaaaaaaaa');
select pg_temp.ok('con un massimo si aspetta fuori', (select tolto and fuori = 'attesa' from video where id = 'aaaaaaaaa07'));
select pg_temp.entra('durata', 'piu', '63');
select pg_temp.ok('con un massimo le altre regole valgono subito', (select fuori = 'durata' from video where id = 'aaaaaaaaa07'));
update canali set quanti = 0 where seguito;
select pg_temp.entra('interesse', 'si', 'storia,economia');
select pg_temp.ok('una regola sull''interesse aspetta i temi', (select fuori = 'attesa' from video where id = 'aaaaaaaaa07') and (select quota = 40 from filtri));
select pg_temp.ok('una regola sull''interesse senza temi scelti non ferma nessuno', pg_temp.entra('interesse', 'si', ''));
-- Gruppi di regole. Ogni regola: [campo, verso, valore, gruppo, lega, tra, "tutti" se vale per ogni canale]. Restituisce perché a07 resta fuori, o "entra".
create function pg_temp.regole(r jsonb, i jsonb default null) returns text language plpgsql as $$ begin
  delete from filtri; update video set tolto = false, fuori = null, temi = i where id = 'aaaaaaaaa07';
  insert into filtri (campo, verso, valore, gruppo, lega, tra, canale) select x ->> 0, x ->> 1, x ->> 2, (x ->> 3)::int, x ->> 4, x ->> 5, case when x ->> 6 is null then 'UCaaaaaaaaaaaaaaaaaaaaaa' end from jsonb_array_elements(r) x;
  return coalesce(fermato_da('aaaaaaaaa07'), 'entra'); end $$;
select pg_temp.ok('e: devono valere tutte', pg_temp.regole('[["titolo","si","titolo",1,"e","o"],["durata","piu","63",1,"e","o"]]') = 'durata' and pg_temp.regole('[["titolo","si","titolo",1,"e","o"],["durata","piu","60",1,"e","o"]]') = 'entra');
select pg_temp.ok('oppure: ne basta una', pg_temp.regole('[["titolo","si","altro",1,"o","e"],["durata","piu","60",1,"o","e"]]') = 'entra' and pg_temp.regole('[["titolo","si","altro",1,"o","e"],["durata","piu","63",1,"o","e"]]') = 'regole');
select pg_temp.ok('due in "e", oppure un''altra', pg_temp.regole('[["titolo","si","titolo",1,"e","o"],["durata","piu","63",1,"e","o"],["lingua","si","it",2,"e","o"]]') = 'entra' and pg_temp.regole('[["titolo","si","titolo",1,"e","o"],["durata","piu","60",1,"e","o"],["lingua","si","en",2,"e","o"]]') = 'entra'
  and pg_temp.regole('[["titolo","si","titolo",1,"e","o"],["durata","piu","63",1,"e","o"],["lingua","si","en",2,"e","o"]]') = 'regole');
select pg_temp.ok('due in "oppure", e un''altra', pg_temp.regole('[["titolo","si","altro",1,"o","e"],["durata","piu","60",1,"o","e"],["lingua","si","en",2,"e","e"]]') = 'lingua' and pg_temp.regole('[["titolo","si","altro",1,"o","e"],["durata","piu","60",1,"o","e"],["lingua","si","it",2,"e","e"]]') = 'entra');
select pg_temp.ok('le regole per tutti i canali valgono in più', pg_temp.regole('[["lingua","si","en",1,"e","o","tutti"],["titolo","si","titolo",1,"o","o"],["durata","piu","63",1,"o","o"]]') = 'lingua');
select pg_temp.ok('una regola vuota non conta, nemmeno con "oppure"', pg_temp.regole('[["titolo","si"," , ",1,"o","o"],["durata","piu","63",1,"o","o"]]') = 'durata' and pg_temp.regole('[["interesse","si","",1,"e","o"],["durata","piu","63",2,"e","o"]]') = 'durata');
select pg_temp.ok('interesse: include e non include, contano i temi scelti insieme', pg_temp.regole('[["interesse","si","storia",1,"e","o"]]', '{"storia": 60, "economia": 40}') = 'entra' and pg_temp.regole('[["interesse","si","storia",1,"e","o"]]', '{"storia": 30, "economia": 70}') = 'interesse'
  and pg_temp.regole('[["interesse","si","storia,arte",1,"e","o"]]', '{"storia": 35, "arte": 35, "economia": 30}') = 'entra' and pg_temp.regole('[["interesse","no","storia",1,"e","o"]]', '{"storia": 60, "economia": 40}') = 'interesse');
select pg_temp.ok('se la Sala non sa di cosa parla, l''interesse non lo ferma', pg_temp.regole('[["interesse","si","storia",1,"e","o"]]') = 'entra' and pg_temp.regole('[["interesse","si","storia",1,"e","o"]]', '{"economia": 29, "arte": 28, "viaggi": 28, "cucina": 15}') = 'entra'
  and pg_temp.regole('[["interesse","si","storia",1,"e","o"],["durata","piu","63",1,"e","o"]]') = 'durata' and pg_temp.regole('[["interesse","si","storia",1,"o","o"],["durata","piu","63",1,"o","o"]]') = 'entra');
select pg_temp.regole('[["interesse","si","storia",1,"e","o"]]', '{"economia": 100}'); set role authenticated;
select pg_temp.ok('la pagina chiede chi resta fuori', fermati_da('{aaaaaaaaa07,nonesisteee}') = '{"aaaaaaaaa07": "interesse"}'); reset role;
select pg_temp.regole('[["formato","no","short",1,"o","o","tutti"],["titolo","si","brevi",1,"o","o","tutti"]]'); set role authenticated;
select pg_temp.ok('Short esclusi solo in certi casi: cercando si trovano', (select bool_or(x ->> 'formato' = 'short') from jsonb_array_elements(cerca_video('brevi')) x)); reset role;
select pg_temp.rifiuta('chi è fuori è anche tolto', $$update video set fuori = 'limite' where id = 'aaaaaaaaa07'$$, 'fuori_perche');
delete from filtri; delete from video where canale = 'UCaaaaaaaaaaaaaaaaaaaaaa'; insert into filtri (campo, verso, valore) values ('interesse', 'no', 'storia');
select controlla_canale('UCaaaaaaaaaaaaaaaaaaaaaa', true);
select pg_temp.ok('i primi di un canale aspettano tutti insieme', (select count(*) > 5 and bool_and(tolto and fuori = 'primi') from video where canale = 'UCaaaaaaaaaaaaaaaaaaaaaa'));
delete from filtri; delete from video where canale = 'UCaaaaaaaaaaaaaaaaaaaaaa';
select controlla_canale('UCaaaaaaaaaaaaaaaaaaaaaa', true);
select pg_temp.ok('senza regole entrano gli ultimi 5 e basta', (select count(*) = 5 from video where canale = 'UCaaaaaaaaaaaaaaaaaaaaaa'));
update video set tolto = true where id = 'aaaaaaaaa07'; set role authenticated;
select aggiungi_video('aaaaaaaaa07');
select pg_temp.ok('un video tolto torna se lo aggiungi a mano', (select not tolto and origine = 'canale' from video where id = 'aaaaaaaaa07'));
update video set tolto = true, fuori = 'limite' where id = 'aaaaaaaaa07'; select aggiungi_video('aaaaaaaaa07');
select pg_temp.ok('uno fermato dalle regole, aggiunto a mano, vale come scelto da te', (select not tolto and fuori is null and origine = 'singolo' from video where id = 'aaaaaaaaa07'));
select pg_temp.ok('cerca subito per un interesse appena acceso', cerca_adesso() = 1);
select pg_temp.ok('una ricerca per volta', (select count(*) = 1 from ricerche where tipo = 'consigli'));
select pg_temp.ok('titoli dei canali non seguiti', titoli_adesso() = 1);
select pg_temp.ok('titoli salvati, e chiesti una volta sola', (select titoli[1] like 'Titolo %' from canali where not seguito) and titoli_adesso() = 0);
reset role;
select giro_consigli();
select pg_temp.ok('consigli: via canali seguiti e anteprime', (select string_agg(id, ',') = 'sssssssss01' from video where origine = 'consiglio'));
select pg_temp.ok('solo interessi accesi, italiano e inglese', (select count(*) = 2 and count(distinct lingua) = 2 and min(tema) = 'economia' from ricerche where tipo = 'consigli'));
select pg_temp.ok('non ripete le stesse ricerche', giro_consigli() = 0 and (select count(*) = 2 from ricerche where tipo = 'consigli'));
update interessi set stato = 'acceso'; update impostazioni set lingue_consigli = '{it,en,es,xx}'; select giro_consigli(1);
select pg_temp.ok('una lingua appena scelta passa davanti', (select count(*) = 1 and min(lingua) in ('es', 'it', 'en') from ricerche where tipo = 'consigli' and (tema = 'storia' or lingua = 'es')));
update interessi set stato = 'spento' where tema = 'storia'; delete from ricerche where tema = 'storia'; update impostazioni set lingue_consigli = '{es}'; select giro_consigli();
select pg_temp.ok('una lingua nuova si cerca con le sue parole, una sconosciuta no', (select count(*) = 3 and max(parole) filter (where lingua = 'es') = 'economía' from ricerche where tipo = 'consigli'));
update impostazioni set lingue_consigli = '{it}'; update interessi set stato = 'acceso', peso = case tema when 'economia' then 'molto' else 'poco' end where tema in ('economia', 'storia');
delete from ricerche where tema in ('economia', 'storia') and lingua = 'it'; insert into ricerche (tipo, tema, lingua, parole, trovati, quando) values ('consigli', 'economia', 'it', 'prima', 0, now() - interval '25 hours'), ('consigli', 'storia', 'it', 'prima', 0, now() - interval '40 hours'); select giro_consigli(1);
select pg_temp.ok('chi pesa di più si cerca più spesso', (select string_agg(tema, ',') = 'economia' from ricerche where tipo = 'consigli' and lingua = 'it' and parole <> 'prima'));
update interessi set stato = 'spento' where tema = 'storia'; delete from ricerche where tema = 'storia' or parole = 'prima';
delete from ricerche where lingua = 'es'; update impostazioni set lingue_consigli = '{it,en}';
update video set aggiornato = now() - interval '26 days' where id in ('aaaaaaaaa05', 'sssssssss01'); insert into video (id, canale, titolo, origine, aggiornato) values ('rimossooooo', 'UCaaaaaaaaaaaaaaaaaaaaaa', 'Sparito', 'canale', now() - interval '26 days');
select giro_canali();
select pg_temp.ok('rinfresca i vecchi, segna i rimossi, non cambia origine', (select stato = 'rimosso' from video where id = 'rimossooooo') and (select origine = 'canale' and stato = 'ok' and aggiornato > now() - interval '1 day' from video where id = 'aaaaaaaaa05') and (select origine = 'consiglio' from video where id = 'sssssssss01'));
update finto set modo = 'finite'; select giro_canali();
select pg_temp.ok('ricerche finite: lo segna', (select errore_youtube = 'finite' from impostazioni));
update finto set modo = 'rete'; select giro_canali();
select pg_temp.ok('YouTube non risponde: lo segna', (select errore_youtube = 'rete' from impostazioni));
update finto set modo = 'ok'; select giro_canali();
select pg_temp.ok('torna a posto da solo', (select errore_youtube is null from impostazioni));
-- Parole chiave e categoria, per capire il tema
select pg_temp.ok('di ogni video si tengono parole chiave e categoria', (select parole_chiave = '{economia,borsa}' and categoria = 27 from video where id = 'sssssssss01') and (select parole_chiave = '{}' and categoria = 27 from video where id = 'aaaaaaaaa04') and (select categoria = 0 from video where id = 'aaaaaaaaa05'));
update video set categoria = null, parole_chiave = null, temi = '{"economia": 100}', modello = 'vecchio' where id in ('sssssssss01', 'aaaaaaaaa04'); update video set categoria = null, stato = 'ok' where id = 'rimossooooo';
set role authenticated; set sala.chi = '00000000-0000-0000-0000-000000000001';
select pg_temp.ok('chiede quelle dei video entrati prima', dettagli_adesso() = 3 and dettagli_adesso() = 0);
-- La cronologia: si chiede, non si salva
create temp table prima as select (select count(*) from video) v, (select count(*) from canali) c;
select pg_temp.ok('i dati dei video per l''analisi', (select jsonb_array_length(d) = 2 and d #>> '{0,titolo}' = 'Titolo zzzzzzzzz01' and d #>> '{1,formato}' = 'short' and (d #>> '{0,durata}')::int = 3723 and d #>> '{0,descrizione}' like 'Ciao%' and d #> '{0,parole_chiave}' is not null from dati_video('{zzzzzzzzz01,aaaaaaaaa03,rimossooooo,corto,"a&key=x,bbb"}') d));
select pg_temp.ok('e quelli dei canali', (select d #>> '{0,nome}' = 'Canale A' and d #>> '{0,logo}' like 'https://%' from dati_canali('{UCaaaaaaaaaaaaaaaaaaaaaa,non-un-canale}') d));
select pg_temp.ok('nessuno da chiedere', dati_video('{}') = '[]' and dati_canali('{x}') = '[]');
select pg_temp.ok('non si salva niente', (select v = (select count(*) from video) and c = (select count(*) from canali) from prima));
reset role; select pg_temp.ok('arrivano, i temi si rifanno e intanto restano quelli di prima, e l''origine non cambia', (select parole_chiave = '{economia,borsa}' and modello = '' and temi = '{"economia": 100}' and origine = 'consiglio' from video where id = 'sssssssss01') and (select origine <> 'consiglio' from video where id = 'aaaaaaaaa04'));
select pg_temp.ok('un video che YouTube non dà più non si richiede ogni volta', (select categoria = 0 from video where id = 'rimossooooo'));
insert into ricerche (tipo, parole) select 'canali', 'x' from generate_series(1, 98);
set role authenticated;
select pg_temp.rifiuta('non supera le 100 ricerche', $$select public.cerca_canali('x')$$, 'youtube: finite');
select pg_temp.rifiuta('nemmeno cercando video', $$select public.cerca_video('x')$$, 'youtube: finite');
set sala.chi = '00000000-0000-0000-0000-000000000002';
select pg_temp.rifiuta('un altro non può usare la chiave', $$select public.trova_canale('@canalea')$$, 'Non è la tua Sala');
select pg_temp.rifiuta('né i dati per l''analisi', $$select public.dati_video('{zzzzzzzzz01}')$$, 'Non è la tua Sala'); select pg_temp.rifiuta('né quelli dei canali', $$select public.dati_canali('{UCaaaaaaaaaaaaaaaaaaaaaa}')$$, 'Non è la tua Sala');
select pg_temp.rifiuta('e nemmeno chiedere i dettagli', $$select public.dettagli_adesso()$$, 'Non è la tua Sala');
reset role; select pg_temp.ok('tre lavori a orario', (select count(*) = 3 from cron.job));
