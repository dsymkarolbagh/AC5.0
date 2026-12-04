-- Augustine Championship: schema, rules and row-level security.
-- Every table carries edition_id (except profiles/settings/audit). All times are timestamptz (UTC), shown in IST.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- types
create type app_role       as enum ('super_admin','score_admin','form_admin','team_manager');
create type team_status    as enum ('registered','active','withdrawn','rejected');
create type payment_status as enum ('advance_pending','advance_verified','balance_pending','fully_paid','rejected');
create type payment_kind   as enum ('advance','balance');
create type payment_method as enum ('upi','cash');
create type review_status  as enum ('pending','verified','rejected');
create type player_pos     as enum ('GK','DEF','MID','FWD');
create type doc_kind       as enum ('logo','payment_advance','payment_balance','declaration','player_proof');
create type match_stage    as enum ('group','qf','sf','final');
create type match_status   as enum ('scheduled','live','half_time','finished','confirmed');
create type event_kind     as enum ('goal','own_goal','yellow','red');
create type lineup_role    as enum ('starter','sub');
create type waitlist_status as enum ('waiting','invited','promoted','removed');
create type audience_kind  as enum ('public','team','group','all_teams');

-- ---------------------------------------------------------------- core
create table editions (
  id            uuid primary key default gen_random_uuid(),
  number        text not null unique,                 -- '5.0'
  year          int,
  kickoff_at    timestamptz,
  venue         text,
  venue_area    text,
  map_url       text,
  tagline       text,
  charity_cause text,
  palette       jsonb,                                -- poster inks
  poster_url    text,
  photo_url     text,
  is_current    boolean not null default false,
  results       jsonb,                                -- {champion, runnerUp, goldenBoot} for the archive
  created_at    timestamptz not null default now()
);
create unique index editions_one_current on editions (is_current) where is_current;

create table settings (
  key        text primary key,
  value      jsonb not null,
  is_public  boolean not null default true,           -- false = admins only (e.g. future secrets)
  updated_at timestamptz not null default now()
);

create table groups (
  id           uuid primary key default gen_random_uuid(),
  edition_id   uuid not null references editions on delete cascade,
  name         text not null check (name in ('A','B','C','D')),
  toss_ranking uuid[] not null default '{}',          -- coin-toss order for teams still level after head-to-head
  unique (edition_id, name)
);

create table teams (
  id               uuid primary key default gen_random_uuid(),
  edition_id       uuid not null references editions on delete cascade,
  name             text not null,
  slug             text not null,
  parish           text not null,
  colour_primary   text not null default '#E31837',
  colour_secondary text not null default '#F2E8D2',
  logo_url         text,                              -- public 512px WebP in Storage
  status           team_status not null default 'registered',
  payment_status   payment_status not null default 'advance_pending',
  group_id         uuid references groups on delete set null,
  place_no         int check (place_no between 1 and 16),
  registered_at    timestamptz not null default now(),
  is_demo          boolean not null default false,
  created_at       timestamptz not null default now()
);
create unique index teams_name_unique on teams (edition_id, lower(name));
create unique index teams_slug_unique on teams (edition_id, slug);
create unique index teams_place_unique on teams (edition_id, place_no) where status in ('registered','active');

create table profiles (
  id                   uuid primary key references auth.users on delete cascade,
  role                 app_role not null,
  display_name         text,
  team_id              uuid references teams on delete set null,
  must_change_password boolean not null default false,
  created_at           timestamptz not null default now(),
  check (role = 'team_manager' or team_id is null)
);

-- private registration details (never public)
create table registrations (
  id                 uuid primary key default gen_random_uuid(),
  edition_id         uuid not null references editions on delete cascade,
  team_id            uuid references teams on delete set null,
  team_name          text not null,
  parish             text not null,
  rep_name           text not null,
  rep_whatsapp       text not null check (rep_whatsapp ~ '^\+91[6-9][0-9]{9}$'),
  rep_email          text,
  upi_txn_id         text check (upi_txn_id is null or upi_txn_id ~ '^[A-Za-z0-9]{10,22}$'),
  drive_folder_id    text,
  drive_folder_url   text,
  consent_at         timestamptz not null default now(),
  created_at         timestamptz not null default now(),
  decision_reason    text
);

