-- ─── Ricerca dei video in cloud ───
-- Gira dentro il database: nessun server, nessun altro programma. Usa la chiave di YouTube di chi possiede la Sala.
begin;
create extension if not exists http with schema extensions;
create extension if not exists pg_cron;

alter table public.temi add column if not exists cerca_it text, add column if not exists cerca_en text;
alter table public.ricerche add column if not exists lingua text;
alter table public.canali add column if not exists problema text;
alter table public.impostazioni add column if not exists errore_youtube text;   -- chiave, finite, rete; vuoto: tutto bene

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
    insert into public.video as x (id, canale, titolo, descrizione, durata, pubblicato, lingua, formato, capitoli, stato, origine)
      select v ->> 'id', v #>> '{snippet,channelId}', v #>> '{snippet,title}', coalesce(v #>> '{snippet,description}', ''), d, (v #>> '{snippet,publishedAt}')::timestamptz,
        lower(split_part(coalesce(v #>> '{snippet,defaultAudioLanguage}', v #>> '{snippet,defaultLanguage}'), '-', 1)),
        case when v ? 'liveStreamingDetails' then 'diretta'
          when d <= 180 and (v #>> '{player,embedHeight}')::numeric > (v #>> '{player,embedWidth}')::numeric then 'short' else 'video' end,
        public.capitoli_di(coalesce(v #>> '{snippet,description}', '')),
        case when v #>> '{status,embeddable}' = 'false' then 'solo_youtube' else 'ok' end, p_origine
      from pg_temp.arrivi, lateral (select extract(epoch from (v #>> '{contentDetails,duration}')::interval)::int d) q
      on conflict (id) do update set titolo = excluded.titolo, descrizione = excluded.descrizione, durata = excluded.durata, lingua = excluded.lingua,
        formato = excluded.formato, capitoli = excluded.capitoli, stato = excluded.stato, aggiornato = now(),
        temi = case when x.titolo = excluded.titolo then x.temi end,      -- titolo cambiato: da valutare di nuovo
        origine = case when x.origine = 'consiglio' then excluded.origine else x.origine end,
        entrato = case when x.origine = 'consiglio' and excluded.origine <> 'consiglio' then now() else x.entrato end;
    get diagnostics n = row_count; fatti := fatti + n;
  end loop;
  return fatti;
end $$;

-- I video nuovi di un canale. La prima volta entrano gli ultimi 5, poi solo quelli usciti da allora.
create or replace function public.controlla_canale(p_canale text, p_primi boolean default false) returns int
language plpgsql security definer set search_path = '' as $$
declare dati jsonb; nuovi text[];
begin
  dati := public.yt('playlistItems', jsonb_build_object('part', 'contentDetails', 'playlistId', 'UU' || substr(p_canale, 3), 'maxResults', case when p_primi then '5' else '15' end));
  select array_agg(e #>> '{contentDetails,videoId}') into nuovi
    from jsonb_array_elements(dati -> 'items') e, public.canali c
    where c.id = p_canale and (p_primi or (e #>> '{contentDetails,videoPublishedAt}')::timestamptz > c.seguito_dal)
      and not exists (select 1 from public.video v where v.id = e #>> '{contentDetails,videoId}' and v.origine <> 'consiglio');
  update public.canali set problema = case when jsonb_array_length(dati -> 'items') = 0 then 'vuoto' end where id = p_canale;
  return case when nuovi is null then 0 else public.prendi_video(nuovi, 'canale') end;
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
-- Un tema acceso per volta, in una lingua per volta, cominciando da quello cercato meno di recente.
create or replace function public.giro_consigli(p_quante int default 4) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; dati jsonb; nuovi text[]; fatti int := 0; n int; imp public.impostazioni;
begin
  select * into imp from public.impostazioni;
  if not imp.consigli_accesi or not exists (select 1 from vault.secrets where name = 'sala_youtube') then return 0; end if;
  for r in
    select t.id tema, l lingua, case l when 'it' then t.cerca_it else t.cerca_en end parole
    from public.interessi i join public.temi t on t.id = i.tema cross join unnest(imp.lingue_consigli) l
      left join lateral (select max(quando) q from public.ricerche s where s.tema = t.id and s.lingua = l) u on true
    where i.stato = 'acceso' and l in ('it', 'en') and coalesce(u.q, '-infinity') < now() - interval '20 hours'
    order by u.q nulls first, random()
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
  return public.prendi_video(array[p_id], 'singolo') > 0;
end $$;

revoke execute on function public.yt(text, jsonb), public.capitoli_di(text), public.prendi_video(text[], text), public.controlla_canale(text, boolean), public.errore_yt(text),
  public.giro_canali(), public.ricerche_oggi(), public.giro_consigli(int), public.solo_io(), public.canale_in_breve(jsonb),
  public.trova_canale(text), public.cerca_canali(text), public.segui_canale(text), public.aggiungi_video(text) from public, anon, authenticated;
grant execute on function public.trova_canale(text), public.cerca_canali(text), public.segui_canale(text), public.aggiungi_video(text) to authenticated;

select cron.schedule('sala-canali', '7 * * * *', 'select public.giro_canali()');
select cron.schedule('sala-consigli', '22 * * * *', 'select public.giro_consigli()');
select cron.schedule('sala-pulizia', '40 3 * * *', $$select public.pulisci(); delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
commit;
