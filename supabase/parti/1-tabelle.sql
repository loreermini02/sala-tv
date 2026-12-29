-- Sala TV: tabelle.
-- Una Sala = un progetto Supabase = una persona. Si può rilanciare: non cancella nulla.
begin;

-- ─── Chi può entrare ───
-- La prima persona che accede diventa la proprietaria; per chiunque altro le tabelle risultano vuote.
create table if not exists public.proprietario (
  unico boolean primary key default true check (unico),
  id uuid not null,
  dal timestamptz not null default now()
);

create or replace function public.e_mia() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.proprietario where id = (select auth.uid())) $$;

create or replace function public.prendi_sala() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Prima bisogna accedere'; end if;
  insert into public.proprietario (id) values (auth.uid()) on conflict do nothing;
  return public.e_mia();
end $$;

-- ─── Temi e interessi ───
-- Lista fissa: la pagina la legge soltanto.
create table if not exists public.temi (
  id text primary key,
  nome text not null unique,
  gruppo text not null,
  descrizione text not null,          -- le parole che il modello confronta con i video
  ordine int not null
);

create table if not exists public.interessi (
  tema text primary key references public.temi,
  stato text not null check (stato in ('acceso', 'spento', 'rifiutato')),  -- rifiutato: proposto dalla Sala, risposto no
  peso text not null default 'normale' check (peso in ('poco', 'normale', 'molto')),  -- conta solo con impostazioni.pesi_automatici spento
  dal timestamptz not null default now()
);

-- ─── Canali e video ───
create table if not exists public.canali (
  id text primary key check (id ~ '^UC[A-Za-z0-9_-]{22}$'),
  nome text not null,
  indirizzo text,
  logo text,
  iscritti bigint,
  seguito boolean not null default false,   -- falso: canale di un video singolo o consigliato
  attivo boolean not null default true,
  quanti int not null default 0 check (quanti >= 0),   -- 0: nessun limite
  ogni text not null default 'settimana' check (ogni in ('giorno', 'settimana', 'mese')),
  seguito_dal timestamptz,
  aggiornato timestamptz not null default now()
);

-- Regole di ingresso. canale vuoto: vale per tutti i canali.
create table if not exists public.filtri (
  id uuid primary key default gen_random_uuid(),
  canale text references public.canali on delete cascade,
  campo text not null check (campo in ('titolo', 'durata', 'lingua', 'formato')),
  verso text not null,
  valore text not null,
  check ((campo = 'durata' and verso in ('piu', 'meno')) or (campo <> 'durata' and verso in ('si', 'no')))
);