create table waitlist (
  id              uuid primary key default gen_random_uuid(),
  edition_id      uuid not null references editions on delete cascade,
  registration_id uuid not null references registrations on delete cascade,
  status          waitlist_status not null default 'waiting',
  invited_at      timestamptz,
  created_at      timestamptz not null default now()
);

create table payments (
  id            uuid primary key default gen_random_uuid(),
  edition_id    uuid not null references editions on delete cascade,
  team_id       uuid not null references teams on delete cascade,
  kind          payment_kind not null,
  amount        int not null check (amount > 0),     -- rupees
  method        payment_method not null default 'upi',
  status        review_status not null default 'pending',
  upi_txn_id    text,
  drive_file_id text,
  reject_reason text,
  verified_by   uuid references auth.users,
  verified_at   timestamptz,
  created_at    timestamptz not null default now(),
  check (status <> 'rejected' or reject_reason is not null)
);

create table players (
  id         uuid primary key default gen_random_uuid(),
  edition_id uuid not null references editions on delete cascade,
  team_id    uuid not null references teams on delete cascade,
  full_name  text not null,
  jersey_no  int not null check (jersey_no between 1 and 99),
  position   player_pos not null,
  is_guest   boolean not null default false,       -- from outside the team's parish
  status     review_status not null default 'pending',
  created_at timestamptz not null default now(),
  unique (team_id, jersey_no)
);

create table documents (
  id            uuid primary key default gen_random_uuid(),
  edition_id    uuid not null references editions on delete cascade,
  team_id       uuid not null references teams on delete cascade,
  player_id     uuid references players on delete cascade,
  kind          doc_kind not null,
  drive_file_id text not null,
  drive_url     text,
  status        review_status not null default 'pending',
  reject_reason text,
  uploaded_by   uuid references auth.users,
  created_at    timestamptz not null default now(),
  check (status <> 'rejected' or reject_reason is not null),
  check ((kind = 'player_proof') = (player_id is not null))
);

create table matches (
  id           uuid primary key default gen_random_uuid(),
  edition_id   uuid not null references editions on delete cascade,
  stage        match_stage not null,
  group_id     uuid references groups on delete set null,
  code         text not null,                        -- 'G1'..'G24','QF1'..'QF4','SF1','SF2','F'
  slot_no      int not null check (slot_no between 1 and 31),
  home_team_id uuid references teams on delete set null,
  away_team_id uuid references teams on delete set null,
  home_source  text,                                 -- 'A1','W-QF1' for knockouts
  away_source  text,
  scheduled_at timestamptz not null,                 -- the plan
  kickoff_at   timestamptz not null,                 -- current time after delays/reorders
  status       match_status not null default 'scheduled',
  home_score   int not null default 0 check (home_score >= 0),
  away_score   int not null default 0 check (away_score >= 0),
  pens_home    int check (pens_home >= 0),
  pens_away    int check (pens_away >= 0),
  started_at   timestamptz,
  ended_at     timestamptz,
  unique (edition_id, code),
  unique (edition_id, slot_no) deferrable initially deferred,
  check (stage = 'group' or (pens_home is null) = (pens_away is null)),
  check (stage <> 'group' or (pens_home is null and pens_away is null)),
  check ((stage = 'group') = (group_id is not null))
);

create table lineups (
  id        uuid primary key default gen_random_uuid(),
  match_id  uuid not null references matches on delete cascade,
  team_id   uuid not null references teams on delete cascade,
  player_id uuid not null references players on delete cascade,
  role      lineup_role not null,
  is_gk     boolean not null default false,
  reused    boolean not null default false,          -- copied from last lineup because the manager missed the lock
  created_at timestamptz not null default now(),
  unique (match_id, player_id),
  check (not is_gk or role = 'starter')
);

