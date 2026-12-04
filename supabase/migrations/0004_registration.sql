-- Phase 3: online registration, waitlist, payment proof and team files.
-- Run after 0001–0003. Safe to run once; re-running fails on the "add column" lines.

-- ---------------------------------------------------------------- registrations: what the form sends
alter table registrations
  add column colour_primary   text not null default '#E31837' check (colour_primary   ~ '^#[0-9A-Fa-f]{6}$'),
  add column colour_secondary text not null default '#0B192C' check (colour_secondary ~ '^#[0-9A-Fa-f]{6}$'),
  add column logo_url         text,                -- public 512px WebP (Storage bucket team-logos)
  add column logo_path        text,                -- path in team-logos
  add column payment_path     text,                -- private screenshot (Storage bucket team-files)
  add column status           text not null default 'placed'
                              check (status in ('placed','waitlisted','withdrawn','rejected')),
  add column ip_hash          text;                -- hashed IP, only for the rate limit

-- one live entry per team name (placed or waiting); the same parish may enter several teams
create unique index registrations_name_live on registrations (edition_id, lower(team_name))
  where status in ('placed','waitlisted');
create index on registrations (ip_hash, created_at);
create index on registrations (edition_id, created_at);

alter table payments add column file_path text;    -- private screenshot path in team-files

-- ---------------------------------------------------------------- helpers
create or replace function slugify(t text) returns text
language sql immutable as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(lower(t), '[^a-z0-9]+', '-', 'g')), ''), 'team')
$$;

