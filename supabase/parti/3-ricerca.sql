-- ─── Ricerca dei video in cloud ───
-- Gira dentro il database: nessun server, nessun altro programma. Usa la chiave di YouTube di chi possiede la Sala.
begin;
create extension if not exists http with schema extensions;
create extension if not exists pg_cron;

alter table public.temi add column if not exists cerca jsonb not null default '{}', drop column if exists cerca_it, drop column if exists cerca_en;   -- per ogni lingua, con quali parole cercare
alter table public.ricerche add column if not exists lingua text;
alter table public.ricerche drop constraint if exists ricerche_tipo_check, add constraint ricerche_tipo_check check (tipo in ('consigli', 'canali', 'video'));
alter table public.canali add column if not exists problema text, add column if not exists titoli text[];   -- titoli: gli ultimi di un canale non seguito, aiutano a capire di cosa parla
alter table public.impostazioni add column if not exists errore_youtube text;   -- chiave, finite, rete; vuoto: tutto bene

-- Se la chiave è già nella cassaforte, la pagina lo sa.
update public.impostazioni set chiave_youtube_fine = right(k.decrypted_secret, 4) from vault.decrypted_secrets k where k.name = 'sala_youtube' and chiave_youtube_fine is null;

-- Una domanda a YouTube. La chiave viaggia nell'intestazione, non nell'indirizzo.
create or replace function public.yt(p_cosa text, p_dati jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare chiave text; stato int; testo text; motivo text;
begin
  select decrypted_secret into chiave from vault.decrypted_secrets where name = 'sala_youtube';
  if chiave is null then raise exception 'youtube: chiave'; end if;
  begin
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '6000');
    select r.status, r.content into stato, testo from extensions.http(('GET',
      'https://www.googleapis.com/youtube/v3/' || p_cosa || '?' || extensions.urlencode(p_dati),
      array[extensions.http_header('X-Goog-Api-Key', chiave)], null, null)::extensions.http_request) r;
  exception when others then raise exception 'youtube: rete';
  end;
  if stato = 200 then return testo::jsonb; end if;
  if stato = 404 then return '{"items": []}'; end if;
  begin motivo := testo::jsonb #>> '{error,errors,0,reason}'; exception when others then motivo := null; end;
  if motivo in ('quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded', 'userRateLimitExceeded') or stato = 429 then raise exception 'youtube: finite'; end if;
  if stato in (400, 401, 403) then raise exception 'youtube: chiave'; end if;
  raise exception 'youtube: rete';
end $$;

-- I capitoli scritti dall'autore: almeno tre righe con un minuto, la prima a 0:00.
create or replace function public.capitoli_di(p_testo text) returns jsonb
language sql immutable set search_path = '' as $$
  with r as (
    select n, regexp_match(riga, '^\W*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\W+(.+)$') m
    from regexp_split_to_table(p_testo, E'\r?\n') with ordinality x(riga, n)
  ), c as (
    select n, coalesce(m[1], '0')::int * 3600 + m[2]::int * 60 + m[3]::int s, btrim(m[4]) t from r where m is not null
  )
  select case when count(*) >= 3 and min(s) = 0 then jsonb_agg(jsonb_build_array(s, t) order by s, n) else '[]'::jsonb end from c
$$;