-- match events count regular time only; penalty shootouts live in matches.pens_*
create table match_events (
  id               uuid primary key default gen_random_uuid(),
  match_id         uuid not null references matches on delete cascade,
  team_id          uuid not null references teams on delete cascade,  -- team credited (for own goals: the team that benefits)
  player_id        uuid references players on delete set null,
  kind             event_kind not null,
  assist_player_id uuid references players on delete set null,
  minute           int check (minute between 0 and 30),
  created_by       uuid references auth.users,
  created_at       timestamptz not null default now(),
  check (assist_player_id is null or kind = 'goal')
);

create table notifications (
  id         uuid primary key default gen_random_uuid(),
  edition_id uuid not null references editions on delete cascade,
  audience   audience_kind not null,
  team_id    uuid references teams on delete cascade,
  group_id   uuid references groups on delete cascade,
  template   text,
  title      text not null,
  body       text not null,
  pinned     boolean not null default false,
  expires_at timestamptz,
  created_by uuid references auth.users,
  created_at timestamptz not null default now(),
  check ((audience = 'team') = (team_id is not null)),
  check ((audience = 'group') = (group_id is not null))
);

create table notification_reads (
  notification_id uuid not null references notifications on delete cascade,
  user_id         uuid not null references auth.users on delete cascade,
  read_at         timestamptz not null default now(),
  primary key (notification_id, user_id)
);

create table audit_log (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  actor     uuid,
  action    text not null,
  entity    text not null,
  entity_id text,
  before    jsonb,
  after     jsonb
);

create index on teams (edition_id, status);
create index on players (team_id);
create index on documents (team_id);
create index on matches (edition_id, kickoff_at);
create index on match_events (match_id);
create index on lineups (match_id, team_id);
create index on notifications (edition_id, created_at desc);
create index on audit_log (at desc);

-- ---------------------------------------------------------------- helpers
create or replace function current_edition_id() returns uuid
language sql stable as $$ select id from editions where is_current limit 1 $$;

create or replace function my_role() returns app_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function my_team_id() returns uuid
language sql stable security definer set search_path = public as $$
  select team_id from profiles where id = auth.uid() and role = 'team_manager'
$$;

create or replace function has_role(variadic roles app_role[]) returns boolean
language sql stable as $$ select coalesce(my_role() = any(roles), false) $$;

create or replace function is_super() returns boolean
language sql stable as $$ select has_role('super_admin') $$;

create or replace function setting(k text) returns jsonb
language sql stable security definer set search_path = public as $$ select value from settings where key = k $$;

