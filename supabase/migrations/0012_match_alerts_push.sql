-- Match alerts and phone notifications (web push).
-- 1. "You're next": when a match kicks off, the two teams of the following match are told to get ready.
-- 2. "Kick-off in 30 minutes": a backup reminder, sent by the existing 5-minute job.
-- 3. Every new notification is handed to the website (/api/push), which sends it to the phones that turned alerts on.

-- ---------------------------------------------------------------- phones that turned alerts on
create table if not exists push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  user_id    uuid references auth.users on delete cascade,
  team_id    uuid references teams on delete cascade,      -- set for team managers; null for fans
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_team on push_subscriptions (team_id);
alter table push_subscriptions enable row level security;   -- no policies: only the server (service role) reads or writes
grant all on push_subscriptions to service_role;

-- a notification is pushed once
alter table notifications add column if not exists pushed_at timestamptz;

-- ---------------------------------------------------------------- "you're next"
create or replace function notify_next_match() returns trigger
language plpgsql security definer set search_path = public as $$
declare nx matches%rowtype;
begin
  if new.status = 'live' and old.status = 'scheduled' then
    select * into nx from matches
     where edition_id = new.edition_id and status = 'scheduled' and id <> new.id
     order by kickoff_at, slot_no limit 1;
    if found then
      insert into notifications (edition_id, audience, team_id, template, title, body, auto_key)
      select nx.edition_id, 'team', x.team_id, 'next_match', 'You''re next: get ready',
             format('Match %s against %s is next on the pitch, after the match that has just kicked off (planned %s). Come to the touchline with your players now.',
                    nx.slot_no, coalesce(o.name, 'your opponents'), to_char(nx.kickoff_at at time zone 'Asia/Kolkata', 'HH24:MI')),
             format('next:%s:%s', nx.id, x.team_id)
      from (values (nx.home_team_id, nx.away_team_id), (nx.away_team_id, nx.home_team_id)) x(team_id, opp_id)
      left join teams o on o.id = x.opp_id
      where x.team_id is not null
      on conflict (auto_key) do nothing;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists matches_notify_next on matches;
create trigger matches_notify_next after update of status on matches for each row execute function notify_next_match();

-- ---------------------------------------------------------------- "kick-off in 30 minutes" (added to the 5-minute job)
create or replace function send_soon_notices() returns int
language plpgsql security definer set search_path = public as $$
declare ed uuid := current_edition_id(); c int;
begin
  if ed is null then return 0; end if;
  insert into notifications (edition_id, audience, team_id, template, title, body, auto_key)
  select ed, 'team', x.team_id, 'match_soon', 'Your match is in about 30 minutes',
         format('Match %s against %s, kick-off %s. Check your lineup and be at the pitch 10 minutes early.',
                m.slot_no, coalesce(o.name, 'TBC'), to_char(m.kickoff_at at time zone 'Asia/Kolkata', 'HH24:MI')),
         format('soon:%s:%s', m.id, x.team_id)
  from matches m
  cross join lateral (values (m.home_team_id, m.away_team_id), (m.away_team_id, m.home_team_id)) x(team_id, opp_id)
  left join teams o on o.id = x.opp_id
  where m.edition_id = ed and m.status = 'scheduled' and x.team_id is not null
    and now() >= m.kickoff_at - interval '35 minutes' and now() < m.kickoff_at - interval '20 minutes'
  on conflict (auto_key) do nothing;
  get diagnostics c = row_count;
  return c;
end $$;
revoke execute on function send_soon_notices(), notify_next_match() from public, anon, authenticated;

do $$ begin
  perform cron.schedule('ac-soon-notices', '*/5 * * * *', 'select public.send_soon_notices()');
end $$;

-- ---------------------------------------------------------------- hand each new notification to the website
create extension if not exists pg_net;

create or replace function push_new_notification() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- The site only sends a notification that exists and has not been pushed yet, so this call needs no secret.
  perform net.http_post(
    url     := 'https://ac-5-0.vercel.app/api/push',
    body    := jsonb_build_object('id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
  return new;
exception when others then
  return new;   -- never block a notification because the phone push could not be queued
end $$;
drop trigger if exists notifications_push on notifications;
create trigger notifications_push after insert on notifications for each row execute function push_new_notification();
revoke execute on function push_new_notification() from public, anon, authenticated;
