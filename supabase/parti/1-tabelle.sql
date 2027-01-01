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
