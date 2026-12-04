-- Phase 5: group draw, schedule, reordering, cascade delays, Match Control, automatic knockouts.
-- Run after 0005.

-- ---------------------------------------------------------------- system updates
-- Triggers below change fixtures on behalf of the rules (scores from events, knockout winners).
-- They set ac.system so guard_match lets them through even when a Score Admin caused them.
create or replace function guard_match() returns trigger
language plpgsql security definer set search_path = public as $$
declare sys boolean := coalesce(current_setting('ac.system', true), '') = 'on';
begin
  if not sys and not is_super() and auth.uid() is not null then
    if new.slot_no is distinct from old.slot_no or new.scheduled_at is distinct from old.scheduled_at
       or new.home_team_id is distinct from old.home_team_id or new.away_team_id is distinct from old.away_team_id
       or new.stage is distinct from old.stage or new.group_id is distinct from old.group_id then
      raise exception 'Only the Super Admin can reorder or edit fixtures.' using errcode = '42501';
    end if;
    if new.home_score is distinct from old.home_score or new.away_score is distinct from old.away_score then
      raise exception 'Scores come from goals: add or remove a goal instead.' using errcode = 'P0001';
    end if;
  end if;
  if old.status in ('live','half_time','finished','confirmed') and new.slot_no is distinct from old.slot_no then
    raise exception 'Live and completed matches cannot be moved.' using errcode = 'P0001';
  end if;
  if new.stage = 'group' and (new.pens_home is not null or new.pens_away is not null) then
    raise exception 'Group matches have no penalties: a draw stands.' using errcode = 'P0001';
  end if;
  if new.stage <> 'group' and new.pens_home is not null and new.home_score <> new.away_score then
    raise exception 'Penalties only decide a drawn knockout.' using errcode = 'P0001';
  end if;
  if new.status = 'confirmed' and new.stage <> 'group' and new.home_score = new.away_score
     and (new.pens_home is null or new.pens_home = new.pens_away) then
    raise exception 'A drawn knockout needs a penalty shootout winner.' using errcode = 'P0001';
  end if;
  if new.status = 'confirmed' and (new.home_team_id is null or new.away_team_id is null) then
    raise exception 'Both teams must be known before a result is confirmed.' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- events only while a match is being played or before it is confirmed
create or replace function check_event() returns trigger
language plpgsql as $$
declare m matches; scorer_team uuid; assist_team uuid;
begin
  select * into m from matches where id = new.match_id;
  if m.status not in ('live','half_time','finished') then
    raise exception 'Events can only be added to a match that has started and is not confirmed.' using errcode = 'P0001'; end if;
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

create or replace function guard_event_delete() returns trigger
language plpgsql as $$
begin
  if (select status from matches where id = old.match_id) = 'confirmed' then
    raise exception 'This result is confirmed. Re-open the match to change it.' using errcode = 'P0001'; end if;
  return old;
end $$;
create trigger match_events_delete_guard before delete on match_events for each row execute function guard_event_delete();

-- ---------------------------------------------------------------- scores always come from goals (shootouts live in pens_*)
create or replace function sync_score() returns trigger
language plpgsql security definer set search_path = public as $$
declare mid uuid := coalesce(new.match_id, old.match_id); m matches;
begin
  select * into m from matches where id = mid;
  if m is null then return null; end if;
  perform set_config('ac.system', 'on', true);
  update matches set
    home_score = (select count(*) from match_events where match_id = mid and team_id = m.home_team_id and kind in ('goal','own_goal')),
    away_score = (select count(*) from match_events where match_id = mid and team_id = m.away_team_id and kind in ('goal','own_goal'))
  where id = mid;
  perform set_config('ac.system', '', true);
  return null;
end $$;
create trigger match_events_score after insert or update or delete on match_events for each row execute function sync_score();

-- ---------------------------------------------------------------- knockouts fill themselves
-- 'A1' = winner of group A once all its matches are confirmed and the place is decided (ties need the coin toss);
-- 'W-QF1' = winner of QF1 once confirmed.
create or replace function resolve_source(ed uuid, src text) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare g groups; want int; m matches; n int; tid uuid;
begin
  if src ~ '^[A-D][12]$' then
    select * into g from groups where edition_id = ed and name = left(src, 1);
    if g is null then return null; end if;
    if exists (select 1 from matches where group_id = g.id and status <> 'confirmed')
       or not exists (select 1 from matches where group_id = g.id) then return null; end if;
    want := right(src, 1)::int;
    select count(*), min(st.team_id::text)::uuid into n, tid from standings st where st.group_id = g.id and st.pos = want;
    return case when n = 1 then tid end;
  elsif src ~ '^W-' then
    select * into m from matches where edition_id = ed and code = substr(src, 3);
    if m is null or m.status <> 'confirmed' then return null; end if;
    if m.home_score > m.away_score or (m.home_score = m.away_score and m.pens_home > m.pens_away) then return m.home_team_id; end if;
    return m.away_team_id;
  end if;
  return null;