-- Le percentuali di un video: numeri interi da 1 a 100 che sommano a 100.
create or replace function public.somma_cento(t jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare somma numeric := 0; v jsonb;
begin
  if t is null then return true; end if;
  if jsonb_typeof(t) <> 'object' then return false; end if;
  for v in select value from jsonb_each(t) loop
    if jsonb_typeof(v) <> 'number' or v::numeric < 1 or v::numeric <> trunc(v::numeric) then return false; end if;
    somma := somma + v::numeric;
  end loop;
  return somma = 100;
end $$;

create table if not exists public.video (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{11}$'),
  canale text not null references public.canali,
  titolo text not null,
  descrizione text not null default '',
  durata int check (durata >= 0),            -- secondi
  pubblicato timestamptz,
  lingua text,
  formato text not null default 'video' check (formato in ('video', 'short', 'diretta')),
  capitoli jsonb not null default '[]',      -- [[secondo, titolo], ...]
  stato text not null default 'ok' check (stato in ('ok', 'rimosso', 'solo_youtube')),
  origine text not null check (origine in ('canale', 'singolo', 'consiglio')),
  entrato timestamptz not null default now(),
  archivio text check (archivio in ('archiviato', 'tenuto')),   -- scelta a mano; vuoto: decide la regola a tempo
  tolto boolean not null default false,
  temi jsonb check (public.somma_cento(temi)),   -- vuoto: ancora da valutare
  impronta bytea check (octet_length(impronta) = 384),   -- come il modello "vede" il video
  modello text,                              -- con quale modello, per rifare i conti se cambia
  aggiornato timestamptz not null default now()
);
create index if not exists video_canale on public.video (canale, pubblicato desc);
create index if not exists video_entrato on public.video (entrato desc);
create index if not exists video_da_valutare on public.video (entrato) where temi is null;

-- ─── Quello che guardi ───
create table if not exists public.visioni (
  video text primary key references public.video on delete cascade,
  punto int not null default 0,              -- secondo a cui riprendere
  guardati int not null default 0,           -- secondi davvero riprodotti
  visto timestamptz,                         -- vuoto: non ancora visto
  ultima timestamptz not null default now()
);

-- Secondi per giorno, regola e video: da qui i minuti usati oggi e, un domani, le statistiche.
create table if not exists public.minuti (
  giorno date not null,
  regola uuid not null,                      -- senza legame: se la regola si elimina i minuti restano
  video text not null,
  secondi int not null default 0 check (secondi >= 0),
  primary key (giorno, regola, video)
);

-- Un posto solo per volta: chi sta riproducendo adesso.
create table if not exists public.in_onda (
  unico boolean primary key default true check (unico),
  dispositivo uuid not null,
  battito timestamptz not null default now()
);

create table if not exists public.playlist (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (btrim(nome) <> ''),
  creata timestamptz not null default now()
);
create table if not exists public.playlist_video (
  playlist uuid references public.playlist on delete cascade,
  video text references public.video on delete cascade,
  posto int not null default 0,
  primary key (playlist, video)
);

-- ─── Regole d'uso ───
-- Una regola si salva tutta insieme: { canali, giorni: [7], eccezioni, attiva }.
-- Ciò che allarga aspetta in "domani" fino alla data scritta accanto.
create table if not exists public.regole (
  id uuid primary key default gen_random_uuid(),
  generale boolean not null default false,   -- "Tutti gli altri canali"
  nome text not null default '',
  colore int not null default 0,
  oggi jsonb not null check (jsonb_typeof(oggi -> 'giorni') = 'array' and jsonb_array_length(oggi -> 'giorni') = 7),
  domani jsonb,
  domani_dal date,
  versione int not null default 1,           -- per accorgersi se è cambiata altrove
  check ((domani is null) = (domani_dal is null)),
  check (generale or btrim(nome) <> '')
);
create unique index if not exists una_sola_generale on public.regole (generale) where generale;

create table if not exists public.extra (
  id uuid primary key default gen_random_uuid(),
  giorno date not null,
  regola uuid not null,
  inizio timestamptz not null default now(),
  fine timestamptz,                          -- vuoto: in corso
  secondi int not null default 0,
  video text[] not null default '{}'
);
create index if not exists extra_giorno on public.extra (giorno, regola);
create unique index if not exists un_extra_per_volta on public.extra (regola) where fine is null;

-- ─── Consigli ───
create table if not exists public.consigli (
  video text primary key references public.video on delete cascade,
  tema text not null references public.temi, -- il perché
  proposto timestamptz not null default now(),
  esito text check (esito in ('aperto', 'non_interessa'))
);
-- Le ricerche fatte, per non superare le 100 al giorno e non ripetere le stesse.
create table if not exists public.ricerche (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('consigli', 'canali')),
  tema text references public.temi,
  parole text not null,
  quando timestamptz not null default now(),
  trovati int
);
create index if not exists ricerche_quando on public.ricerche (quando);

