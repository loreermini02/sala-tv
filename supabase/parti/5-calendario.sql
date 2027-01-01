-- ─── Google Calendar, facoltativo: un evento per ogni sessione ───
-- Il collegamento è uno script nell'account Google di chi usa la Sala. Gli eventi partono dal database, quindi anche a Sala chiusa.
begin;
create table if not exists public.calendario (
  unico boolean primary key default true check (unico),
  acceso boolean not null default false,
  url text,                                   -- lo script, pubblicato come app web
  parola text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),   -- lo script risponde solo a chi la sa
  calendario text, nome text, tinta text,     -- dove si scrive
  pausa int not null default 5 check (pausa between 5 and 60),      -- minuti di pausa che non interrompono una sessione
  minimo int not null default 5 check (minimo between 5 and 60),    -- minuti guardati sotto i quali non si scrive
  titoli boolean not null default true,
  dal timestamptz not null default now(),     -- da quando si scrive
  ko text, ko_dal timestamptz                 -- cosa non va, e da quando
);
insert into public.calendario default values on conflict do nothing;
create table if not exists public.eventi (
  id uuid primary key default gen_random_uuid(),
  inizio timestamptz not null, fine timestamptz not null,
  secondi int not null,
  calendario text,                            -- dove è stato scritto; vuoto finché non c'è
  da_mandare boolean not null default true
);
create index if not exists eventi_fine on public.eventi (fine desc);

-- Le sessioni finite diventano eventi. Se arrivano secondi in ritardo l'evento si allunga, non se ne fa un altro.
create or replace function public.prepara_eventi() returns void
language plpgsql security definer set search_path = '' as $$
declare k public.calendario; s record; e public.eventi;
begin
  select * into k from public.calendario;
  if not coalesce(k.acceso, false) then return; end if;
  for s in
    with p as (select inizio, fine, secondi, coalesce(inizio - max(fine) over (order by inizio, id rows between unbounded preceding and 1 preceding) > make_interval(mins => k.pausa), true) nuova
        from public.pezzi where fine > greatest(k.dal, now() - interval '3 days')),
      q as (select *, count(*) filter (where nuova) over (order by inizio, fine rows unbounded preceding) n from p)
    select min(inizio) inizio, max(fine) fine, sum(secondi)::int secondi from q group by n
      having max(fine) < now() - make_interval(mins => k.pausa) and sum(secondi) >= k.minimo * 60 order by 1
  loop
    select * into e from public.eventi where inizio <= s.fine and fine >= s.inizio order by inizio limit 1;
    if not found then insert into public.eventi (inizio, fine, secondi) values (s.inizio, s.fine, s.secondi);
    elsif s.inizio < e.inizio or s.fine > e.fine then
      update public.eventi set inizio = least(e.inizio, s.inizio), fine = greatest(e.fine, s.fine), secondi = greatest(e.secondi, s.secondi), da_mandare = true where id = e.id;
    end if;
  end loop;
end $$;

-- Una domanda allo script. Google risponde con un rinvio, che "http" segue da solo.
create or replace function public.google(p_url text, p_dati jsonb, p_attesa int default 7000) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare stato int; testo text; r jsonb;
begin
  if p_url is null or p_url !~ '^https://script\.google\.com/[A-Za-z0-9_./-]+/exec$' then raise exception 'google: indirizzo'; end if;
  begin
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', p_attesa::text);
    select x.status, x.content into stato, testo from extensions.http(('POST', p_url, null, 'application/json',
      (p_dati || jsonb_build_object('parola', (select parola from public.calendario)))::text)::extensions.http_request) x;
  exception when others then raise exception 'google: rete';
  end;
  begin r := testo::jsonb; exception when others then r := null; end;
  if stato = 200 and jsonb_typeof(r) = 'object' then
    if r ? 'errore' then raise exception 'google: %', case when r ->> 'errore' = 'parola' then 'parola' else 'script' end; end if;
    return r;
  end if;
  if stato in (401, 403) or testo ~ 'accounts\.google\.com|ServiceLogin' then raise exception 'google: accesso'; end if;
  if stato = 404 then raise exception 'google: indirizzo'; end if;
  if stato >= 500 or stato = 429 then raise exception 'google: rete'; end if;
  raise exception 'google: script';
end $$;