end $$;

create or replace function fill_knockouts(ed uuid) returns void
language plpgsql security definer set search_path = public as $$
declare k matches; h uuid; a uuid;
begin
  perform set_config('ac.system', 'on', true);
  for k in select * from matches where edition_id = ed and stage <> 'group' and status = 'scheduled' order by slot_no loop
    h := resolve_source(ed, k.home_source); a := resolve_source(ed, k.away_source);
    if h is distinct from k.home_team_id or a is distinct from k.away_team_id then
      update matches set home_team_id = h, away_team_id = a where id = k.id;
    end if;
  end loop;
  perform set_config('ac.system', '', true);
end $$;

create or replace function on_result_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform fill_knockouts(new.edition_id);
  return null;
end $$;
create trigger matches_advance after update of status on matches for each row
  when (new.status = 'confirmed' or old.status = 'confirmed') execute function on_result_change();

create or replace function on_toss_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform fill_knockouts(new.edition_id);
  return null;
end $$;
create trigger groups_toss after update of toss_ranking on groups for each row execute function on_toss_change();

-- ---------------------------------------------------------------- draw (Super Admin)
-- p_assign: {"<team uuid>": "A", ...}. 4 teams per group, only teams whose advance is verified.
create or replace function save_draw(p_assign jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare ed uuid := current_edition_id(); k text; bad int;
begin
  if not is_super() and auth.uid() is not null then raise exception 'Only the Super Admin can make the draw.' using errcode = '42501'; end if;
  if exists (select 1 from matches where edition_id = ed) then
    raise exception 'The schedule already exists. Clear it before changing the draw.'; end if;
  select count(*) into bad from jsonb_each_text(p_assign) x
    where x.value not in ('A','B','C','D')
       or not exists (select 1 from teams t where t.id = x.key::uuid and t.edition_id = ed and t.status in ('registered','active')
                      and t.payment_status in ('advance_verified','balance_pending','fully_paid'));
  if bad > 0 then raise exception 'Only teams with a verified advance can be drawn, into groups A–D.'; end if;
  if (select count(*) from (select value from jsonb_each_text(p_assign) group by value having count(*) <> 4) z) > 0
     or (select count(distinct value) from jsonb_each_text(p_assign)) <> 4 then
    raise exception 'Each group needs exactly 4 teams.'; end if;
  update teams set group_id = null, status = 'registered' where edition_id = ed and status = 'active';
  for k in select key from jsonb_each_text(p_assign) loop
    update teams set status = 'active',
      group_id = (select id from groups where edition_id = ed and name = p_assign->>k)
    where id = k::uuid;
  end loop;
  update groups set toss_ranking = '{}' where edition_id = ed;
end $$;

create or replace function clear_schedule() returns void
language plpgsql security definer set search_path = public as $$
declare ed uuid := current_edition_id();
begin
  if not is_super() and auth.uid() is not null then raise exception 'Only the Super Admin can clear the schedule.' using errcode = '42501'; end if;
  if exists (select 1 from matches where edition_id = ed and status <> 'scheduled') then
    raise exception 'Matches have already been played; the schedule can no longer be cleared.'; end if;
  delete from matches where edition_id = ed;
end $$;

-- ---------------------------------------------------------------- reorder (Super Admin): times belong to slots
-- p_order: every match id of the edition, in the new slot order (index 1 = Match 1).
create or replace function reorder_matches(p_order uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare ed uuid := current_edition_id(); slots record; i int; m matches; old_order uuid[]; moved int := 0;
  sched timestamptz[]; kick timestamptz[]; t uuid; opp text; oldt timestamptz;
begin
  if not is_super() and auth.uid() is not null then raise exception 'Only the Super Admin can reorder matches.' using errcode = '42501'; end if;
  select array_agg(id order by slot_no), array_agg(scheduled_at order by slot_no), array_agg(kickoff_at order by slot_no)
    into old_order, sched, kick from matches where edition_id = ed;
  if cardinality(p_order) <> cardinality(old_order) or exists (select unnest(p_order) except select unnest(old_order)) then
    raise exception 'The new order must contain every match exactly once.'; end if;
  insert into settings (key, value, is_public) values ('last_reorder', to_jsonb(old_order), false)
    on conflict (key) do update set value = excluded.value, updated_at = now();
  for i in 1..cardinality(p_order) loop
    select * into m from matches where id = p_order[i];
    if m.slot_no = i then continue; end if;
    if m.status <> 'scheduled' then raise exception 'Match % is live or finished and cannot be moved.', m.code; end if;
    oldt := m.kickoff_at;
    update matches set slot_no = i, scheduled_at = sched[i], kickoff_at = kick[i] where id = m.id;
    moved := moved + 1;
    -- tell both managers when their kick-off time changed
    if kick[i] <> oldt then
      foreach t in array array[m.home_team_id, m.away_team_id] loop
        continue when t is null;
        select name into opp from teams where id = case when t = m.home_team_id then m.away_team_id else m.home_team_id end;
        insert into notifications (edition_id, audience, team_id, template, title, body, created_by)
        values (ed, 'team', t, 'reorder', 'Your match time changed',
                format('Your match %s vs %s moved from %s to %s.', m.code, coalesce(opp, 'TBC'),
                       to_char(oldt at time zone 'Asia/Kolkata', 'HH24:MI'), to_char(kick[i] at time zone 'Asia/Kolkata', 'HH24:MI')),
                auth.uid());
      end loop;
    end if;
  end loop;
  return moved;  -- the knockout-before-feeder check runs at commit (check_feeders) and undoes everything if broken
end $$;

-- ---------------------------------------------------------------- cascade delay (Score/Super Admin)
-- Shifts the given match (if not started) and every later match by p_minutes. Negative = bring forward, never earlier than planned.
create or replace function delay_from(p_match uuid, p_minutes int, p_include_self boolean default true) returns int
language plpgsql security definer set search_path = public as $$
declare m matches; n int; first_slot int;
begin
  if not has_role('super_admin','score_admin') and auth.uid() is not null then raise exception 'Only Score or Super Admins can delay matches.' using errcode = '42501'; end if;
  if p_minutes = 0 or abs(p_minutes) > 240 then raise exception 'Choose a delay between 1 and 240 minutes.'; end if;
  select * into m from matches where id = p_match;
  if m is null then raise exception 'Match not found.'; end if;
  first_slot := case when p_include_self then m.slot_no else m.slot_no + 1 end;
  update matches set kickoff_at = greatest(scheduled_at, kickoff_at + make_interval(mins => p_minutes))
  where edition_id = m.edition_id and slot_no >= first_slot and status = 'scheduled';
  get diagnostics n = row_count;
  if n > 0 then
    insert into notifications (edition_id, audience, template, title, body, created_by)
    values (m.edition_id, 'public', 'delay',
            case when p_minutes > 0 then format('Matches running %s min late', p_minutes) else format('Matches brought forward %s min', -p_minutes) end,
            format('Kick-off times from Match %s onward have moved %s by %s minutes. Check Fixtures for the new times.',
                   first_slot, case when p_minutes > 0 then 'later' else 'earlier' end, abs(p_minutes)),
            auth.uid());
  end if;
  return n;
end $$;

-- ---------------------------------------------------------------- lineups: reuse the last one if a team missed the lock
-- Returns the teams that still have no lineup at all (first match, never picked).
create or replace function ensure_lineups(p_match uuid) returns uuid[]
language plpgsql security definer set search_path = public as $$
declare m matches; t uuid; prev uuid; missing uuid[] := '{}';
begin
  if not has_role('super_admin','score_admin') and auth.uid() is not null then raise exception 'Not allowed.' using errcode = '42501'; end if;
  select * into m from matches where id = p_match;
  foreach t in array array[m.home_team_id, m.away_team_id] loop
    continue when t is null;
    if exists (select 1 from lineups where match_id = p_match and team_id = t) then continue; end if;
    select l.match_id into prev from lineups l join matches pm on pm.id = l.match_id
      where l.team_id = t and pm.kickoff_at < m.kickoff_at order by pm.kickoff_at desc limit 1;
    if prev is null then missing := missing || t; continue; end if;
    insert into lineups (match_id, team_id, player_id, role, is_gk, reused)
      select p_match, t, l.player_id, l.role, l.is_gk, true from lineups l
      join players p on p.id = l.player_id
      where l.match_id = prev and l.team_id = t;
  end loop;
  return missing;
end $$;

-- ---------------------------------------------------------------- grants
revoke execute on function save_draw(jsonb), clear_schedule(), reorder_matches(uuid[]), delay_from(uuid, int, boolean),
  ensure_lineups(uuid), fill_knockouts(uuid) from public, anon;
grant execute on function save_draw(jsonb), clear_schedule(), reorder_matches(uuid[]), delay_from(uuid, int, boolean),
  ensure_lineups(uuid) to authenticated;
grant execute on all functions in schema public to service_role;

-- live updates on public pages
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'groups') then
    alter publication supabase_realtime add table groups;
  end if;
end $$;