-- Spesso YouTube non dice in che lingua è un video: si capisce dalle paroline di titolo e descrizione. Vuoto: troppo poco testo per dirlo.
create or replace function public.lingua_di(p_testo text) returns text
language sql immutable set search_path = '' as $$
  with t as (select regexp_replace(lower(left(p_testo, 3000)), '(https?://|www\.|[@#])\S+', ' ', 'g') x),
  p as (select w from t, regexp_split_to_table(x, '[^[:alpha:]]+') w where w <> ''),
  l(lingua, parole) as (values
    ('it', '{il,gli,che,di,è,per,non,sono,della,del,nel,nella,delle,dei,con,questo,questa,più,anche,come,perché,ecco,alla,al,dal,sul,ci,si,le,la,i,un,una,in,su,da,lo,se,o,e,a,ed,mi,tutti}'::text[]),
    ('en', '{the,and,of,to,is,in,you,for,this,that,with,are,on,it,we,your,how,why,what,from,my,was,have,about,a,i,me,at,be,do}'),
    ('es', '{el,los,las,y,de,que,es,por,para,con,en,del,una,este,esta,más,como,cómo,su,al,lo,qué,sus,muy,la,un,a,o,se,no,me,sobre}'),
    ('fr', '{le,les,des,et,est,pour,dans,que,qui,une,du,sur,vous,nous,avec,ce,cette,pas,plus,au,aux,comment,je,en,la,a,se,me,son,tout,mais}'),
    ('de', '{der,die,das,und,ist,nicht,ein,eine,mit,für,auf,von,zu,den,im,wir,ich,wie,auch,dem,des,sich,warum,hier,in,so,an}'),
    ('pt', '{o,os,as,e,de,que,é,para,com,do,da,não,uma,um,em,no,na,dos,das,mais,você,por,seu,como,a,se,ao,sobre,isso,me}'),
    ('nl', '{de,het,een,en,van,is,niet,voor,met,op,zijn,dat,wij,ook,hoe,deze,naar,aan,bij,ik,in,te,om,je,of}'),
    ('pl', '{i,w,z,na,się,nie,jest,do,to,że,jak,dla,od,co,czy,po,przez,oraz,tym,ale,o,a,za,ma}'),
    ('ro', '{și,în,de,la,cu,pe,nu,este,un,o,pentru,din,care,mai,sunt,ce,să,cum,ale,lui,a,la,se,am}'),
    ('tr', '{ve,bir,bu,için,ile,da,de,ne,çok,daha,nasıl,en,gibi,olan,var,mi,ben,sizin,kadar,sonra}'),
    ('id', '{yang,dan,di,ini,itu,untuk,dengan,dari,ke,tidak,ada,pada,adalah,saya,kami,bisa,akan,cara,juga,kita}')),
  -- Solo le parole di quella lingua contano intere: quelle di più lingue si dividono.
  peso as (select w, 1.0 / count(*) q from l, unnest(parole) w group by w),
  voti as (select l.lingua, sum(peso.q) v from l, unnest(l.parole) u join p on p.w = u join peso on peso.w = u group by 1),
  primi as (select lingua, v, lead(v, 1, 0) over (order by v desc, lingua) dopo from voti order by v desc, lingua limit 1)
  select case when p_testo ~ '[가-힣]{2}' then 'ko' when p_testo ~ '[ぁ-ゖァ-ヺ]{2}' then 'ja' when p_testo ~ '[а-я]{2}' and p_testo ~* '[ыэё]|\m(что|это|как|для|или)\M' and p_testo !~* '[іїєґў]' then 'ru'
    when (select length(regexp_replace(x, '[^[:alpha:]]', '', 'g')) > 8 and length(regexp_replace(x, '[^[:alpha:]]|[a-zà-ɏ]', '', 'g')) * 2 > length(regexp_replace(x, '[^[:alpha:]]', '', 'g')) from t) then 'altra'
    else (select lingua from primi where v >= 2 and v >= dopo * 1.5) end
$$;