create or replace function roster_locked() returns boolean
language sql stable as $$
  select coalesce(now() >= (setting('roster_lock_at') #>> '{}')::timestamptz, false)
$$;

-- ---------------------------------------------------------------- audit trigger
create or replace function audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare b jsonb; a jsonb;
begin
  if tg_op <> 'INSERT' then b := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then a := to_jsonb(new); end if;
  if tg_op = 'UPDATE' and b = a then return new; end if;
  insert into audit_log(actor, action, entity, entity_id, before, after)
  values (auth.uid(), lower(tg_op), tg_table_name, coalesce(a->>'id', b->>'id', a->>'key', b->>'key'), b, a);
  return coalesce(new, old);
end $$;

do $$ declare t text; begin
  foreach t in array array['settings','editions','teams','registrations','waitlist','payments','players','documents','groups','matches','match_events','notifications','profiles']
  loop execute format('create trigger audit_%1$s after insert or update or delete on %1$s for each row execute function audit_row()', t); end loop;
end $$;

-- ---------------------------------------------------------------- rule triggers
-- squad: max 8 players, max 2 guests; roster edits by managers close at roster_lock_at
create or replace function check_squad() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; g int;
begin
  if tg_op <> 'DELETE' then
    select count(*), count(*) filter (where is_guest) into n, g from players where team_id = new.team_id and id <> new.id;
    if n + 1 > 8 then raise exception 'A squad can have at most 8 players.' using errcode = 'P0001'; end if;
    if new.is_guest and g + 1 > 2 then raise exception 'At most 2 players can come from outside the team''s parish.' using errcode = 'P0001'; end if;
  end if;
  if my_role() = 'team_manager' and roster_locked() then
    raise exception 'The roster is locked. Ask the Form Admin to make changes.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
create trigger players_squad before insert or update or delete on players for each row execute function check_squad();

-- managers may only edit name/number/position/guest flag; review status is the Form Admin's
create or replace function guard_player_status() returns trigger
language plpgsql as $$
begin
  if my_role() = 'team_manager' and new.status is distinct from old.status then
    raise exception 'Only the Form Admin can verify players.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger players_status_guard before update on players for each row execute function guard_player_status();

-- matches: only the Super Admin may reorder (slot/schedule) or change teams; locked once live/finished
create or replace function guard_match() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not is_super() and auth.uid() is not null then
    if new.slot_no is distinct from old.slot_no or new.scheduled_at is distinct from old.scheduled_at
       or new.home_team_id is distinct from old.home_team_id or new.away_team_id is distinct from old.away_team_id
       or new.stage is distinct from old.stage or new.group_id is distinct from old.group_id then
      raise exception 'Only the Super Admin can reorder or edit fixtures.' using errcode = '42501';
    end if;
  end if;
  if old.status in ('live','half_time','finished','confirmed') and new.slot_no is distinct from old.slot_no then
    raise exception 'Live and completed matches cannot be moved.' using errcode = 'P0001';
  end if;
  if new.stage = 'group' and (new.pens_home is not null or new.pens_away is not null) then
    raise exception 'Group matches have no penalties: a draw stands.' using errcode = 'P0001';
  end if;
  if new.status = 'confirmed' and new.stage <> 'group' and new.home_score = new.away_score
     and (new.pens_home is null or new.pens_home = new.pens_away) then
    raise exception 'A drawn knockout needs a penalty shootout winner.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger matches_guard before update on matches for each row execute function guard_match();

-- a knockout can never be slotted before the matches that feed it
create or replace function check_feeders() returns trigger
language plpgsql as $$
declare bad text;
begin
  select k.code into bad
  from matches k join matches f on f.edition_id = k.edition_id
  where k.edition_id = coalesce(new.edition_id, old.edition_id) and k.stage <> 'group'
    and f.slot_no >= k.slot_no
    and ( (k.stage = 'qf' and f.stage = 'group')
       or f.code in (substring(k.home_source from 3), substring(k.away_source from 3)) )
  limit 1;
  if bad is not null then raise exception 'Knockout % cannot come before its feeder matches.', bad using errcode = 'P0001'; end if;
  return null;
end $$;
create constraint trigger matches_feeders after insert or update of slot_no on matches
  deferrable initially deferred for each row execute function check_feeders();

-- events must belong to a team playing that match; scorer/assist from that team (own goals: from the opponent)
create or replace function check_event() returns trigger
language plpgsql as $$
declare m matches; scorer_team uuid; assist_team uuid;
begin
  select * into m from matches where id = new.match_id;
  if new.team_id not in (m.home_team_id, m.away_team_id) then raise exception 'That team is not in this match.' using errcode = 'P0001'; end if;
  if new.player_id is not null then
    select team_id into scorer_team from players where id = new.player_id;
    if (new.kind = 'own_goal' and scorer_team = new.team_id) or (new.kind <> 'own_goal' and scorer_team <> new.team_id) then
      raise exception 'Player and team do not match for this event.' using errcode = 'P0001'; end if;
  end if;
  if new.assist_player_id is not null then
    select team_id into assist_team from players where id = new.assist_player_id;
    if assist_team <> new.team_id or new.assist_player_id = new.player_id then raise exception 'Invalid assist.' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
create trigger match_events_check before insert or update on match_events for each row execute function check_event();

-- ---------------------------------------------------------------- lineups (submitted through a function, never directly by managers)
create or replace function submit_lineup(p_match uuid, p_starters uuid[], p_gk uuid, p_subs uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare m matches; t uuid := my_team_id(); n int;
begin
  if t is null and not has_role('super_admin','form_admin') then raise exception 'Not allowed.' using errcode = '42501'; end if;
  select * into m from matches where id = p_match;
  if not found then raise exception 'Match not found.'; end if;
  if t is null then t := (select team_id from players where id = p_gk); end if;
  if t not in (m.home_team_id, m.away_team_id) then raise exception 'Your team is not in this match.' using errcode = '42501'; end if;
  if my_role() = 'team_manager' and now() >= m.kickoff_at - interval '15 minutes' then
    raise exception 'Lineups lock 15 minutes before kick-off.' using errcode = 'P0001'; end if;
  if cardinality(p_starters) <> 6 then raise exception 'Pick exactly 6 starters.' using errcode = 'P0001'; end if;
  if not p_gk = any(p_starters) then raise exception 'The goalkeeper must be one of the starters.' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_subs), 0) > 2 then raise exception 'At most 2 substitutes.' using errcode = 'P0001'; end if;
  if p_starters && coalesce(p_subs, '{}') then raise exception 'A player cannot start and be a substitute.' using errcode = 'P0001'; end if;
  select count(distinct id) into n from players where team_id = t and id = any(p_starters || coalesce(p_subs, '{}'));
  if n <> cardinality(p_starters) + coalesce(cardinality(p_subs), 0) then raise exception 'All players must be from your squad.' using errcode = 'P0001'; end if;
  delete from lineups where match_id = p_match and team_id = t;
  insert into lineups(match_id, team_id, player_id, role, is_gk)
    select p_match, t, x, 'starter'::lineup_role, x = p_gk from unnest(p_starters) x
    union all select p_match, t, x, 'sub'::lineup_role, false from unnest(coalesce(p_subs, '{}')) x;
end $$;

-- ---------------------------------------------------------------- public views (computed from results, never typed in)
create view public_slot_status with (security_invoker = false) as
  select e.id as edition_id,
         (select count(*) from teams t where t.edition_id = e.id and t.status in ('registered','active'))::int as taken,
         coalesce((setting('team_cap') #>> '{}')::int, 16) as cap,
         (select count(*) from waitlist w where w.edition_id = e.id and w.status = 'waiting')::int as waiting
  from editions e;

create view standings with (security_invoker = true) as
with res as (
  select m.edition_id, m.group_id, m.id as match_id, m.kickoff_at, x.team_id, x.opp_id, x.gf, x.ga
  from matches m
  cross join lateral (values (m.home_team_id, m.away_team_id, m.home_score, m.away_score),
                             (m.away_team_id, m.home_team_id, m.away_score, m.home_score)) as x(team_id, opp_id, gf, ga)
  where m.stage = 'group' and m.status = 'confirmed'
),
base as (
  select t.edition_id, t.group_id, t.id as team_id,
    count(r.match_id)::int as p,
    count(*) filter (where r.gf > r.ga)::int as w,
    count(*) filter (where r.gf = r.ga)::int as d,
    count(*) filter (where r.gf < r.ga)::int as l,
    coalesce(sum(r.gf), 0)::int as gf,
    coalesce(sum(r.ga), 0)::int as ga
  from teams t left join res r on r.team_id = t.id
  where t.group_id is not null and t.status = 'active'
  group by t.edition_id, t.group_id, t.id
),
pts as (select *, gf - ga as gd, 3 * w + d as pts from base),
h2h as ( -- mini-league among teams level on points, GD and GF
  select a.team_id, coalesce(sum(case when r.gf > r.ga then 3 when r.gf = r.ga then 1 else 0 end), 0)::int as h2h_pts
  from pts a
  join pts b on b.group_id = a.group_id and b.team_id <> a.team_id and b.pts = a.pts and b.gd = a.gd and b.gf = a.gf
  join res r on r.team_id = a.team_id and r.opp_id = b.team_id
  group by a.team_id
),
form as (
  select team_id, string_agg(case when gf > ga then 'W' when gf = ga then 'D' else 'L' end, '' order by kickoff_at desc) as all_form
  from res group by team_id
)
select p.edition_id, p.group_id, g.name as group_name, p.team_id, p.p, p.w, p.d, p.l, p.gf, p.ga, p.gd, p.pts,
       coalesce(h.h2h_pts, 0) as h2h_pts, left(coalesce(f.all_form, ''), 3) as last3,
       rank() over (partition by p.group_id order by p.pts desc, p.gd desc, p.gf desc, coalesce(h.h2h_pts, 0) desc,
                    coalesce(array_position(g.toss_ranking, p.team_id), 99)) as pos
from pts p join groups g on g.id = p.group_id
left join h2h h on h.team_id = p.team_id
left join form f on f.team_id = p.team_id;

create view leaderboard_goals with (security_invoker = true) as
  select m.edition_id, e.player_id, count(*)::int as goals
  from match_events e join matches m on m.id = e.match_id
  where e.kind = 'goal' and e.player_id is not null and m.status in ('live','half_time','finished','confirmed')
  group by m.edition_id, e.player_id;

create view leaderboard_assists with (security_invoker = true) as
  select m.edition_id, e.assist_player_id as player_id, count(*)::int as assists
  from match_events e join matches m on m.id = e.match_id
  where e.kind = 'goal' and e.assist_player_id is not null and m.status in ('finished','confirmed','live','half_time')
  group by m.edition_id, e.assist_player_id;

-- clean sheet: the starting GK, when the opponent scored 0 in a confirmed match
create view leaderboard_clean_sheets with (security_invoker = true) as
  select m.edition_id, l.player_id, count(*)::int as clean_sheets
  from lineups l join matches m on m.id = l.match_id
  where l.is_gk and l.role = 'starter' and m.status = 'confirmed'
    and ((l.team_id = m.home_team_id and m.away_score = 0) or (l.team_id = m.away_team_id and m.home_score = 0))
  group by m.edition_id, l.player_id;

-- ---------------------------------------------------------------- row-level security
alter table editions           enable row level security;
alter table settings           enable row level security;
alter table groups             enable row level security;
alter table teams              enable row level security;
alter table profiles           enable row level security;
alter table registrations      enable row level security;
alter table waitlist           enable row level security;
alter table payments           enable row level security;
alter table players            enable row level security;
alter table documents          enable row level security;
alter table matches            enable row level security;
alter table lineups            enable row level security;
alter table match_events       enable row level security;
alter table notifications      enable row level security;
alter table notification_reads enable row level security;
alter table audit_log          enable row level security;

-- editions, groups: public read, Super writes
create policy "read editions" on editions for select using (true);
create policy "super editions" on editions for all using (is_super()) with check (is_super());
create policy "read groups" on groups for select using (true);
create policy "super groups" on groups for all using (is_super()) with check (is_super());

-- settings: public keys readable by all; Super writes
create policy "read settings" on settings for select using (is_public or has_role('super_admin','form_admin','score_admin'));
create policy "super settings" on settings for all using (is_super()) with check (is_super());

-- teams: public read of active/registered teams; Super all; Form updates (verify, withdraw)
create policy "read teams" on teams for select using (status in ('registered','active') or has_role('super_admin','form_admin') or id = my_team_id());
create policy "super teams" on teams for all using (is_super()) with check (is_super());
create policy "form update teams" on teams for update using (has_role('form_admin')) with check (has_role('form_admin'));

-- profiles: own row; Super all; Form can see managers
create policy "own profile" on profiles for select using (id = auth.uid() or is_super() or (has_role('form_admin') and role = 'team_manager'));
create policy "super profiles" on profiles for all using (is_super()) with check (is_super());

-- registrations, waitlist: Form/Super; managers read their own registration
create policy "staff registrations" on registrations for all using (has_role('super_admin','form_admin')) with check (has_role('super_admin','form_admin'));
create policy "own registration" on registrations for select using (team_id = my_team_id());
create policy "staff waitlist" on waitlist for all using (has_role('super_admin','form_admin')) with check (has_role('super_admin','form_admin'));

-- payments: Form/Super; managers read their own
create policy "staff payments" on payments for all using (has_role('super_admin','form_admin')) with check (has_role('super_admin','form_admin'));
create policy "own payments" on payments for select using (team_id = my_team_id());

-- players: public read (names, numbers, positions); managers edit their own squad; Form/Super all
create policy "read players" on players for select using (true);
create policy "staff players" on players for all using (has_role('super_admin','form_admin')) with check (has_role('super_admin','form_admin'));
create policy "manager insert players" on players for insert with check (team_id = my_team_id() and status = 'pending');
create policy "manager update players" on players for update using (team_id = my_team_id()) with check (team_id = my_team_id());
create policy "manager delete players" on players for delete using (team_id = my_team_id());

-- documents: never public; managers read/add their own
create policy "staff documents" on documents for all using (has_role('super_admin','form_admin')) with check (has_role('super_admin','form_admin'));
create policy "own documents read" on documents for select using (team_id = my_team_id());
create policy "own documents add" on documents for insert with check (team_id = my_team_id() and status = 'pending');

-- matches: public read; Super all; Score updates (guard_match blocks reorders)
create policy "read matches" on matches for select using (true);
create policy "super matches" on matches for all using (is_super()) with check (is_super());
create policy "score update matches" on matches for update using (has_role('score_admin')) with check (has_role('score_admin'));

-- lineups: public once locked; own team and staff anytime; written via submit_lineup()
create policy "read lineups" on lineups for select using (
  team_id = my_team_id() or has_role('super_admin','form_admin','score_admin')
  or exists (select 1 from matches m where m.id = match_id and now() >= m.kickoff_at - interval '15 minutes'));
create policy "super lineups" on lineups for all using (is_super()) with check (is_super());

-- match events: public read; Score/Super write
create policy "read events" on match_events for select using (true);
create policy "score events" on match_events for all using (has_role('super_admin','score_admin')) with check (has_role('super_admin','score_admin'));

-- notifications: public ones for all; managers see theirs; Super/Form write
create policy "read public notifications" on notifications for select using (
  (audience = 'public' and (expires_at is null or expires_at > now()))
  or has_role('super_admin','form_admin')
  or (my_team_id() is not null and (audience = 'all_teams' or team_id = my_team_id()
      or group_id = (select group_id from teams where id = my_team_id()))));
create policy "staff notifications" on notifications for all using (has_role('super_admin','form_admin')) with check (has_role('super_admin','form_admin'));

create policy "own reads" on notification_reads for select using (user_id = auth.uid() or has_role('super_admin','form_admin'));
create policy "mark read" on notification_reads for insert with check (user_id = auth.uid());

-- audit log: Super reads; rows only come from triggers
create policy "super audit" on audit_log for select using (is_super());

-- ---------------------------------------------------------------- grants
grant usage on schema public to anon, authenticated;
grant select on editions, settings, groups, teams, players, matches, lineups, match_events, notifications,
  public_slot_status, standings, leaderboard_goals, leaderboard_assists, leaderboard_clean_sheets to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on audit_log from authenticated;
grant execute on function submit_lineup(uuid, uuid[], uuid, uuid[]) to authenticated;

-- realtime for the live ticker, scores and slot tiles
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table matches, match_events, teams, notifications;
  end if;
end $$;