-- ─── Impostazioni: una riga sola ───
create table if not exists public.impostazioni (
  unico boolean primary key default true check (unico),
  soglia_visto int not null default 95 check (soglia_visto between 50 and 100),
  archivia_dopo int not null default 10 check (archivia_dopo >= 0),   -- giorni; 0: mai
  consigli_accesi boolean not null default true,
  consigli_al_giorno int not null default 5 check (consigli_al_giorno between 1 and 20),
  consigli_per_canale int not null default 2 check (consigli_per_canale between 1 and 5),   -- al giorno
  consigli_canali int not null default 10 check (consigli_canali between 1 and 10),        -- canali diversi al giorno
  consigli_in_tema text not null default 'normale' check (consigli_in_tema in ('poco', 'normale', 'molto')),   -- la soglia di affinità
  finisci_video boolean not null default true,
  avviso_primo int not null default 15,
  avviso_ogni int not null default 5,
  avviso_per text not null default 'tutti' check (avviso_per in ('fascia', 'limite', 'tutti')),
  avviso_ferma boolean not null default false,
  avviso_suono boolean not null default false,
  sottotitoli boolean not null default false,
  sottotitoli_lingua text not null default 'it',
  lingue_consigli text[] not null default '{it,en}',   -- vuoto: nessun consiglio
  pesi_automatici boolean not null default true,       -- quanto pesa ogni interesse lo decide la Sala
  fuso text not null default 'Europe/Rome',
  fuso_domani text,
  fuso_domani_dal date,
  chiave_youtube_fine text,                  -- solo le ultime 4 lettere, da mostrare
  ultimo_controllo timestamptz
);
insert into public.impostazioni default values on conflict do nothing;

-- Per chi aveva le tabelle di prima: ogni numero dei consigli ha un massimo, e il peso automatico è un interruttore solo.
alter table public.impostazioni add column if not exists pesi_automatici boolean not null default true, alter column consigli_canali set default 10,
  drop constraint if exists impostazioni_consigli_al_giorno_check, drop constraint if exists impostazioni_consigli_per_canale_check, drop constraint if exists impostazioni_consigli_canali_check;
update public.impostazioni set consigli_al_giorno = least(consigli_al_giorno, 20), consigli_per_canale = least(coalesce(nullif(consigli_per_canale, 0), 5), 5), consigli_canali = least(coalesce(nullif(consigli_canali, 0), 10), 10);
alter table public.impostazioni add constraint impostazioni_consigli_al_giorno_check check (consigli_al_giorno between 1 and 20),
  add constraint impostazioni_consigli_per_canale_check check (consigli_per_canale between 1 and 5), add constraint impostazioni_consigli_canali_check check (consigli_canali between 1 and 10);
alter table public.interessi drop constraint if exists interessi_peso_check, alter column peso set default 'normale';
update public.interessi set peso = 'normale' where peso = 'automatico';
alter table public.interessi add constraint interessi_peso_check check (peso in ('poco', 'normale', 'molto'));

-- ─── Funzioni ───
create or replace function public.oggi_sala() returns date
language sql stable security definer set search_path = '' as
$$ select (now() at time zone case when fuso_domani is not null and now() >= (fuso_domani_dal::timestamp at time zone fuso) then fuso_domani else fuso end)::date from public.impostazioni $$;

alter table public.consigli add column if not exists giorno date not null default public.oggi_sala();   -- la lista di un giorno resta quella fino a domani
create index if not exists consigli_giorno on public.consigli (giorno);

-- La pagina controlla che le tabelle siano quelle che si aspetta. Dice solo un numero, quindi risponde anche prima dell'accesso.
create or replace function public.versione_sala() returns int language sql immutable set search_path = '' as 'select 3';

-- Di base: niente Short, e una regola generale senza limiti (un giorno vuoto non ne ha).
insert into public.filtri (campo, verso, valore) select 'formato', 'no', 'short' where not exists (select 1 from public.filtri) and not exists (select 1 from public.proprietario);
insert into public.regole (generale, oggi) values (true, '{"giorni": [{}, {}, {}, {}, {}, {}, {}]}') on conflict do nothing;

-- Le percentuali le calcola la pagina e le salva a gruppi.
create or replace function public.salva_temi(p jsonb) returns int
language plpgsql set search_path = '' as $$
declare n int;
begin
  update public.video v set temi = x.temi, impronta = x.impronta, modello = x.modello
    from jsonb_to_recordset(p) x(id text, temi jsonb, impronta bytea, modello text) where v.id = x.id;
  get diagnostics n = row_count;
  return n;
end $$;