-- Durata e formato, da come li racconta YouTube. Uno Short è verticale e dura al massimo tre minuti.
create or replace function public.durata_di(v jsonb) returns int language sql immutable set search_path = '' as
$$ select extract(epoch from (v #>> '{contentDetails,duration}')::interval)::int $$;
create or replace function public.formato_di(v jsonb) returns text language sql immutable set search_path = '' as $$
  select case when v ? 'liveStreamingDetails' then 'diretta'
    when public.durata_di(v) <= 180 and (v #>> '{player,embedHeight}')::numeric > (v #>> '{player,embedWidth}')::numeric then 'short' else 'video' end
$$;

-- Legge i dettagli dei video e li salva. Dirette in corso e anteprime aspettano di essere finite.
create or replace function public.prendi_video(p_id text[], p_origine text) returns int
language plpgsql security definer set search_path = '' as $$
declare gruppo text[]; dati jsonb; fatti int := 0; n int; i int;
begin
  for i in 0..(coalesce(array_length(p_id, 1), 0) - 1) / 50 loop
    gruppo := p_id[i * 50 + 1 : i * 50 + 50];
    exit when coalesce(array_length(gruppo, 1), 0) = 0;
    dati := public.yt('videos', jsonb_build_object('part', 'snippet,contentDetails,status,player,liveStreamingDetails', 'id', array_to_string(gruppo, ','), 'maxHeight', '720', 'maxResults', '50'));
    create temp table if not exists arrivi (v jsonb) on commit drop;
    truncate pg_temp.arrivi;
    insert into pg_temp.arrivi select value from jsonb_array_elements(dati -> 'items') where coalesce(value #>> '{snippet,liveBroadcastContent}', 'none') = 'none';
    insert into public.canali (id, nome) select distinct on (1) v #>> '{snippet,channelId}', v #>> '{snippet,channelTitle}' from pg_temp.arrivi
      on conflict (id) do nothing;
    insert into public.video as x (id, canale, titolo, descrizione, durata, pubblicato, lingua, formato, capitoli, stato, origine, parole_chiave, categoria)
      select v ->> 'id', v #>> '{snippet,channelId}', v #>> '{snippet,title}', coalesce(v #>> '{snippet,description}', ''), d, (v #>> '{snippet,publishedAt}')::timestamptz,
        coalesce(nullif(nullif(lower(split_part(coalesce(v #>> '{snippet,defaultAudioLanguage}', v #>> '{snippet,defaultLanguage}'), '-', 1)), 'zxx'), 'und'),
          public.lingua_di(concat_ws(E'\n', v #>> '{snippet,title}', v #>> '{snippet,description}'))),
        public.formato_di(v),
        public.capitoli_di(coalesce(v #>> '{snippet,description}', '')),
        case when v #>> '{status,embeddable}' = 'false' then 'solo_youtube' else 'ok' end, p_origine,
        array(select jsonb_array_elements_text(v #> '{snippet,tags}')), coalesce((v #>> '{snippet,categoryId}')::smallint, 0)
      from pg_temp.arrivi, lateral (select public.durata_di(v) d) q
      on conflict (id) do update set titolo = excluded.titolo, descrizione = excluded.descrizione, durata = excluded.durata, lingua = excluded.lingua,
        formato = excluded.formato, capitoli = excluded.capitoli, stato = excluded.stato, parole_chiave = excluded.parole_chiave, categoria = excluded.categoria, aggiornato = now(),
        temi = case when x.titolo = excluded.titolo then x.temi end,      -- titolo cambiato: da valutare di nuovo
        modello = case when x.categoria is null then '' else x.modello end,      -- categoria appena arrivata: anche, ma intanto valgono i temi di prima
        origine = case when x.origine = 'consiglio' then excluded.origine else x.origine end,
        entrato = case when x.origine = 'consiglio' and excluded.origine <> 'consiglio' then now() else x.entrato end;
    get diagnostics n = row_count; fatti := fatti + n;
  end loop;
  return fatti;
end $$;

-- Le regole di ingresso: quelle per tutti i canali e quelle del canale. Quello che YouTube non dice, come a volte la lingua, non tiene fuori nessuno.
create or replace function public.parole_di(p text) returns text language sql immutable set search_path = '' as
$$ select btrim(regexp_replace(translate(lower(p), 'àáâäèéêëìíîïòóôöùúûüçñ', 'aaaaeeeeiiiioooouuuucn'), '[^a-z0-9]+', ' ', 'g')) $$;

drop function if exists public.passa(text);
create or replace function public.fermato_da(p_video text) returns text
language sql stable security definer set search_path = '' as $$
  with r as (   -- ogni regola che dice qualcosa. Quello che non si sa del video non lo tiene fuori: vale come sì
    select coalesce(f.canale, '') di, f.gruppo, f.lega, f.tra, f.campo, coalesce(case f.campo
        when 'titolo' then t.si = (f.verso = 'si')
        when 'durata' then case f.verso when 'piu' then v.durata > d.minuti * 60 else v.durata < d.minuti * 60 end
        when 'lingua' then (v.lingua = f.valore) = (f.verso = 'si')
        when 'formato' then (v.formato = f.valore) = (f.verso = 'si')
        when 'interesse' then case when m.massimo >= 30 then (m.scelti >= f.quota) = (f.verso = 'si') end end, true) si
    from public.video v join public.filtri f on f.canale is null or f.canale = v.canale
      -- Una parola corta (AI) vale solo intera, una lunga anche come inizio (stampa, stampante).
      left join lateral (select count(*) n, coalesce(bool_or(strpos(' ' || public.parole_di(v.titolo) || ' ', ' ' || p || case when length(p) <= 3 then ' ' else '' end) > 0), false) si
        from (select public.parole_di(x) p from unnest(string_to_array(f.valore, ',')) x) q where p <> '') t on f.campo = 'titolo'
      left join lateral (select case when f.valore ~ '^[1-9][0-9]{0,3}$' then f.valore::int end minuti) d on f.campo = 'durata'
      -- Sotto il 30% la Sala non sa di cosa parla.
      left join lateral (select max(e.value::int) massimo, coalesce(sum(e.value::int) filter (where e.key = any (string_to_array(f.valore, ','))), 0) scelti from jsonb_each_text(v.temi) e) m on f.campo = 'interesse'
    where v.id = p_video and case f.campo when 'titolo' then t.n > 0 when 'durata' then d.minuti is not null else f.valore <> '' end),
  g as (select di, gruppo, min(tra) tra, case min(lega) when 'o' then bool_or(si) else bool_and(si) end si from r group by di, gruppo),
  i as (select di, case min(tra) when 'o' then bool_or(si) else bool_and(si) end si from g group by di)   -- quelle per tutti i canali, e quelle del canale: devono passare tutte e due
  select case count(distinct r.campo) when 0 then null when 1 then min(r.campo) else 'regole' end
    from r join g using (di, gruppo) join i using (di) where not i.si and not g.si and not r.si
$$;
-- Lo stesso per tanti video, quando la pagina ne ha calcolato i temi: { id: perché }. Chi passa non c'è.
create or replace function public.fermati_da(p_video text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.solo_io();
  return (select coalesce(jsonb_object_agg(id, f), '{}') from (select x.id, public.fermato_da(x.id) f from public.video x where x.id = any (p_video)) y where f is not null);
end $$;

-- I video nuovi di un canale. La prima volta entrano gli ultimi 5 che passano le regole, poi solo quelli usciti da allora.
-- Chi resta fuori si segna come tolto, col perché, così non lo si richiede ogni ora e lo si può far entrare a mano.
create or replace function public.controlla_canale(p_canale text, p_primi boolean default false) returns int
language plpgsql security definer set search_path = '' as $$
declare dati jsonb; nuovi text[]; v text; f text; c public.canali; entrati int := 0; aspetta boolean;
begin
  select * into c from public.canali where id = p_canale;
  dati := public.yt('playlistItems', jsonb_build_object('part', 'contentDetails', 'playlistId', 'UU' || substr(p_canale, 3), 'maxResults', case when p_primi then '25' else '15' end));
  select array_agg(e #>> '{contentDetails,videoId}') into nuovi from jsonb_array_elements(dati -> 'items') e
    where (p_primi or (e #>> '{contentDetails,videoPublishedAt}')::timestamptz > c.seguito_dal)
      and not exists (select 1 from public.video x where x.id = e #>> '{contentDetails,videoId}' and x.origine <> 'consiglio');
  update public.canali set problema = case when jsonb_array_length(dati -> 'items') = 0 then 'vuoto' end where id = p_canale;
  if nuovi is null then return 0; end if;
  -- Per decidere servono i temi, che calcola la pagina.
  aspetta := (c.quanti > 0 and not p_primi) or exists (select 1 from public.filtri x where x.campo = 'interesse' and x.valore <> '' and (x.canale is null or x.canale = p_canale));
  perform public.prendi_video(nuovi, 'canale');
  for v in select x.id from public.video x where x.id = any (nuovi) and not x.tolto order by case when p_primi then -1 else 1 end * extract(epoch from x.pubblicato) loop
    f := public.fermato_da(v);
    if f is null and aspetta then update public.video set tolto = true, fuori = case when p_primi then 'primi' else 'attesa' end where id = v;
    elsif f is null and (not p_primi or entrati < 5) then entrati := entrati + 1;
    elsif p_primi then delete from public.video x where x.id = v and not exists (select 1 from public.visioni s where s.video = v) and not exists (select 1 from public.playlist_video p where p.video = v);
    else update public.video set tolto = true, fuori = f where id = v; end if;
  end loop;
  return entrati;
end $$;

create or replace function public.errore_yt(p_testo text) returns void
language sql security definer set search_path = '' as
$$ update public.impostazioni set errore_youtube = case when p_testo like 'youtube: %' then substr(p_testo, 10) when p_testo is not null then 'rete' end where unico $$;

-- Ogni ora: canali seguiti, più i video salvati da rinfrescare (YouTube chiede di non tenere dati più vecchi di 30 giorni).
create or replace function public.giro_canali() returns int
language plpgsql security definer set search_path = '' as $$
declare c text; fatti int := 0; vecchi text[]; guai int := 0;
begin
  if not exists (select 1 from vault.secrets where name = 'sala_youtube') then return 0; end if;
  for c in select id from public.canali where seguito and attivo loop
    begin fatti := fatti + public.controlla_canale(c);
    exception when others then
      perform public.errore_yt(sqlerrm);
      guai := guai + 1;
      if guai = 3 or sqlerrm in ('youtube: finite', 'youtube: chiave') then return fatti; end if;
    end;
  end loop;
  if guai > 0 then return fatti; end if;   -- l'errore resta scritto finché un giro non va tutto bene
  select array_agg(id) into vecchi from (select id from public.video where aggiornato < now() - interval '25 days' and stato <> 'rimosso' order by aggiornato limit 50) v;
  begin
    if vecchi is not null then
      perform public.prendi_video(vecchi, 'consiglio');
      update public.video set stato = 'rimosso', aggiornato = now() where id = any (vecchi) and aggiornato < now() - interval '25 days';
    end if;
    perform public.errore_yt(null);
    update public.impostazioni set ultimo_controllo = now() where unico;
  exception when others then perform public.errore_yt(sqlerrm);
  end;
  return fatti;
end $$;

-- Le ricerche fatte oggi, contate come le conta Google: il giorno cambia a mezzanotte della California.
create or replace function public.ricerche_oggi() returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.ricerche where quando >= date_trunc('day', now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles'
$$;

-- Ogni ora fino a 4 ricerche, 20 al giorno: il resto delle 100 è per cercare i canali.
-- Un tema acceso per volta, in una lingua per volta, cominciando da quello cercato meno di recente. Un tema o una lingua appena scelti passano davanti.
create or replace function public.giro_consigli(p_quante int default 4) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; dati jsonb; nuovi text[]; fatti int := 0; n int; imp public.impostazioni;
begin
  select * into imp from public.impostazioni;
  if not imp.consigli_accesi or not exists (select 1 from vault.secrets where name = 'sala_youtube') then return 0; end if;
  for r in
    select t.id tema, l lingua, t.cerca ->> l parole
    from public.interessi i join public.temi t on t.id = i.tema cross join unnest(imp.lingue_consigli) l
      left join lateral (select max(quando) q from public.ricerche s where s.tema = t.id and s.lingua = l) u on true
    where i.stato = 'acceso' and t.cerca ? l and coalesce(u.q, '-infinity') < now() - interval '20 hours'
    -- Prima ciò che non si è mai cercato, poi chi aspetta da più tempo: per un interesse che pesa il doppio, l'attesa conta il doppio.
    order by u.q is not null, extract(epoch from now() - u.q) * case i.peso when 'molto' then 2 when 'poco' then 0.5 else 1 end desc,
      least((select count(*) from public.ricerche s where s.tema = t.id), (select count(*) from public.ricerche s where s.lingua = l)), random()
    limit least(p_quante, 20 - (select count(*) from public.ricerche where tipo = 'consigli' and quando > now() - interval '24 hours'), 90 - public.ricerche_oggi())
  loop
    begin
      dati := public.yt('search', jsonb_build_object('part', 'snippet', 'type', 'video', 'q', r.parole, 'maxResults', '15', 'order', 'relevance', 'videoEmbeddable', 'true',
        'relevanceLanguage', r.lingua, 'publishedAfter', to_char((now() - interval '7 days') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')));
      select array_agg(distinct e #>> '{id,videoId}') into nuovi from jsonb_array_elements(dati -> 'items') e
        where not exists (select 1 from public.video v where v.id = e #>> '{id,videoId}')
          and not exists (select 1 from public.canali c where c.seguito and c.id = e #>> '{snippet,channelId}');
      n := case when nuovi is null then 0 else public.prendi_video(nuovi, 'consiglio') end;
      insert into public.ricerche (tipo, tema, lingua, parole, trovati) values ('consigli', r.tema, r.lingua, r.parole, n);
      fatti := fatti + n;
    exception when others then perform public.errore_yt(sqlerrm); return fatti;
    end;
  end loop;
  return fatti;
end $$;

-- Gli ultimi titoli dei canali non seguiti: dicono di cosa parla il canale anche quando il video è ambiguo.
create or replace function public.titoli_mancanti(p_quanti int default 20) returns int
language plpgsql security definer set search_path = '' as $$
declare c text; fatti int := 0; t text[];
begin
  for c in select k.id from public.canali k where not k.seguito and k.titoli is null
      and exists (select 1 from public.video v where v.canale = k.id and v.origine <> 'canale' and v.temi is null) limit p_quanti loop
    select array_agg(e #>> '{snippet,title}') into t from jsonb_array_elements(
      public.yt('playlistItems', jsonb_build_object('part', 'snippet', 'playlistId', 'UU' || substr(c, 3), 'maxResults', '6')) -> 'items') e;
    update public.canali set titoli = coalesce(t, '{}') where id = c;
    fatti := fatti + 1;
  end loop;
  return fatti;
exception when others then perform public.errore_yt(sqlerrm); return 0;
end $$;

-- ─── Quello che chiede la pagina ───
create or replace function public.solo_io() returns void language plpgsql stable set search_path = '' as
$$ begin if not public.e_mia() then raise exception 'Non è la tua Sala'; end if; end $$;

create or replace function public.canale_in_breve(p jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', p ->> 'id', 'nome', p #>> '{snippet,title}', 'indirizzo', p #>> '{snippet,customUrl}',
    'logo', p #>> '{snippet,thumbnails,default,url}', 'iscritti', (p #>> '{statistics,subscriberCount}')::bigint)
$$;

-- Da un link, da @nome o dall'identificativo. Vuoto: non porta a nessun canale. Non salva niente.
create or replace function public.trova_canale(p_testo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uc text := substring(p_testo from 'UC[A-Za-z0-9_-]{22}'); nome text := substring(p_testo from '@[^/?#[:space:]]+');
begin
  perform public.solo_io();
  if uc is null and nome is null then return null; end if;
  return (select public.canale_in_breve(e) from jsonb_array_elements(coalesce(public.yt('channels', jsonb_build_object('part', 'snippet,statistics') ||
    case when uc is not null then jsonb_build_object('id', uc) else jsonb_build_object('forHandle', nome) end) -> 'items', '[]')) e limit 1);
end $$;

create or replace function public.cerca_canali(p_parole text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare trovati text;
begin
  perform public.solo_io();
  if public.ricerche_oggi() >= 98 then raise exception 'youtube: finite'; end if;
  insert into public.ricerche (tipo, parole) values ('canali', p_parole);
  select string_agg(e #>> '{id,channelId}', ',') into trovati from jsonb_array_elements(public.yt('search', jsonb_build_object('part', 'id', 'type', 'channel', 'q', p_parole, 'maxResults', '20')) -> 'items') e;
  if trovati is null then return '[]'; end if;
  return (select coalesce(jsonb_agg(public.canale_in_breve(e) order by (e #>> '{statistics,subscriberCount}')::bigint desc nulls last), '[]')
    from jsonb_array_elements(public.yt('channels', jsonb_build_object('part', 'snippet,statistics', 'id', trovati, 'maxResults', '50')) -> 'items') e);
end $$;

-- I video che ci sono su YouTube, nell'ordine in cui li dà YouTube. Non salva niente: entrano nella Sala solo con aggiungi_video.
-- Fuori le dirette in corso, e gli Short se la regola di tutti i canali non li vuole in nessun caso.
create or replace function public.cerca_video(p_parole text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare trovati text[];
begin
  perform public.solo_io();
  if public.ricerche_oggi() >= 98 then raise exception 'youtube: finite'; end if;
  insert into public.ricerche (tipo, parole) values ('video', p_parole);
  select array_agg(e #>> '{id,videoId}' order by n) into trovati from jsonb_array_elements(public.yt('search', jsonb_build_object('part', 'id', 'type', 'video', 'q', p_parole, 'maxResults', '30', 'videoEmbeddable', 'true')) -> 'items') with ordinality x(e, n);
  if trovati is null then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', v ->> 'id', 'titolo', v #>> '{snippet,title}', 'canale', v #>> '{snippet,channelId}', 'nome', v #>> '{snippet,channelTitle}',
      'pubblicato', v #>> '{snippet,publishedAt}', 'durata', public.durata_di(v), 'formato', public.formato_di(v)) order by array_position(trovati, v ->> 'id')), '[]')
    from jsonb_array_elements(public.yt('videos', jsonb_build_object('part', 'snippet,contentDetails,status,player,liveStreamingDetails', 'id', array_to_string(trovati, ','), 'maxHeight', '720', 'maxResults', '50')) -> 'items') v
    where coalesce(v #>> '{snippet,liveBroadcastContent}', 'none') = 'none' and coalesce(v #>> '{status,embeddable}', 'true') = 'true'
      and not (public.formato_di(v) = 'short' and exists (select 1 from public.filtri f where f.canale is null and f.campo = 'formato' and f.valore = 'short' and f.verso = 'no'
        and not exists (select 1 from public.filtri a where a.canale is null and a.id <> f.id and case when a.gruppo = f.gruppo then f.lega else f.tra end = 'o'))));
end $$;

create or replace function public.segui_canale(p_id text) returns int
language plpgsql security definer set search_path = '' as $$
declare c jsonb := public.trova_canale(p_id);
begin
  if c is null then raise exception 'Canale non trovato'; end if;
  insert into public.canali (id, nome, indirizzo, logo, iscritti, seguito, seguito_dal)
    values (c ->> 'id', c ->> 'nome', c ->> 'indirizzo', c ->> 'logo', (c ->> 'iscritti')::bigint, true, now())
    on conflict (id) do update set nome = excluded.nome, indirizzo = excluded.indirizzo, logo = excluded.logo, iscritti = excluded.iscritti,
      seguito = true, attivo = true, seguito_dal = case when public.canali.seguito then public.canali.seguito_dal else now() end, aggiornato = now();
  return public.controlla_canale(c ->> 'id', true);
end $$;

-- Un video singolo dal link. Falso: rimosso, privato o non ancora uscito.
create or replace function public.aggiungi_video(p_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.solo_io();
  if public.prendi_video(array[p_id], 'singolo') = 0 then return false; end if;
  update public.video set tolto = false, fuori = null, archivio = null, entrato = now(), origine = case when origine = 'consiglio' or fuori is not null then 'singolo' else origine end where id = p_id;   -- chiesto a mano: torna in cima
  return true;
end $$;

-- La pagina la chiama quando si accende un interesse, per non aspettare il giro dell'ora dopo. Una ricerca per volta: Supabase ferma ciò che dura più di 8 secondi.
create or replace function public.cerca_adesso() returns int
language plpgsql security definer set search_path = '' as $$
begin
  perform public.solo_io();
  return public.giro_consigli(1);
end $$;
create or replace function public.titoli_adesso() returns int
language plpgsql security definer set search_path = '' as $$
begin
  perform public.solo_io();
  return public.titoli_mancanti(10);
end $$;
-- Parole chiave e categoria dei video entrati prima che la Sala le chiedesse, 50 per volta. Zero: non ne manca nessuno, o YouTube non risponde.
create or replace function public.dettagli_adesso() returns int
language plpgsql security definer set search_path = '' as $$
declare chi text[];
begin
  perform public.solo_io();
  select array_agg(id) into chi from (select id from public.video where categoria is null and stato <> 'rimosso' order by entrato desc limit 50) v;
  if chi is null then return 0; end if;
  perform public.prendi_video(chi, 'consiglio');
  update public.video set categoria = 0 where id = any (chi) and categoria is null;   -- YouTube non lo dà più: non lo si richiede ogni volta
  return array_length(chi, 1);
exception when others then
  if sqlerrm like 'youtube: %' then perform public.errore_yt(sqlerrm); return 0; end if;
  raise;
end $$;

-- Per l'analisi della cronologia: che cosa dice YouTube di questi video e di questi canali, 50 per volta. Non salva niente: la cronologia resta nel browser.
-- Della descrizione solo le righe senza link e contatti, che non dicono di cosa parla.
create or replace function public.dati_video(p_id text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare chi text;
begin
  perform public.solo_io();
  select string_agg(x, ',') into chi from unnest(p_id[1:50]) x where x ~ '^[A-Za-z0-9_-]{11}$';
  if chi is null then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', v ->> 'id', 'titolo', v #>> '{snippet,title}', 'canale', v #>> '{snippet,channelId}', 'nome', v #>> '{snippet,channelTitle}',
      'descrizione', (select left(string_agg(r, E'\n' order by n), 700) from unnest(string_to_array(left(v #>> '{snippet,description}', 5000), E'\n')) with ordinality d(r, n) where r !~ 'http|@'),
      'parole_chiave', coalesce(v #> '{snippet,tags}', '[]'), 'categoria', coalesce((v #>> '{snippet,categoryId}')::int, 0), 'durata', public.durata_di(v), 'formato', public.formato_di(v))), '[]')
    from jsonb_array_elements(public.yt('videos', jsonb_build_object('part', 'snippet,contentDetails,player,liveStreamingDetails', 'id', chi, 'maxHeight', '720', 'maxResults', '50')) -> 'items') v);
end $$;
create or replace function public.dati_canali(p_id text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare chi text;
begin
  perform public.solo_io();
  select string_agg(x, ',') into chi from unnest(p_id[1:50]) x where x ~ '^UC[A-Za-z0-9_-]{22}$';
  if chi is null then return '[]'; end if;
  return (select coalesce(jsonb_agg(public.canale_in_breve(e)), '[]') from jsonb_array_elements(coalesce(public.yt('channels', jsonb_build_object('part', 'snippet,statistics', 'id', chi, 'maxResults', '50')) -> 'items', '[]')) e);
end $$;

revoke execute on function public.dati_video(text[]), public.dati_canali(text[]), public.yt(text, jsonb), public.durata_di(jsonb), public.formato_di(jsonb), public.capitoli_di(text), public.lingua_di(text), public.prendi_video(text[], text), public.controlla_canale(text, boolean), public.errore_yt(text),
  public.giro_canali(), public.ricerche_oggi(), public.giro_consigli(int), public.solo_io(), public.canale_in_breve(jsonb),
  public.parole_di(text), public.fermato_da(text), public.fermati_da(text[]), public.titoli_mancanti(int), public.cerca_adesso(), public.titoli_adesso(), public.dettagli_adesso(),
  public.trova_canale(text), public.cerca_canali(text), public.cerca_video(text), public.segui_canale(text), public.aggiungi_video(text) from public, anon, authenticated;
grant execute on function public.fermati_da(text[]), public.trova_canale(text), public.cerca_canali(text), public.cerca_video(text), public.segui_canale(text), public.aggiungi_video(text), public.cerca_adesso(), public.titoli_adesso(), public.dettagli_adesso(), public.dati_video(text[]), public.dati_canali(text[]) to authenticated;

select cron.schedule('sala-canali', '7 * * * *', 'select public.giro_canali()');
select cron.schedule('sala-consigli', '22 * * * *', 'select public.giro_consigli(); select public.titoli_mancanti(60)');
select cron.schedule('sala-pulizia', '40 3 * * *', $$select public.pulisci(); delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
commit;
