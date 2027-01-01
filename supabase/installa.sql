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
  descrizione text not null,          -- per chi legge: la Sala riconosce il tema con i numeri di sito/src/lib/vettori.json
  ordine int not null
);

create table if not exists public.interessi (
  tema text primary key references public.temi,
  stato text not null check (stato in ('acceso', 'spento', 'rifiutato', 'rimosso')),  -- spento: niente suggeriti, ma il peso vale in Home. rifiutato: proposto dalla Sala, risposto no. rimosso: tolto da chi la usa
  era text check (era in ('acceso', 'spento')),   -- com'era un interesse rimosso, per rimetterlo uguale
  peso text not null default 'automatico' check (peso in ('automatico', 'poco', 'normale', 'molto')),   -- automatico: lo decide l'uso
  peso_dal timestamptz not null default now(),   -- da quando si guarda se il peso scelto corrisponde a ciò che si guarda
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
  campo text not null check (campo in ('titolo', 'durata', 'lingua', 'formato', 'interesse')),
  verso text not null,
  valore text not null,                      -- per l'interesse: i temi, separati da una virgola
  quota smallint not null default 40 check (quota between 5 and 100),   -- per l'interesse: da che percentuale conta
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
  fuori text,                                -- perché non è entrato: vedi il controllo più sotto. Chi è fuori è anche "tolto"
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
-- Una regola si salva tutta insieme: { canali, giorni: [7], eccezioni, attiva }. Una regola per tema ha anche { temi }.
-- "oggi" è com'era stamattina, "domani" com'è adesso. Fino a mezzanotte vale la parte più stretta delle due:
-- così stringere vale subito e allargare da domani. Una regola da togliere ha "eliminata" in "domani".
create table if not exists public.regole (
  id uuid primary key default gen_random_uuid(),
  generale boolean not null default false,   -- "Tutti gli altri canali"
  nome text not null default '',
  colore int not null default 0,
  oggi jsonb not null check (jsonb_typeof(oggi -> 'giorni') = 'array' and jsonb_array_length(oggi -> 'giorni') = 7),
  domani jsonb,
  domani_dal date,
  versione int not null default 1,           -- per accorgersi se è cambiata altrove
  creata timestamptz not null default now(),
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
  secondi int not null default 0,            -- consumati da questo extra, non dal limite
  video text[] not null default '{}'         -- quelli iniziati dentro questo extra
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
  avvisi_accesi boolean not null default true,
  avviso_primo int not null default 15,
  avviso_ogni int not null default 5,
  avviso_per text not null default 'tutti' check (avviso_per in ('fascia', 'limite', 'tutti', 'nessuno')),
  avviso_ferma boolean not null default false,
  avviso_suono boolean not null default false,
  sottotitoli boolean not null default false,
  sottotitoli_lingua text not null default 'it',
  lingue_consigli text[] not null default '{it,en}',   -- vuoto: nessun consiglio
  fuso text not null default 'Europe/Rome',
  fuso_domani text,
  fuso_domani_dal date,
  chiave_youtube_fine text,                  -- solo le ultime 4 lettere, da mostrare
  ultimo_controllo timestamptz
);
insert into public.impostazioni default values on conflict do nothing;

-- Per chi aveva le tabelle di prima: ogni numero dei consigli ha un massimo, e si ricorda da quando vale un peso.
alter table public.impostazioni alter column consigli_canali set default 10,
  drop constraint if exists impostazioni_consigli_al_giorno_check, drop constraint if exists impostazioni_consigli_per_canale_check, drop constraint if exists impostazioni_consigli_canali_check;
update public.impostazioni set consigli_al_giorno = least(consigli_al_giorno, 20), consigli_per_canale = least(coalesce(nullif(consigli_per_canale, 0), 5), 5), consigli_canali = least(coalesce(nullif(consigli_canali, 0), 10), 10);
alter table public.impostazioni add constraint impostazioni_consigli_al_giorno_check check (consigli_al_giorno between 1 and 20),
  add constraint impostazioni_consigli_per_canale_check check (consigli_per_canale between 1 and 5), add constraint impostazioni_consigli_canali_check check (consigli_canali between 1 and 10);
alter table public.interessi add column if not exists peso_dal timestamptz not null default now(), add column if not exists era text check (era in ('acceso', 'spento')),
  drop constraint if exists interessi_stato_check;
alter table public.interessi add constraint interessi_stato_check check (stato in ('acceso', 'spento', 'rifiutato', 'rimosso'));
alter table public.visioni add column if not exists fermato timestamptz;   -- quando il tempo finito ha fermato il video: in quel caso non è stato lasciato a metà
alter table public.impostazioni add column if not exists aperture date[] not null default '{}';   -- i giorni in cui si è aperta la Sala: un video ignorato in quei giorni scende nella Home
alter table public.impostazioni add column if not exists avvisi_accesi boolean not null default true,
  drop constraint if exists impostazioni_avviso_per_check, drop constraint if exists fuso_vero;
alter table public.impostazioni add constraint impostazioni_avviso_per_check check (avviso_per in ('fascia', 'limite', 'tutti', 'nessuno')),
  add constraint fuso_vero check ((timestamp '2026-01-01' at time zone fuso) is not null and (fuso_domani is null or (timestamp '2026-01-01' at time zone fuso_domani) is not null));
alter table public.regole add column if not exists creata timestamptz not null default now(), drop constraint if exists domani_intera;
alter table public.regole add constraint domani_intera check (domani is null or jsonb_typeof(domani -> 'giorni') = 'array' and jsonb_array_length(domani -> 'giorni') = 7);

-- ─── Funzioni ───
create or replace function public.fuso_sala() returns text
language sql stable security definer set search_path = '' as
$$ select case when fuso_domani is not null and now() >= (fuso_domani_dal::timestamp at time zone fuso) then fuso_domani else fuso end from public.impostazioni $$;
create or replace function public.oggi_sala() returns date
language sql stable security definer set search_path = '' as $$ select (now() at time zone public.fuso_sala())::date $$;

alter table public.consigli add column if not exists giorno date not null default public.oggi_sala();   -- la lista di un giorno resta quella fino a domani
-- Le regole che guardano i temi, e un massimo di video per canale, le decide la pagina quando ha calcolato i temi. Fino ad allora un video aspetta fuori:
-- "attesa", oppure "primi" se è tra gli ultimi di un canale appena seguito. "regole": più d'una insieme; "limite": non c'era posto; "superato": il suo posto l'ha preso uno più adatto.
alter table public.filtri add column if not exists quota smallint not null default 40 check (quota between 5 and 100), drop constraint if exists filtri_campo_check;
alter table public.filtri add constraint filtri_campo_check check (campo in ('titolo', 'durata', 'lingua', 'formato', 'interesse'));
-- Le regole stanno in gruppi. lega: come si uniscono quelle del gruppo; tra: come si uniscono i gruppi. "e": devono valere tutte; "o": ne basta una.
alter table public.filtri add column if not exists gruppo smallint not null default 1 check (gruppo > 0),
  add column if not exists lega text not null default 'e' check (lega in ('e', 'o')), add column if not exists tra text not null default 'o' check (tra in ('e', 'o'));
alter table public.video add column if not exists fuori text, drop constraint if exists fuori_perche;
alter table public.video add constraint fuori_perche check (fuori is null or tolto and fuori in ('attesa', 'primi', 'titolo', 'durata', 'lingua', 'formato', 'interesse', 'regole', 'limite', 'superato'));
create index if not exists video_fuori on public.video (canale) where fuori is not null;
-- Quello che YouTube dice del video, per capire il tema. categoria: il suo numero su YouTube, 0 se non lo dice; vuota: ancora da chiedere.
alter table public.video add column if not exists parole_chiave text[], add column if not exists categoria smallint;
alter table public.consigli add column if not exists perche jsonb;   -- { simile: il video finito a cui somiglia, canale, durata }
create index if not exists consigli_giorno on public.consigli (giorno);

-- Un Time Extra si prende a limite finito, un permesso fuori orario. Ognuno ha le sue volte.
alter table public.extra add column if not exists tipo text not null default 'extra' check (tipo in ('extra', 'permesso'));

-- ─── Statistiche ───
-- Un pezzo per ogni volta che un video va avanti: quando, quanto, fin dove e da dove è stato aperto. Senza legame con "video": tolto il video, il tempo guardato resta.
create table if not exists public.pezzi (
  id bigint generated always as identity primary key,
  video text not null,
  inizio timestamptz not null,
  fine timestamptz not null,
  secondi int not null check (secondi >= 0),   -- davvero in riproduzione
  punto int not null default 0,                -- secondo del video raggiunto
  via text check (via in ('canale', 'suggeriti', 'ricerca', 'playlist')),
  check (fine >= inizio)
);
create index if not exists pezzi_fine on public.pezzi (fine desc);
-- Com'era ogni regola, e da quale giorno. "dati" vuoto: da quel giorno la regola non c'è più.
create table if not exists public.regole_storia (
  regola uuid not null,
  dal date not null,
  generale boolean not null default false,
  nome text not null default '',
  colore int not null default 0,
  dati jsonb,
  primary key (regola, dal)
);
-- La storia si scrive da sola quando cambia una regola. Un giorno conta con la regola che valeva quella mattina, quindi le modifiche di oggi partono da domani.
create or replace function public.ricorda_regola() returns trigger
language plpgsql security definer set search_path = '' as $$
declare g date := public.oggi_sala(); passata boolean := coalesce(new.domani_dal <= g, false); adesso jsonb := case when passata then new.domani else new.oggi end;
begin
  if tg_op = 'DELETE' then
    delete from public.regole_storia where regola = old.id and dal > g;
    if (select dati is not null from public.regole_storia where regola = old.id order by dal desc limit 1) then
      insert into public.regole_storia values (old.id, g, old.generale, old.nome, old.colore, null) on conflict (regola, dal) do update set dati = null;
    end if;
    return null;
  end if;
  -- La prima volta si segna com'è adesso, tranne se è nata oggi e parte da domani.
  if not exists (select 1 from public.regole_storia where regola = new.id) and not adesso ? 'eliminata' and (new.domani is null or passata or adesso -> 'attiva' is distinct from 'false') then
    insert into public.regole_storia values (new.id, g, new.generale, new.nome, new.colore, adesso);
  end if;
  delete from public.regole_storia where regola = new.id and dal > g;
  if new.domani is not null and not passata then
    insert into public.regole_storia values (new.id, new.domani_dal, new.generale, new.nome, new.colore, case when not new.domani ? 'eliminata' then new.domani end);
  end if;
  update public.regole_storia set nome = new.nome, colore = new.colore where regola = new.id;
  return null;
end $$;
create or replace trigger ricorda_regola after insert or update or delete on public.regole for each row execute function public.ricorda_regola();
update public.regole r set versione = versione where not exists (select 1 from public.regole_storia s where s.regola = r.id);

-- La pagina controlla che le tabelle siano quelle che si aspetta. Dice solo un numero, quindi risponde anche prima dell'accesso.
create or replace function public.versione_sala() returns int language sql immutable set search_path = '' as 'select 10';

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

-- Che ora è nella Sala, quanto si è già guardato oggi e quali regole valgono. L'ora è quella di Supabase, non quella del computer.
create or replace function public.tempo_sala() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('adesso', floor(extract(epoch from now()) * 1000), 'giorno', g, 'fuso', public.fuso_sala(),
    'usati', (select coalesce(jsonb_object_agg(x.regola, x.s), '{}') from (select regola, sum(secondi) s from public.minuti where giorno = g group by regola) x),
    'extra', (select coalesce(jsonb_agg(to_jsonb(e) order by e.inizio), '[]') from public.extra e where e.giorno = g),
    'regole', (select coalesce(jsonb_agg(to_jsonb(r) order by r.generale, r.creata desc), '[]') from public.regole r))
  from (select public.oggi_sala() g) o
$$;

-- Salva le regole tutte insieme, o nessuna. p_regole: [{ id, nome, colore, versione, dati }]; versione vuota: regola nuova.
create or replace function public.salva_regole(p_regole jsonb, p_elimina uuid[] default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare g date := public.oggi_sala(); r record; c public.regole;
begin
  if not public.e_mia() then raise exception 'Non è la tua Sala'; end if;
  -- Passata la mezzanotte, "domani" è diventato oggi.
  delete from public.regole where not generale and domani_dal <= g and domani ? 'eliminata';
  update public.regole set oggi = domani, domani = null, domani_dal = null where domani_dal <= g;
  for r in select * from jsonb_to_recordset(p_regole) x(id uuid, nome text, colore int, versione int, dati jsonb) loop
    select * into c from public.regole where id = r.id for update;
    if (c.id is null) <> (r.versione is null) or c.versione <> r.versione then raise exception 'regola: cambiata'; end if;
    if c.id is null then
      insert into public.regole (id, nome, colore, oggi, domani, domani_dal) values (r.id, r.nome, r.colore, r.dati || '{"attiva": false}', r.dati, g + 1);
    else
      update public.regole set nome = r.nome, colore = r.colore, versione = versione + 1,
        domani = nullif(r.dati, oggi), domani_dal = case when r.dati <> oggi then g + 1 end where id = r.id;
    end if;
  end loop;
  -- Una regola che stamattina valeva resta fino a mezzanotte, perché toglierla può allargare.
  delete from public.regole where id = any(p_elimina) and not generale and oggi -> 'attiva' = 'false';
  update public.regole set versione = versione + 1, domani = oggi || '{"attiva": false, "eliminata": true}', domani_dal = g + 1 where id = any(p_elimina) and not generale;
end $$;

-- Un Time Extra, o un permesso, comincia se oggi ne restano. Se è già aperto, anche da un'altra parte, è quello. Se è aperto l'altro dei due, quello finisce.
drop function if exists public.usa_extra(uuid, int);
create or replace function public.usa_extra(p_regola uuid, p_volte int, p_tipo text default 'extra') returns void
language plpgsql security definer set search_path = '' as $$
declare g date := public.oggi_sala();
begin
  if not public.e_mia() then raise exception 'Non è la tua Sala'; end if;
  update public.extra set fine = now() where fine is null and giorno < g;
  if exists (select 1 from public.extra where regola = p_regola and tipo = p_tipo and fine is null) then return; end if;
  if (select count(*) from public.extra where regola = p_regola and tipo = p_tipo and giorno = g) >= p_volte then raise exception 'extra: finiti'; end if;
  update public.extra set fine = now() where regola = p_regola and fine is null;
  insert into public.extra (giorno, regola, tipo) values (g, p_regola, p_tipo) on conflict do nothing;
end $$;
create or replace function public.chiudi_extra(p_regola uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.e_mia() then raise exception 'Non è la tua Sala'; end if;
  update public.extra set fine = now() where regola = p_regola and fine is null;
end $$;

-- Segna i secondi guardati, alle regole che contano adesso o al loro Time Extra. Risponde falso se si sta guardando altrove: allora qui ci si ferma.
-- p_giorno c'è solo per i secondi arrivati in ritardo, dopo un guasto: vanno al giorno giusto e non prendono il posto di nessuno.
-- p_fine: a che ora finiscono i secondi in ritardo. Se manca vanno nei minuti del giorno, ma non tra i pezzi.
drop function if exists public.segna(text, uuid, int, int, uuid);
drop function if exists public.segna(text, uuid[], uuid[], int, int, uuid, date);
create or replace function public.segna(p_video text, p_regole uuid[], p_extra uuid[], p_secondi int, p_punto int, p_dispositivo uuid, p_giorno date default null, p_via text default null, p_fine timestamptz default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare mio boolean; g date := least(coalesce(p_giorno, public.oggi_sala()), public.oggi_sala());
  f timestamptz := case when p_giorno is null then now() else least(p_fine, now()) end; i timestamptz := f - make_interval(secs => p_secondi);
begin
  if not public.e_mia() then raise exception 'Non è la tua Sala'; end if;
  if p_secondi not between 0 and 3600 then raise exception 'Secondi non validi'; end if;
  if p_giorno is null then
    insert into public.in_onda as o (dispositivo) values (p_dispositivo)
      on conflict (unico) do update set dispositivo = excluded.dispositivo, battito = now()
      where o.dispositivo = excluded.dispositivo or o.battito < now() - interval '45 seconds'
      returning true into mio;
    if mio is null then return false; end if;
  end if;
  insert into public.minuti as m select g, x, p_video, p_secondi from unnest(p_regole) x where p_secondi > 0
    on conflict (giorno, regola, video) do update set secondi = m.secondi + excluded.secondi;
  update public.extra set secondi = secondi + p_secondi, video = case when p_video = any(video) then video else video || p_video end
    where id = (select e.id from public.extra e where e.regola = extra.regola and e.giorno = g order by e.inizio desc limit 1) and regola = any(p_extra) and giorno = g;
  insert into public.visioni as v (video, punto, guardati, visto)
    select x.id, p_punto, p_secondi, case when p_punto * 100 >= x.durata * i.soglia_visto then now() end
    from public.video x, public.impostazioni i where x.id = p_video
    on conflict (video) do update set punto = excluded.punto, guardati = v.guardati + excluded.guardati,
      visto = coalesce(v.visto, excluded.visto), ultima = now();
  -- Lo stesso video che va avanti è un pezzo solo; dopo una pausa ne comincia un altro. Qualche secondo di margine serve a chi arriva in ritardo.
  if p_secondi > 0 and f is not null then
    update public.pezzi z set inizio = least(z.inizio, i), fine = greatest(z.fine, f), secondi = z.secondi + p_secondi, punto = case when f >= z.fine then p_punto else z.punto end
      where z.id = (select x.id from public.pezzi x where x.video = p_video and x.fine >= i - interval '20 seconds' and x.inizio <= f + interval '20 seconds' order by x.fine desc limit 1);
    if not found then insert into public.pezzi (video, inizio, fine, secondi, punto, via) values (p_video, i, f, p_secondi, p_punto, p_via); end if;
  end if;
  return true;
end $$;

-- Tutto quello che serve alla pagina Statistiche, in due anni: due periodi da 12 mesi da confrontare.
-- pezzi: [video, inizio, fine, secondi, punto, via]; minuti: [giorno, regola, secondi]; extra: [giorno, regola, tipo, secondi]; regole: ogni versione col giorno da cui vale.
create or replace function public.statistiche_sala() returns jsonb
language sql stable set search_path = '' as $$
  with p as (select * from public.pezzi where fine > now() - interval '740 days'), da as (select public.oggi_sala() - 740 g)
  select jsonb_build_object(
    'pezzi', (select coalesce(jsonb_agg(jsonb_build_array(video, extract(epoch from inizio)::bigint, extract(epoch from fine)::bigint, secondi, punto, via) order by inizio), '[]') from p),
    'video', (select coalesce(jsonb_object_agg(v.id, jsonb_build_object('titolo', v.titolo, 'durata', v.durata, 'canale', v.canale, 'nome', c.nome, 'logo', c.logo,
      'tema', (select t.key from jsonb_each_text(v.temi) t where t.value::numeric >= 30 order by t.value::numeric desc, t.key limit 1))), '{}')
      from public.video v join public.canali c on c.id = v.canale where v.id in (select video from p)),
    'minuti', (select coalesce(jsonb_agg(jsonb_build_array(x.giorno, x.regola, x.s)), '[]') from (select giorno, regola, sum(secondi) s from public.minuti, da where giorno >= da.g group by giorno, regola) x),
    'extra', (select coalesce(jsonb_agg(jsonb_build_array(e.giorno, e.regola, e.tipo, e.secondi)), '[]') from public.extra e, da where e.giorno >= da.g),
    'regole', (select coalesce(jsonb_agg(to_jsonb(s) order by s.dal, s.regola), '[]') from public.regole_storia s))
$$;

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
  foreach t in array array['proprietario','temi','interessi','canali','filtri','video','visioni','minuti','in_onda','playlist','playlist_video','regole','regole_storia','extra','pezzi','consigli','ricerche','impostazioni'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    if t in ('proprietario', 'temi', 'minuti', 'in_onda', 'ricerche', 'regole', 'regole_storia', 'extra', 'pezzi') then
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
  public.fuso_sala(), public.tempo_sala(), public.salva_regole(jsonb, uuid[]), public.usa_extra(uuid, int, text), public.chiudi_extra(uuid),
  public.segna(text, uuid[], uuid[], int, int, uuid, date, text, timestamptz), public.statistiche_sala(), public.guarda_qui(uuid), public.salva_chiave_youtube(text), public.salva_temi(jsonb) to authenticated;
grant execute on function public.versione_sala() to anon, authenticated;
commit;
-- I 66 temi della lista fissa.
insert into public.temi (id, nome, gruppo, descrizione, ordine) values
  ('ai', 'AI', 'Tecnologia', 'intelligenza artificiale, modelli linguistici, machine learning', 1),
  ('programmazione', 'Programmazione', 'Tecnologia', 'programmazione, codice, sviluppo software', 2),
  ('tecnologia', 'Tecnologia', 'Tecnologia', 'tecnologia, industria elettronica, chip e gadget', 3),
  ('start-up', 'Start-up', 'Tecnologia', 'start-up, fondatori, creare un’azienda', 4),
  ('stampa-3d', 'Stampa 3D', 'Tecnologia', 'stampa 3D, stampanti e filamenti', 5),
  ('robotica', 'Robotica', 'Tecnologia', 'robot e robotica', 6),
  ('sicurezza-informatica', 'Sicurezza informatica', 'Tecnologia', 'sicurezza informatica, hacker, malware', 7),
  ('computer-e-smartphone', 'Computer e smartphone', 'Tecnologia', 'computer, smartphone, schede video, hardware', 8),
  ('videogiochi', 'Videogiochi', 'Tecnologia', 'videogiochi, console, gaming', 9),
  ('elettronica', 'Elettronica', 'Tecnologia', 'elettronica, circuiti, Arduino', 10),
  ('scienza', 'Scienza', 'Scienza', 'scienza ed esperimenti scientifici', 11),
  ('matematica', 'Matematica', 'Scienza', 'matematica, numeri, teoremi', 12),
  ('fisica', 'Fisica', 'Scienza', 'fisica, meccanica quantistica, relatività', 13),
  ('chimica', 'Chimica', 'Scienza', 'chimica, molecole, reazioni', 14),
  ('biologia-e-animali', 'Biologia e animali', 'Scienza', 'biologia, animali, natura', 15),
  ('spazio', 'Spazio', 'Scienza', 'spazio, astronomia, razzi, telescopi', 16),
  ('medicina', 'Medicina', 'Scienza', 'medicina, salute, malattie, farmaci', 17),
  ('psicologia', 'Psicologia', 'Scienza', 'psicologia, mente, comportamento', 18),
  ('ambiente', 'Ambiente', 'Scienza', 'ambiente, clima, energia rinnovabile', 19),
  ('ingegneria', 'Ingegneria', 'Scienza', 'ingegneria, come funzionano ponti, macchine e impianti', 20),
  ('economia', 'Economia', 'Società', 'economia, mercati, inflazione, banche', 21),
  ('finanza-personale', 'Finanza personale', 'Società', 'finanza personale, investimenti, ETF, risparmio, pensione', 22),
  ('lavoro-e-carriera', 'Lavoro e carriera', 'Società', 'lavoro, carriera, colloqui, produttività', 23),
  ('marketing', 'Marketing', 'Società', 'marketing, pubblicità, vendite', 24),
  ('storia', 'Storia', 'Società', 'storia, guerre del passato, imperi', 25),
  ('attualita', 'Attualità', 'Società', 'notizie e attualità del giorno', 26),
  ('politica', 'Politica', 'Società', 'politica, governo, elezioni', 27),
  ('geopolitica', 'Geopolitica', 'Società', 'geopolitica, relazioni internazionali, guerre in corso', 28),
  ('diritto', 'Diritto', 'Società', 'diritto, leggi, tribunali, avvocati', 29),
  ('cronaca-nera', 'Cronaca nera', 'Società', 'cronaca nera, delitti, true crime', 30),
  ('filosofia', 'Filosofia', 'Società', 'filosofia e filosofi', 31),
  ('religione-e-mitologia', 'Religione e mitologia', 'Società', 'religione, mitologia, spiritualità', 32),
  ('studio-e-scuola', 'Studio e scuola', 'Società', 'studio, università, metodo di studio', 33),
  ('famiglia', 'Famiglia', 'Società', 'genitori, figli, educazione', 34),
  ('palestra', 'Palestra', 'Sport', 'palestra, muscoli, ipertrofia, allenamento con i pesi', 35),
  ('corsa', 'Corsa', 'Sport', 'corsa, running, maratona', 36),
  ('calcio', 'Calcio', 'Sport', 'calcio, Serie A, Champions League', 37),
  ('fantacalcio', 'Fantacalcio', 'Sport', 'fantacalcio, asta, consigli di formazione', 38),
  ('basket', 'Basket', 'Sport', 'basket, NBA', 39),
  ('tennis', 'Tennis', 'Sport', 'tennis, tornei ATP e WTA', 40),
  ('ciclismo', 'Ciclismo', 'Sport', 'ciclismo, bicicletta', 41),
  ('formula-1', 'Formula 1', 'Sport', 'Formula 1, gran premio, piloti', 42),
  ('motociclismo', 'Motociclismo', 'Sport', 'MotoGP, gare di moto', 43),
  ('sport-da-combattimento', 'Sport da combattimento', 'Sport', 'boxe, arti marziali, MMA', 44),
  ('montagna-e-sport-invernali', 'Montagna e sport invernali', 'Sport', 'montagna, escursioni, sci', 45),
  ('cinema', 'Cinema', 'Cultura e tempo libero', 'cinema, film, registi', 46),
  ('serie-tv-e-anime', 'Serie TV e anime', 'Cultura e tempo libero', 'serie TV, anime, fumetti', 47),
  ('musica', 'Musica', 'Cultura e tempo libero', 'musica, canzoni, concerti', 48),
  ('libri', 'Libri', 'Cultura e tempo libero', 'libri, letteratura, romanzi', 49),
  ('arte', 'Arte', 'Cultura e tempo libero', 'arte, pittura, musei', 50),
  ('design', 'Design', 'Cultura e tempo libero', 'design, grafica, oggetti', 51),
  ('architettura-e-casa', 'Architettura e casa', 'Cultura e tempo libero', 'architettura, arredamento, casa', 52),
  ('fotografia', 'Fotografia', 'Cultura e tempo libero', 'fotografia, macchine fotografiche', 53),
  ('comicita', 'Comicità', 'Cultura e tempo libero', 'comicità, stand-up, sketch', 54),
  ('podcast-e-interviste', 'Podcast e interviste', 'Cultura e tempo libero', 'interviste e conversazioni con ospiti', 55),
  ('cucina', 'Cucina', 'Cultura e tempo libero', 'cucina, ricette, cibo', 56),
  ('alimentazione', 'Alimentazione', 'Cultura e tempo libero', 'alimentazione, nutrizione, dieta', 57),
  ('viaggi', 'Viaggi', 'Cultura e tempo libero', 'viaggi, luoghi da visitare', 58),
  ('auto-e-moto', 'Auto e moto', 'Cultura e tempo libero', 'automobili e motociclette', 59),
  ('fai-da-te', 'Fai da te', 'Cultura e tempo libero', 'fai da te, falegnameria, costruire oggetti', 60),
  ('moda-e-bellezza', 'Moda e bellezza', 'Cultura e tempo libero', 'moda, stile, trucco', 61),
  ('scacchi-e-giochi-da-tavolo', 'Scacchi e giochi da tavolo', 'Cultura e tempo libero', 'scacchi, giochi da tavolo, carte', 62),
  ('lingue', 'Lingue', 'Cultura e tempo libero', 'imparare le lingue straniere', 63),
  ('sfide-ed-esperimenti', 'Sfide ed esperimenti', 'Intrattenimento', 'HO PROVATO per 24 ORE: sfida folle! I spent 24 hours, last one to leave wins $10,000', 64),
  ('vlog-e-vita-quotidiana', 'Vlog e vita quotidiana', 'Intrattenimento', 'week in my life vlog, moving into my new apartment, la mia routine e come sto davvero', 65),
  ('streamer-e-reaction', 'Streamer e reaction', 'Intrattenimento', 'reaction: lo streamer reagisce in live, Twitch clips, best of Twitch', 66)
on conflict (id) do update set nome = excluded.nome, gruppo = excluded.gruppo, descrizione = excluded.descrizione, ordine = excluded.ordine;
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
-- Con quali parole si cercano i video nuovi di ogni tema, in ogni lingua che la pagina propone.
update public.temi t set cerca = jsonb_build_object('it', x.it, 'en', x.en, 'es', x.es, 'fr', x.fr, 'de', x.de, 'pt', x.pt, 'nl', x.nl, 'pl', x.pl, 'ro', x.ro, 'ru', x.ru, 'ja', x.ja, 'ko', x.ko) from (values
  ('ai', 'intelligenza artificiale', 'artificial intelligence', 'inteligencia artificial', 'intelligence artificielle', 'künstliche intelligenz', 'inteligência artificial', 'kunstmatige intelligentie', 'sztuczna inteligencja', 'inteligență artificială', 'искусственный интеллект', '人工知能 解説', '인공지능'),
  ('programmazione', 'programmazione software', 'programming software', 'programación software', 'programmation logiciel', 'programmieren software', 'programação software', 'programmeren software', 'programowanie', 'programare software', 'программирование', 'プログラミング', '프로그래밍'),
  ('tecnologia', 'tecnologia novità', 'technology explained', 'tecnología novedades', 'technologie nouveautés', 'technik erklärt', 'tecnologia novidades', 'technologie uitgelegd', 'technologia nowości', 'tehnologie noutăți', 'технологии новинки', 'テクノロジー 解説', '기술 리뷰'),
  ('start-up', 'startup fondatori', 'startup founders', 'startups emprendedores', 'startups fondateurs', 'startup gründer', 'startups empreendedores', 'startup oprichters', 'startup założyciele', 'startup fondatori', 'стартап основатели', 'スタートアップ 起業', '스타트업 창업'),
  ('stampa-3d', 'stampa 3d', '3d printing', 'impresión 3d', 'impression 3d', '3d druck', 'impressão 3d', '3d printen', 'druk 3d', 'imprimare 3d', '3d печать', '3dプリンター', '3d 프린팅'),
  ('robotica', 'robotica robot', 'robotics', 'robótica robots', 'robotique robots', 'robotik roboter', 'robótica robôs', 'robotica robots', 'robotyka roboty', 'robotică roboți', 'робототехника роботы', 'ロボット工学', '로봇 공학'),
  ('sicurezza-informatica', 'sicurezza informatica', 'cybersecurity', 'ciberseguridad', 'cybersécurité', 'it sicherheit cybersecurity', 'cibersegurança', 'cybersecurity uitgelegd', 'cyberbezpieczeństwo', 'securitate cibernetică', 'кибербезопасность', 'サイバーセキュリティ', '사이버 보안'),
  ('computer-e-smartphone', 'recensione computer smartphone', 'pc hardware review', 'análisis ordenador móvil', 'test pc smartphone', 'test pc smartphone hardware', 'análise computador celular', 'pc smartphone review', 'recenzja komputer smartfon', 'recenzie laptop telefon', 'обзор компьютер смартфон', 'パソコン スマホ レビュー', '컴퓨터 스마트폰 리뷰'),
  ('videogiochi', 'videogiochi', 'video games analysis', 'videojuegos análisis', 'jeux vidéo analyse', 'videospiele analyse', 'videogames análise', 'videogames analyse', 'gry wideo analiza', 'jocuri video analiză', 'видеоигры разбор', 'ゲーム 解説', '비디오 게임 분석'),
  ('elettronica', 'elettronica arduino', 'electronics project', 'electrónica arduino', 'électronique arduino', 'elektronik arduino', 'eletrônica arduino', 'elektronica arduino', 'elektronika arduino', 'electronică arduino', 'электроника ардуино', '電子工作 arduino', '전자공학 아두이노'),
  ('scienza', 'scienza divulgazione', 'science explained', 'ciencia divulgación', 'science vulgarisation', 'wissenschaft erklärt', 'ciência divulgação', 'wetenschap uitgelegd', 'nauka popularnonaukowy', 'știință explicată', 'наука просто', '科学 解説', '과학 이야기'),
  ('matematica', 'matematica', 'mathematics', 'matemáticas', 'mathématiques', 'mathematik', 'matemática', 'wiskunde', 'matematyka', 'matematică', 'математика', '数学', '수학'),
  ('fisica', 'fisica spiegata', 'physics explained', 'física explicada', 'physique expliquée', 'physik erklärt', 'física explicada', 'natuurkunde uitgelegd', 'fizyka wyjaśnienie', 'fizică explicată', 'физика просто', '物理学 解説', '물리학'),
  ('chimica', 'chimica spiegata', 'chemistry explained', 'química explicada', 'chimie expliquée', 'chemie erklärt', 'química explicada', 'scheikunde uitgelegd', 'chemia wyjaśnienie', 'chimie explicată', 'химия просто', '化学 解説', '화학'),
  ('biologia-e-animali', 'biologia animali natura', 'biology wildlife', 'biología animales naturaleza', 'biologie animaux nature', 'biologie tiere natur', 'biologia animais natureza', 'biologie dieren natuur', 'biologia zwierzęta przyroda', 'biologie animale natură', 'биология животные природа', '生物 動物 自然', '생물학 동물 자연'),
  ('spazio', 'astronomia spazio', 'space astronomy', 'astronomía espacio', 'astronomie espace', 'astronomie weltraum', 'astronomia espaço', 'sterrenkunde ruimte', 'astronomia kosmos', 'astronomie spațiu', 'астрономия космос', '宇宙 天文学', '천문학 우주'),
  ('medicina', 'medicina salute', 'medicine explained', 'medicina salud', 'médecine santé', 'medizin gesundheit', 'medicina saúde', 'geneeskunde gezondheid', 'medycyna zdrowie', 'medicină sănătate', 'медицина здоровье', '医学 健康', '의학 건강'),
  ('psicologia', 'psicologia', 'psychology', 'psicología', 'psychologie', 'psychologie', 'psicologia', 'psychologie', 'psychologia', 'psihologie', 'психология', '心理学', '심리학'),
  ('ambiente', 'clima ambiente energia', 'climate energy', 'clima medio ambiente energía', 'climat environnement énergie', 'klima umwelt energie', 'clima meio ambiente energia', 'klimaat milieu energie', 'klimat środowisko energia', 'climă mediu energie', 'климат экология энергия', '気候変動 環境 エネルギー', '기후 환경 에너지'),
  ('ingegneria', 'ingegneria come funziona', 'engineering explained', 'ingeniería cómo funciona', 'ingénierie comment ça marche', 'ingenieurwesen technik erklärt', 'engenharia como funciona', 'techniek hoe werkt het', 'inżynieria jak to działa', 'inginerie cum funcționează', 'инженерия как это работает', '工学 仕組み', '공학 원리'),
  ('economia', 'economia', 'economics', 'economía', 'économie', 'wirtschaft', 'economia', 'economie uitgelegd', 'ekonomia', 'economie explicată', 'экономика', '経済 解説', '경제'),
  ('finanza-personale', 'finanza personale investimenti', 'personal finance investing', 'finanzas personales inversión', 'finances personnelles investissement', 'finanzen geldanlage', 'finanças pessoais investimentos', 'persoonlijke financiën beleggen', 'finanse osobiste inwestowanie', 'finanțe personale investiții', 'личные финансы инвестиции', '資産運用 投資', '재테크 투자'),
  ('lavoro-e-carriera', 'lavoro carriera consigli', 'career advice', 'trabajo carrera consejos', 'travail carrière conseils', 'beruf karriere tipps', 'trabalho carreira dicas', 'werk carrière tips', 'praca kariera porady', 'carieră sfaturi job', 'карьера работа советы', 'キャリア 仕事術', '커리어 직장 조언'),
  ('marketing', 'marketing strategia', 'marketing strategy', 'marketing estrategia', 'marketing stratégie', 'marketing strategie', 'marketing estratégia', 'marketing strategie', 'marketing strategia', 'marketing strategie', 'маркетинг стратегия', 'マーケティング 戦略', '마케팅 전략'),
  ('storia', 'storia documentario', 'history documentary', 'historia documental', 'histoire documentaire', 'geschichte doku', 'história documentário', 'geschiedenis documentaire', 'historia dokument', 'istorie documentar', 'история документальный', '歴史 解説', '역사 다큐'),
  ('attualita', 'notizie approfondimento', 'news analysis', 'noticias análisis', 'actualité décryptage', 'nachrichten analyse', 'notícias análise', 'nieuws analyse', 'wiadomości analiza', 'știri analiză', 'новости анализ', 'ニュース 解説', '뉴스 분석'),
  ('politica', 'politica italiana', 'politics explained', 'política explicada', 'politique expliquée', 'politik erklärt', 'política explicada', 'politiek uitgelegd', 'polityka analiza', 'politică analiză', 'политика анализ', '政治 解説', '정치 해설'),
  ('geopolitica', 'geopolitica', 'geopolitics', 'geopolítica', 'géopolitique', 'geopolitik', 'geopolítica', 'geopolitiek', 'geopolityka', 'geopolitică', 'геополитика', '地政学', '지정학'),
  ('diritto', 'diritto legge spiegata', 'law explained', 'derecho leyes explicadas', 'droit loi expliquée', 'recht gesetz erklärt', 'direito leis explicadas', 'recht wet uitgelegd', 'prawo wyjaśnienie', 'drept legi explicate', 'право законы объяснение', '法律 解説', '법률 해설'),
  ('cronaca-nera', 'cronaca nera casi', 'true crime', 'crímenes reales casos', 'affaires criminelles', 'true crime deutsch', 'crimes reais casos', 'true crime nederlands', 'kryminalne sprawy', 'cazuri criminale', 'криминальные истории', '事件 解説', '범죄 사건'),
  ('filosofia', 'filosofia', 'philosophy', 'filosofía', 'philosophie', 'philosophie', 'filosofia', 'filosofie', 'filozofia', 'filosofie', 'философия', '哲学', '철학'),
  ('religione-e-mitologia', 'mitologia religioni', 'mythology religion', 'mitología religiones', 'mythologie religions', 'mythologie religion', 'mitologia religiões', 'mythologie religie', 'mitologia religie', 'mitologie religii', 'мифология религия', '神話 宗教', '신화 종교'),
  ('studio-e-scuola', 'metodo di studio', 'study tips', 'técnicas de estudio', 'méthode de travail études', 'lerntipps lernmethoden', 'técnicas de estudo', 'studietips', 'jak się uczyć', 'metode de învățat', 'как учиться', '勉強法', '공부법'),
  ('famiglia', 'genitori figli educazione', 'parenting', 'crianza padres hijos', 'parentalité éducation enfants', 'eltern kinder erziehung', 'criação de filhos pais', 'opvoeding ouders kinderen', 'rodzice dzieci wychowanie', 'părinți copii educație', 'воспитание детей родители', '子育て', '육아'),
  ('palestra', 'palestra ipertrofia allenamento', 'hypertrophy training', 'entrenamiento hipertrofia gimnasio', 'musculation hypertrophie', 'krafttraining muskelaufbau', 'treino hipertrofia academia', 'krachttraining spiermassa', 'trening siłowy hipertrofia', 'antrenament hipertrofie sală', 'тренировка гипертрофия', '筋トレ 筋肥大', '근비대 운동'),
  ('corsa', 'corsa running allenamento', 'running training', 'correr running entrenamiento', 'course à pied entraînement', 'laufen lauftraining', 'corrida treino', 'hardlopen training', 'bieganie trening', 'alergare antrenament', 'бег тренировка', 'ランニング 練習', '러닝 훈련'),
  ('calcio', 'calcio analisi tattica', 'football tactics', 'fútbol análisis táctico', 'football analyse tactique', 'fussball taktik analyse', 'futebol análise tática', 'voetbal tactiek analyse', 'piłka nożna analiza taktyczna', 'fotbal analiză tactică', 'футбол тактика разбор', 'サッカー 戦術', '축구 전술 분석'),
  ('fantacalcio', 'fantacalcio consigli', 'fantasy serie a', 'fantasy serie a', 'fantasy serie a', 'fantasy serie a', 'fantasy serie a', 'fantasy serie a', 'fantasy serie a', 'fantasy serie a', 'fantasy serie a', 'fantasy serie a', 'fantasy serie a'),
  ('basket', 'basket nba analisi', 'nba basketball analysis', 'baloncesto nba análisis', 'basket nba analyse', 'basketball nba analyse', 'basquete nba análise', 'basketbal nba analyse', 'koszykówka nba analiza', 'baschet nba analiză', 'баскетбол нба разбор', 'バスケ nba 解説', '농구 nba 분석'),
  ('tennis', 'tennis', 'tennis analysis', 'tenis', 'tennis analyse', 'tennis analyse', 'tênis', 'tennis analyse', 'tenis analiza', 'tenis analiză', 'теннис', 'テニス', '테니스'),
  ('ciclismo', 'ciclismo', 'cycling', 'ciclismo', 'cyclisme', 'radsport', 'ciclismo', 'wielrennen', 'kolarstwo', 'ciclism', 'велоспорт', '自転車 ロードレース', '사이클 자전거'),
  ('formula-1', 'formula 1 analisi', 'formula 1 analysis', 'fórmula 1 análisis', 'formule 1 analyse', 'formel 1 analyse', 'fórmula 1 análise', 'formule 1 analyse', 'formuła 1 analiza', 'formula 1 analiză', 'формула 1 разбор', 'f1 解説', '포뮬러 1 분석'),
  ('motociclismo', 'motogp', 'motogp', 'motogp', 'motogp', 'motogp', 'motogp', 'motogp', 'motogp', 'motogp', 'motogp', 'motogp', 'motogp'),
  ('sport-da-combattimento', 'boxe mma', 'boxing mma', 'boxeo mma', 'boxe mma', 'boxen mma', 'boxe mma', 'boksen mma', 'boks mma', 'box mma', 'бокс мма', 'ボクシング 格闘技', '복싱 mma'),
  ('montagna-e-sport-invernali', 'montagna escursioni sci', 'mountaineering skiing', 'montaña senderismo esquí', 'montagne randonnée ski', 'berge wandern ski', 'montanha trilha esqui', 'bergen wandelen skiën', 'góry wędrówki narty', 'munte drumeții schi', 'горы походы лыжи', '登山 スキー', '등산 스키'),
  ('cinema', 'cinema recensione film', 'film analysis', 'cine análisis película', 'cinéma analyse film', 'film analyse kino', 'cinema análise filme', 'film analyse', 'analiza filmu kino', 'analiză film cinema', 'разбор фильма кино', '映画 解説', '영화 분석'),
  ('serie-tv-e-anime', 'serie tv anime recensione', 'tv series anime review', 'series anime reseña', 'séries anime critique', 'serien anime review', 'séries anime análise', 'series anime bespreking', 'seriale anime recenzja', 'seriale anime recenzie', 'сериалы аниме обзор', 'ドラマ アニメ 感想', '드라마 애니 리뷰'),
  ('musica', 'musica analisi', 'music analysis', 'música análisis', 'musique analyse', 'musik analyse', 'música análise', 'muziek analyse', 'muzyka analiza', 'muzică analiză', 'музыка разбор', '音楽 解説', '음악 분석'),
  ('libri', 'libri consigli lettura', 'book review', 'libros reseña lectura', 'livres critique lecture', 'bücher rezension', 'livros resenha leitura', 'boeken recensie lezen', 'książki recenzja', 'cărți recenzie', 'книги обзор', '本 紹介 読書', '책 리뷰 독서'),
  ('arte', 'storia dell''arte', 'art history', 'historia del arte', 'histoire de l''art', 'kunstgeschichte', 'história da arte', 'kunstgeschiedenis', 'historia sztuki', 'istoria artei', 'история искусства', '美術史', '미술사'),
  ('design', 'design', 'design explained', 'diseño', 'design', 'design', 'design', 'design vormgeving', 'design projektowanie', 'design grafic', 'дизайн', 'デザイン 解説', '디자인'),
  ('architettura-e-casa', 'architettura casa', 'architecture', 'arquitectura casa', 'architecture maison', 'architektur haus', 'arquitetura casa', 'architectuur huis', 'architektura dom', 'arhitectură casă', 'архитектура дом', '建築 住宅', '건축 집'),
  ('fotografia', 'fotografia', 'photography', 'fotografía', 'photographie', 'fotografie', 'fotografia', 'fotografie tips', 'fotografia porady', 'fotografie sfaturi', 'фотография уроки', '写真 撮り方', '사진 촬영'),
  ('comicita', 'stand up comedy italiana', 'stand up comedy', 'stand up comedy español', 'stand up humour', 'stand up comedy deutsch', 'stand up comédia', 'stand-up comedy nederlands', 'stand-up po polsku', 'stand-up românia', 'стендап', 'お笑い 漫才', '스탠드업 코미디'),
  ('podcast-e-interviste', 'podcast intervista', 'long interview podcast', 'podcast entrevista', 'podcast interview', 'podcast interview deutsch', 'podcast entrevista', 'podcast interview nederlands', 'podcast wywiad', 'podcast interviu', 'подкаст интервью', 'ポッドキャスト 対談', '팟캐스트 인터뷰'),
  ('cucina', 'ricetta cucina', 'cooking recipe', 'receta cocina', 'recette cuisine', 'rezept kochen', 'receita culinária', 'recept koken', 'przepis gotowanie', 'rețetă gătit', 'рецепт готовим', '料理 レシピ', '요리 레시피'),
  ('alimentazione', 'alimentazione nutrizione', 'nutrition science', 'nutrición alimentación', 'nutrition alimentation', 'ernährung gesund', 'nutrição alimentação', 'voeding gezond', 'odżywianie dieta', 'nutriție alimentație', 'питание здоровье', '栄養学 食事', '영양 식단'),
  ('viaggi', 'viaggio documentario', 'travel documentary', 'viaje documental', 'voyage documentaire', 'reise doku', 'viagem documentário', 'reis documentaire', 'podróż dokument', 'călătorie documentar', 'путешествие документальный', '旅行 ドキュメンタリー', '여행 다큐'),
  ('auto-e-moto', 'prova auto', 'car review', 'prueba coche', 'essai voiture', 'auto test fahrbericht', 'teste carro', 'auto test review', 'test samochodu', 'test drive mașină', 'тест драйв', '試乗 レビュー', '자동차 시승기'),
  ('fai-da-te', 'fai da te falegnameria', 'diy woodworking', 'bricolaje carpintería', 'bricolage menuiserie', 'heimwerken holz', 'faça você mesmo marcenaria', 'klussen houtbewerking', 'majsterkowanie stolarka', 'bricolaj tâmplărie', 'своими руками столярка', 'diy 木工', '목공 diy'),
  ('moda-e-bellezza', 'moda stile', 'fashion style', 'moda estilo', 'mode style', 'mode stil', 'moda estilo', 'mode stijl', 'moda styl', 'modă stil', 'мода стиль', 'ファッション 着こなし', '패션 스타일'),
  ('scacchi-e-giochi-da-tavolo', 'scacchi giochi da tavolo', 'chess board games', 'ajedrez juegos de mesa', 'échecs jeux de société', 'schach brettspiele', 'xadrez jogos de tabuleiro', 'schaken bordspellen', 'szachy gry planszowe', 'șah jocuri de societate', 'шахматы настольные игры', 'チェス ボードゲーム', '체스 보드게임'),
  ('lingue', 'imparare le lingue', 'language learning', 'aprender idiomas', 'apprendre les langues', 'sprachen lernen', 'aprender idiomas', 'talen leren', 'nauka języków', 'învățarea limbilor străine', 'изучение языков', '語学 学習', '외국어 공부'),
  ('sfide-ed-esperimenti', 'sfida 24 ore', '24 hour challenge', 'reto 24 horas', 'défi 24 heures', '24 stunden challenge', 'desafio 24 horas', '24 uur challenge', 'wyzwanie 24 godziny', 'provocare 24 de ore', 'челлендж 24 часа', '24時間 チャレンジ', '24시간 챌린지'),
  ('vlog-e-vita-quotidiana', 'vlog vita quotidiana', 'day in my life vlog', 'vlog un día en mi vida', 'vlog une journée dans ma vie', 'vlog mein alltag', 'vlog um dia na minha vida', 'vlog dag uit mijn leven', 'vlog dzień z życia', 'vlog o zi din viața mea', 'влог один день из жизни', '日常 vlog', '일상 브이로그'),
  ('streamer-e-reaction', 'streamer reaction', 'streamer reacts', 'streamer reacciona', 'streamer réagit', 'streamer reagiert', 'streamer reage', 'streamer reageert', 'streamer reaguje', 'streamer reacționează', 'стример реакция', '配信者 リアクション', '스트리머 반응')
) x(id, it, en, es, fr, de, pt, nl, pl, ro, ru, ja, ko) where x.id = t.id;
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
-- Controlli finali: il risultato è la tabella che appare sotto.
create or replace function pg_temp.prova(q text) returns text language plpgsql as $$
declare r text;
begin execute q into r; return r; exception when others then return 'errore: ' || left(sqlerrm, 120); end $$;
select * from (values
  (1, 'Temi (66)', pg_temp.prova('select count(*)::text from public.temi')),
  (2, 'Tabelle della Sala protette (20 su 20)', pg_temp.prova($q$select count(*) filter (where c.relrowsecurity) || ' su ' || count(*) from pg_class c join pg_policy p on p.polrelid = c.oid where p.polname = 'solo_mia'$q$)),
  (3, 'Chiave di YouTube nella cassaforte', pg_temp.prova($q$select case when exists (select 1 from vault.secrets where name = 'sala_youtube') then 'c''è' else 'manca' end$q$)),
  (4, 'Risposta di YouTube con la tua chiave', pg_temp.prova($q$select 'canale letto: ' || (public.yt('channels', '{"part": "snippet", "forHandle": "@veritasium"}') #>> '{items,0,snippet,title}')$q$)),
  (5, 'Ricerca di prova', pg_temp.prova($q$select jsonb_array_length(public.yt('search', '{"part": "id", "type": "video", "q": "matematica", "maxResults": "15"}') -> 'items') || ' video trovati'$q$)),
  (6, 'Lavori a orario accesi (4)', pg_temp.prova($q$select count(*)::text from cron.job where jobname like 'sala-%' and active$q$)),
  (7, 'Spazio usato', pg_temp.prova('select pg_size_pretty(pg_database_size(current_database()))'))
) t(n, controllo, esito) order by n;