-- Segna i secondi guardati. Risponde falso se si sta guardando altrove: allora qui ci si ferma.
create or replace function public.segna(p_video text, p_regola uuid, p_secondi int, p_punto int, p_dispositivo uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare mio boolean;
begin
  if not public.e_mia() then raise exception 'Non è la tua Sala'; end if;
  if p_secondi not between 0 and 3600 then raise exception 'Secondi non validi'; end if;
  insert into public.in_onda as o (dispositivo) values (p_dispositivo)
    on conflict (unico) do update set dispositivo = excluded.dispositivo, battito = now()
    where o.dispositivo = excluded.dispositivo or o.battito < now() - interval '45 seconds'
    returning true into mio;
  if mio is null then return false; end if;
  insert into public.minuti as m values (public.oggi_sala(), p_regola, p_video, p_secondi)
    on conflict (giorno, regola, video) do update set secondi = m.secondi + excluded.secondi;
  insert into public.visioni as v (video, punto, guardati, visto)
    select x.id, p_punto, p_secondi, case when p_punto * 100 >= x.durata * i.soglia_visto then now() end
    from public.video x, public.impostazioni i where x.id = p_video
    on conflict (video) do update set punto = excluded.punto, guardati = v.guardati + excluded.guardati,
      visto = coalesce(v.visto, excluded.visto), ultima = now();
  return true;
end $$;

-- "Guarda qui": prende il posto dell'altro dispositivo.
create or replace function public.guarda_qui(p_dispositivo uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.e_mia() then raise exception 'Non è la tua Sala'; end if;
  insert into public.in_onda (dispositivo) values (p_dispositivo)
    on conflict (unico) do update set dispositivo = excluded.dispositivo, battito = now();
end $$;

-- La chiave di YouTube va nella cassaforte di Supabase: la pagina la scrive e non la può rileggere.
create or replace function public.salva_chiave_youtube(p_chiave text) returns void
language plpgsql security definer set search_path = '' as $$
declare gia uuid;
begin
  if not public.e_mia() then raise exception 'Non è la tua Sala'; end if;
  select id into gia from vault.secrets where name = 'sala_youtube';
  if gia is null then perform vault.create_secret(p_chiave, 'sala_youtube');
  else perform vault.update_secret(gia, p_chiave); end if;
  update public.impostazioni set chiave_youtube_fine = right(p_chiave, 4) where unico;
end $$;

-- Pulizia: i consigli mai aperti se ne vanno dopo 30 giorni, le ricerche dopo 60.
create or replace function public.pulisci() returns void
language sql security definer set search_path = '' as $$
  delete from public.video v where v.origine = 'consiglio' and v.entrato < now() - interval '30 days'
    and not exists (select 1 from public.visioni where video = v.id)
    and not exists (select 1 from public.playlist_video where video = v.id)
    and not exists (select 1 from public.consigli c where c.video = v.id and c.esito is not null);
  delete from public.ricerche where quando < now() - interval '60 days';
$$;

-- ─── Permessi: senza accesso non si legge niente, con l'accesso solo la proprietaria ───
do $$
declare t text;
begin
  foreach t in array array['proprietario','temi','interessi','canali','filtri','video','visioni','minuti','in_onda','playlist','playlist_video','regole','extra','consigli','ricerche','impostazioni'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    if t in ('proprietario', 'temi', 'minuti', 'in_onda', 'ricerche') then
      execute format('grant select on public.%I to authenticated', t);
    elsif t = 'impostazioni' then execute 'grant select, update on public.impostazioni to authenticated';
    else execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    end if;
    execute format('drop policy if exists solo_mia on public.%I', t);
    execute format('create policy solo_mia on public.%I for all to authenticated using ((select public.e_mia())) with check ((select public.e_mia()))', t);
  end loop;
end $$;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.e_mia(), public.prendi_sala(), public.somma_cento(jsonb), public.oggi_sala(),
  public.segna(text, uuid, int, int, uuid), public.guarda_qui(uuid), public.salva_chiave_youtube(text), public.salva_temi(jsonb) to authenticated;
grant execute on function public.versione_sala() to anon, authenticated;
commit;