-- lowest free place number, or null when all places are taken. Call inside the registration lock.
create or replace function free_place(ed uuid) returns int
language sql stable security definer set search_path = public as $$
  select min(g) from generate_series(1, coalesce((setting('team_cap') #>> '{}')::int, 16)) g
  where not exists (select 1 from teams t where t.edition_id = ed and t.place_no = g and t.status in ('registered','active'))
$$;

-- creates the team for a registration at a given place (registration lock must be held)
create or replace function place_team(r registrations, p_place int) returns uuid
language plpgsql security definer set search_path = public as $$
declare s text := slugify(r.team_name); base text := slugify(r.team_name); n int := 1; tid uuid;
begin
  while exists (select 1 from teams where edition_id = r.edition_id and slug = s) loop
    n := n + 1; s := base || '-' || n;
  end loop;
  insert into teams (edition_id, name, slug, parish, colour_primary, colour_secondary, logo_url, place_no, status, payment_status)
  values (r.edition_id, r.team_name, s, r.parish, r.colour_primary, r.colour_secondary, r.logo_url, p_place, 'registered', 'advance_pending')
  returning id into tid;
  update registrations set team_id = tid, status = 'placed' where id = r.id;
  insert into payments (edition_id, team_id, kind, amount, method, status, upi_txn_id, file_path)
  values (r.edition_id, tid, 'advance', 1000, 'upi', 'pending', r.upi_txn_id, r.payment_path);
  return tid;
end $$;

-- ---------------------------------------------------------------- register_team
-- First come, first served by server time. An advisory lock makes registrations for one edition
-- run one at a time, so the last place is taken exactly once and a 17th team goes to the waitlist.
-- Called only from the server (service role) after the form is checked there.
create or replace function register_team(
  p_id uuid, p_team text, p_parish text, p_c1 text, p_c2 text, p_logo_url text, p_logo_path text,
  p_rep text, p_whatsapp text, p_email text, p_utr text, p_payment_path text, p_ip_hash text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  ed uuid := current_edition_id();
  place int; tid uuid; pos int; r registrations;
begin
  if ed is null then raise exception 'no_edition'; end if;
  if not coalesce((setting('registration_open') #>> '{}')::boolean, true) then raise exception 'closed'; end if;
  if length(trim(p_team)) < 2 or length(trim(p_team)) > 40 then raise exception 'bad_team'; end if;
  if p_ip_hash is not null and
     (select count(*) from registrations where ip_hash = p_ip_hash and created_at > now() - interval '1 hour') >= 5
  then raise exception 'rate_limited'; end if;

  perform pg_advisory_xact_lock(hashtext('ac-register:' || ed::text));

  if exists (select 1 from registrations where edition_id = ed and lower(team_name) = lower(trim(p_team)) and status in ('placed','waitlisted'))
     or exists (select 1 from teams where edition_id = ed and lower(name) = lower(trim(p_team)))
  then raise exception 'name_taken'; end if;

  place := free_place(ed);
  if place is not null and (p_utr is null or p_payment_path is null) then raise exception 'payment_required'; end if;

  insert into registrations (id, edition_id, team_name, parish, colour_primary, colour_secondary, logo_url, logo_path,
                             rep_name, rep_whatsapp, rep_email, upi_txn_id, payment_path, ip_hash, status)
  values (p_id, ed, trim(p_team), trim(p_parish), p_c1, p_c2, p_logo_url, p_logo_path,
          trim(p_rep), p_whatsapp, nullif(trim(p_email), ''), p_utr, p_payment_path, p_ip_hash,
          case when place is null then 'waitlisted' else 'placed' end)
  returning * into r;

  if place is not null then
    tid := place_team(r, place);
    return jsonb_build_object('kind', 'place', 'place', place, 'team_id', tid,
                              'slug', (select slug from teams where id = tid));
  end if;

  insert into waitlist (edition_id, registration_id) values (ed, r.id);
  select count(*) into pos from waitlist where edition_id = ed and status = 'waiting';
  return jsonb_build_object('kind', 'waitlist', 'position', pos, 'paid', p_utr is not null);
end $$;
revoke execute on function register_team(uuid,text,text,text,text,text,text,text,text,text,text,text,text) from public, anon, authenticated;

-- ---------------------------------------------------------------- promote_waitlist (Super Admin)
create or replace function promote_waitlist(p_waitlist uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w waitlist; r registrations; place int; tid uuid;
begin
  if not is_super() and auth.uid() is not null then raise exception 'Only the Super Admin can promote from the waitlist.' using errcode = '42501'; end if;
  select * into w from waitlist where id = p_waitlist;
  if w is null or w.status not in ('waiting','invited') then raise exception 'That team is no longer waiting.'; end if;
  perform pg_advisory_xact_lock(hashtext('ac-register:' || w.edition_id::text));
  place := free_place(w.edition_id);
  if place is null then raise exception 'All places are taken. Withdraw a team first.'; end if;
  select * into r from registrations where id = w.registration_id;
  if exists (select 1 from teams where edition_id = r.edition_id and lower(name) = lower(r.team_name))
  then raise exception 'A team with this name already exists.'; end if;
  tid := place_team(r, place);
  update waitlist set status = 'promoted' where id = w.id;
  return jsonb_build_object('place', place, 'team_id', tid);
end $$;
revoke execute on function promote_waitlist(uuid) from public, anon;
grant execute on function promote_waitlist(uuid) to authenticated;

-- ---------------------------------------------------------------- remove_team (Super Admin): withdraw or reject, frees the place
create or replace function remove_team(p_team uuid, p_kind text, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_super() and auth.uid() is not null then raise exception 'Only the Super Admin can withdraw or reject a team.' using errcode = '42501'; end if;
  if p_kind not in ('withdrawn','rejected') then raise exception 'bad kind'; end if;
  if length(coalesce(trim(p_reason), '')) < 3 then raise exception 'A reason is required.'; end if;
  update teams set status = p_kind::team_status, place_no = null where id = p_team and status in ('registered','active');
  if not found then raise exception 'That team is not holding a place.'; end if;
  update registrations set status = p_kind, decision_reason = trim(p_reason) where team_id = p_team;
end $$;
revoke execute on function remove_team(uuid, text, text) from public, anon;
grant execute on function remove_team(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------- public counts
create or replace view public_slot_status with (security_invoker = false) as
  select e.id as edition_id,
         (select count(*) from teams t where t.edition_id = e.id and t.status in ('registered','active'))::int as taken,
         coalesce((setting('team_cap') #>> '{}')::int, 16) as cap,
         (select count(*) from waitlist w where w.edition_id = e.id and w.status = 'waiting')::int as waiting
  from editions e;
grant select on public_slot_status to anon, authenticated;

-- ---------------------------------------------------------------- storage
-- team-logos: public 512px WebP logos. team-files: private payment screenshots (signed links for admins only).
do $$ begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('team-logos', 'team-logos', true, 2097152, array['image/webp','image/png','image/jpeg']),
           ('team-files', 'team-files', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
    on conflict (id) do nothing;
  end if;
end $$;

grant execute on all functions in schema public to service_role;
