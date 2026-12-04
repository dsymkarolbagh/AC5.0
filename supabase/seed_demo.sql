-- DRY RUNS ONLY (DEMO_MODE=true). Never run on the live site.
-- 16 "DEMO Team 01…16", 8 players each, groups A–D, all 31 matches, and the first 8 results.
-- Remove everything with the Super Admin "Wipe all demo data" button (or: select wipe_demo_data();).

do $$
declare
  ed uuid := current_edition_id();
  day0 timestamptz := (select kickoff_at from editions where id = ed);
  g record; t uuid; i int; j int; slot int := 0;
  team_ids uuid[]; grp_ids uuid[];
  -- round-robin pairings for 4 teams: 3 rounds x 2 matches
  pairs int[][] := array[[1,2],[3,4],[1,3],[2,4],[1,4],[2,3]];
  pos text[] := array['GK','DEF','DEF','MID','MID','FWD','FWD','MID'];
  first_names text[] := array['Aarav','Joel','Kevin','Rohan','Allen','Jibin','Nikhil','Sam','Tony','Ashwin','Bibin','Melvin','Abel','Jerin','Ryan','Shawn'];
  m record; hs int; aws int; p uuid; ord int;
begin
  if ed is null then raise exception 'Run seed.sql first.'; end if;
  if exists (select 1 from teams where edition_id = ed and not is_demo) then
    raise exception 'Real teams exist: demo data refused.';
  end if;
  perform wipe_demo_data();

  select array_agg(id order by name) into grp_ids from groups where edition_id = ed;

  for i in 1..16 loop
    insert into teams (edition_id, name, slug, parish, colour_primary, colour_secondary, status, payment_status, group_id, place_no, is_demo)
    values (ed, format('DEMO Team %s', lpad(i::text, 2, '0')), format('demo-team-%s', lpad(i::text, 2, '0')),
            format('DEMO Parish %s', chr(64 + (i + 1) / 2)),
            (array['#E31837','#132640','#F5C542','#2F6E8E','#1E6B4E','#6E4B6B','#D98E5A','#0B192C'])[1 + (i - 1) % 8],
            '#F2E8D2', 'active', 'fully_paid', grp_ids[1 + (i - 1) % 4], i, true)
    returning id into t;
    for j in 1..8 loop
      insert into players (edition_id, team_id, full_name, jersey_no, position, is_guest, status)
      values (ed, t, format('%s Demo%s', first_names[1 + (i + j) % 16], j), j, pos[j]::player_pos, j > 6, 'verified');
    end loop;
  end loop;

  -- 24 group matches, interleaved by round so no team plays back-to-back; 20-minute slots from kick-off
  for ord in 0..2 loop            -- round
    for j in 0..1 loop            -- match within round
      for i in 1..4 loop          -- group
        select array_agg(id order by place_no) into team_ids from teams where group_id = grp_ids[i] and is_demo;
        slot := slot + 1;
        insert into matches (edition_id, stage, group_id, code, slot_no, home_team_id, away_team_id, scheduled_at, kickoff_at, is_demo)
        values (ed, 'group', grp_ids[i], 'G' || slot, slot,
                team_ids[pairs[ord * 2 + j + 1][1]], team_ids[pairs[ord * 2 + j + 1][2]],
                day0 + (slot - 1) * interval '20 minutes', day0 + (slot - 1) * interval '20 minutes', true);
      end loop;
    end loop;
  end loop;

  -- knockouts after a 15-minute break: 27-minute slots (20 min + half-time + changeover + penalty buffer)
  insert into matches (edition_id, stage, code, slot_no, home_source, away_source, scheduled_at, kickoff_at, is_demo)
  select ed, s::match_stage, c, n, hsrc, asrc, at, at, true from (values
    ('qf','QF1',25,'A1','B2'),('qf','QF2',26,'B1','A2'),('qf','QF3',27,'C1','D2'),('qf','QF4',28,'D1','C2'),
    ('sf','SF1',29,'W-QF1','W-QF3'),('sf','SF2',30,'W-QF2','W-QF4'),('final','F',31,'W-SF1','W-SF2')
  ) v(s, c, n, hsrc, asrc)
  cross join lateral (select day0 + 24 * interval '20 minutes' + interval '15 minutes' + (n - 25) * interval '30 minutes'
                      + case when n = 31 then interval '10 minutes' else interval '0' end as at) x;

  -- first 8 results, with starting lineups (for clean sheets) and goal events
  for m in select * from matches where edition_id = ed and is_demo and slot_no <= 8 order by slot_no loop
    hs := (m.slot_no * 7) % 4; aws := (m.slot_no * 5) % 3;
    update matches set status = 'live', started_at = kickoff_at where id = m.id;  -- goals can only be added to a started match
    for t in select unnest(array[m.home_team_id, m.away_team_id]) loop
      insert into lineups (match_id, team_id, player_id, role, is_gk)
      select m.id, t, pl.id, case when pl.jersey_no <= 6 then 'starter' else 'sub' end::lineup_role, pl.jersey_no = 1
      from players pl where pl.team_id = t;
    end loop;
    for i in 1..hs loop
      select id into p from players where team_id = m.home_team_id and jersey_no = 6 + i % 2;
      insert into match_events (match_id, team_id, player_id, kind, assist_player_id, minute)
      values (m.id, m.home_team_id, p, 'goal', (select id from players where team_id = m.home_team_id and jersey_no = 4), 2 + i * 3);
    end loop;
    for i in 1..aws loop
      select id into p from players where team_id = m.away_team_id and jersey_no = 6;
      insert into match_events (match_id, team_id, player_id, kind, minute) values (m.id, m.away_team_id, p, 'goal', 4 + i * 3);
    end loop;
    -- scores come from the goal events above
    update matches set status = 'confirmed', ended_at = kickoff_at + interval '15 minutes' where id = m.id;
  end loop;
end $$;
