-- The ₹2,500 balance is now collected by volunteers who call each team, not only at the desk on match day.
-- Same automatic reminder (evening before and morning of match day, only to teams that still owe it), new wording.
create or replace function send_auto_notices() returns int
language plpgsql security definer set search_path = public as $$
declare
  ed uuid := current_edition_id();
  day0 date; eve timestamptz; morning timestamptz; day_end timestamptz;
  n int := 0; c int;
begin
  if ed is null then return 0; end if;
  select (min(kickoff_at) at time zone 'Asia/Kolkata')::date into day0 from matches where edition_id = ed;
  if day0 is null then select (kickoff_at at time zone 'Asia/Kolkata')::date into day0 from editions where id = ed; end if;
  if day0 is null then return 0; end if;
  eve     := ((day0 - 1) + time '19:00') at time zone 'Asia/Kolkata';
  morning := (day0 + time '08:00') at time zone 'Asia/Kolkata';
  day_end := (day0 + 1)::timestamp at time zone 'Asia/Kolkata';

  if now() >= eve and now() < day_end then
    insert into notifications (edition_id, audience, team_id, template, title, body, auto_key)
    select ed, 'team', t.id, 'payment_due', '₹2,500 balance pending',
           'Your ₹2,500 balance is still pending. Our volunteers will contact you to arrange it (cash or UPI).',
           format('payment_due:%s:%s', case when now() >= morning then 'morning' else 'eve' end, t.id)
    from teams t
    where t.edition_id = ed and t.status in ('registered','active') and t.payment_status in ('advance_verified','balance_pending')
    on conflict (auto_key) do nothing;
    get diagnostics c = row_count; n := n + c;
  end if;

  insert into notifications (edition_id, audience, team_id, template, title, body, auto_key)
  select ed, 'team', x.team_id, 'lineup', 'Submit your lineup',
         format('Pick your 6 starters and goalkeeper for Match %s against %s, kick-off %s. Lineups lock 15 minutes before kick-off; if you miss it, your last lineup is used.',
                m.slot_no, coalesce(o.name, 'TBC'), to_char(m.kickoff_at at time zone 'Asia/Kolkata', 'HH24:MI')),
         format('lineup:%s:%s', m.id, x.team_id)
  from matches m
  cross join lateral (values (m.home_team_id, m.away_team_id), (m.away_team_id, m.home_team_id)) x(team_id, opp_id)
  left join teams o on o.id = x.opp_id
  where m.edition_id = ed and m.status = 'scheduled' and x.team_id is not null
    and now() >= m.kickoff_at - interval '60 minutes' and now() < m.kickoff_at - interval '15 minutes'
    and not exists (select 1 from lineups l where l.match_id = m.id and l.team_id = x.team_id)
  on conflict (auto_key) do nothing;
  get diagnostics c = row_count; n := n + c;
  return n;
end $$;