create or replace function public.manda_eventi() returns void
language plpgsql security definer set search_path = '' as $$
declare k public.calendario; l jsonb; r jsonb; x jsonb; no text;
begin
  select * into k from public.calendario;
  if not coalesce(k.acceso, false) or k.calendario is null then return; end if;
  select jsonb_agg(jsonb_build_object('id', e.id, 'calendario', coalesce(e.calendario, k.calendario), 'da', floor(extract(epoch from e.inizio) * 1000), 'a', floor(extract(epoch from e.fine) * 1000),
      'titolo', 'Sala: ' || case when m < 60 then m || case when m = 1 then ' minuto' else ' minuti' end else m / 60 || ' h' || case when m % 60 > 0 then ' ' || m % 60 || ' min' else '' end end || ' di video',
      'testo', case when k.titoli then coalesce((select string_agg(t.titolo, E'\n' order by t.prima) from (select v.titolo, min(p.inizio) prima from public.pezzi p join public.video v on v.id = p.video where p.inizio < e.fine and p.fine > e.inizio group by v.id, v.titolo order by 2 limit 40) t), '') else '' end)
      order by e.inizio) into l
    from (select *, greatest(1, round(secondi / 60.0))::int m from public.eventi where da_mandare order by inizio limit 20) e;
  if l is null then return; end if;
  begin
    r := public.google(k.url, jsonb_build_object('cosa', 'scrivi', 'eventi', l), 25000);
    for x in select * from jsonb_array_elements(r -> 'eventi') loop
      -- Un evento già scritto, in un calendario che non c'è più, si lascia stare.
      if x ->> 'esito' = 'fatto' then update public.eventi set da_mandare = false, calendario = coalesce(calendario, k.calendario) where id = (x ->> 'id')::uuid;
      elsif exists (select 1 from public.eventi where id = (x ->> 'id')::uuid and calendario is not null) then update public.eventi set da_mandare = false where id = (x ->> 'id')::uuid;
      else no := 'calendario'; end if;
    end loop;
  exception when others then no := coalesce(substring(sqlerrm from '^google: (\w+)$'), 'script');
  end;
  update public.calendario set ko = no, ko_dal = case when no is not null then coalesce(ko_dal, now()) end;
end $$;
-- Ogni cinque minuti. Se un giro dura più del previsto, quello dopo non parte.
create or replace function public.giro_calendario() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not pg_try_advisory_xact_lock(5201) then return; end if;
  perform public.prepara_eventi(); perform public.manda_eventi();
end $$;

-- ─── Dalla pagina Statistiche ───
create or replace function public.calendario_sala() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.solo_io();
  return (select to_jsonb(k) - 'unico' - 'url' - 'dal' || jsonb_build_object('collegato', k.url is not null and k.calendario is not null,
    'attesa', (select count(*) from public.eventi where da_mandare), 'ultimo', (select jsonb_build_object('da', inizio, 'a', fine) from public.eventi where not da_mandare order by fine desc limit 1)) from public.calendario k);
end $$;
-- I calendari tra cui scegliere. Senza indirizzo si usa lo script già collegato.
create or replace function public.prova_calendario(p_url text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.solo_io();
  return public.google(coalesce(btrim(p_url), (select url from public.calendario)), '{"cosa": "calendari"}') -> 'calendari';
end $$;
-- Da qui si scrive sul calendario scelto. Senza p_id lo script ne crea uno, "Sala", o ritrova quello che c'è già.
create or replace function public.usa_calendario(p_url text default null, p_id text default null, p_nome text default null, p_tinta text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u text := coalesce(btrim(p_url), (select url from public.calendario)); c jsonb := jsonb_build_object('id', p_id, 'nome', p_nome, 'tinta', p_tinta);
begin
  perform public.solo_io();
  if p_id is null then c := public.google(u, '{"cosa": "crea"}') -> 'calendario'; end if;
  if c ->> 'id' is null then raise exception 'google: script'; end if;
  update public.calendario set url = u, calendario = c ->> 'id', nome = c ->> 'nome', tinta = c ->> 'tinta', dal = case when acceso then dal else now() end, acceso = true, ko = null, ko_dal = null;
  return public.calendario_sala();
end $$;
-- Le scelte. Pausa e durata minima nuove valgono da qui in poi: quello che è già finito si prepara con quelle di prima.
create or replace function public.regola_calendario(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.solo_io();
  if p ? 'pausa' or p ? 'minimo' then
    perform public.prepara_eventi();
    update public.calendario set dal = greatest(dal, (select max(fine) from public.eventi)), pausa = coalesce((p ->> 'pausa')::int, pausa), minimo = coalesce((p ->> 'minimo')::int, minimo);
  end if;
  if p ? 'titoli' then update public.calendario set titoli = (p ->> 'titoli')::boolean; end if;
  if p -> 'acceso' = 'false' then update public.calendario set acceso = false, ko = null, ko_dal = null; delete from public.eventi where da_mandare and calendario is null;
  elsif p -> 'acceso' = 'true' then update public.calendario set acceso = true, dal = now() where not acceso and url is not null and calendario is not null; end if;
  return public.calendario_sala();
end $$;

do $$
declare t text;
begin
  foreach t in array array['calendario', 'eventi'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('drop policy if exists solo_mia on public.%I', t);
    execute format('create policy solo_mia on public.%I for select to authenticated using ((select public.e_mia()))', t);
  end loop;
end $$;
revoke execute on function public.prepara_eventi(), public.google(text, jsonb, int), public.manda_eventi(), public.giro_calendario(), public.calendario_sala(), public.prova_calendario(text), public.usa_calendario(text, text, text, text), public.regola_calendario(jsonb) from public, anon, authenticated;
grant execute on function public.calendario_sala(), public.prova_calendario(text), public.usa_calendario(text, text, text, text), public.regola_calendario(jsonb) to authenticated;
select cron.schedule('sala-calendario', '*/5 * * * *', 'select public.giro_calendario()');
commit;
