-- Phase 6: match-day desk, automatic notices and notification extras.
-- Run after 0006. Safe to run twice.

-- ---------------------------------------------------------------- desk columns
alter table teams add column if not exists refreshments_at timestamptz;
alter table teams add column if not exists refreshments_by uuid references auth.users;

-- automatic notices carry a key so each one is sent once
alter table notifications add column if not exists auto_key text;
create unique index if not exists notifications_auto_key on notifications (auto_key);

-- ---------------------------------------------------------------- desk: balance received (Form/Super)
create or replace function desk_balance(p_team uuid, p_method payment_method, p_amount int default 2500) returns void
language plpgsql security definer set search_path = public as $$
declare t teams; n int;
begin
  if not has_role('super_admin','form_admin') and auth.uid() is not null then
    raise exception 'Only the Form or Super Admin can take payments.' using errcode = '42501'; end if;
  select * into t from teams where id = p_team for update;
  if t is null then raise exception 'Team not found.'; end if;
  if t.status not in ('registered','active') then raise exception '% no longer holds a place.', t.name; end if;
  if t.payment_status = 'fully_paid' then raise exception '% has already paid in full.', t.name; end if;
  if t.payment_status not in ('advance_verified','balance_pending') then
    raise exception 'Verify the ₹1,000 advance for % first (Registrations).', t.name; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter the amount received.'; end if;
  -- a balance screenshot the manager uploaded earlier becomes this payment
  update payments set status = 'verified', method = p_method, amount = p_amount, reject_reason = null,
                      verified_by = auth.uid(), verified_at = now()
  where team_id = p_team and kind = 'balance' and status <> 'verified';
  get diagnostics n = row_count;
  if n = 0 then
    insert into payments (edition_id, team_id, kind, amount, method, status, verified_by, verified_at)
    values (t.edition_id, p_team, 'balance', p_amount, p_method, 'verified', auth.uid(), now());
  end if;
  update teams set payment_status = 'fully_paid' where id = p_team;
end $$;

-- undo a tap made by mistake
create or replace function desk_undo_balance(p_team uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not has_role('super_admin','form_admin') and auth.uid() is not null then
    raise exception 'Only the Form or Super Admin can change payments.' using errcode = '42501'; end if;
  update payments set status = 'rejected', reject_reason = 'Undone at the desk', verified_by = auth.uid(), verified_at = now()
  where team_id = p_team and kind = 'balance' and status = 'verified';
  update teams set payment_status = 'advance_verified' where id = p_team and payment_status = 'fully_paid';
end $$;

-- refreshments collected (or undone)
create or replace function desk_refreshments(p_team uuid, p_collected boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not has_role('super_admin','form_admin') and auth.uid() is not null then
    raise exception 'Only the Form or Super Admin can use the desk.' using errcode = '42501'; end if;
  update teams set refreshments_at = case when p_collected then now() end,
                   refreshments_by = case when p_collected then auth.uid() end
  where id = p_team and status in ('registered','active');
  if not found then raise exception 'Team not found.'; end if;
end $$;

-- ---------------------------------------------------------------- automatic notices
-- Idempotent: every notice has an auto_key, so running this every few minutes sends each one once.
--  * Payment due: 19:00 IST the evening before match day, and 08:00 IST on match day, to teams that still owe the balance.
--  * Submit lineup: from 60 minutes before each kick-off until the lineup locks (15 min before), if none is saved yet.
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
    select ed, 'team', t.id, 'payment_due', 'Balance due at the desk',
           'Bring the ₹2,500 balance to the desk before your first match.',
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

-- a rejected document tells the team straight away
create or replace function notify_rejected_document() returns trigger
language plpgsql security definer set search_path = public as $$
declare what text;
begin
  if new.status = 'rejected' and old.status is distinct from 'rejected' then
    what := case new.kind
      when 'declaration' then 'Declaration letter'
      when 'player_proof' then 'ID proof for ' || coalesce((select full_name from players where id = new.player_id), 'a player')
      when 'payment_balance' then 'Balance payment screenshot'
      when 'payment_advance' then 'Advance payment screenshot'
      else 'Team logo' end;
    insert into notifications (edition_id, audience, team_id, template, title, body, created_by)
    values (new.edition_id, 'team', new.team_id, 'document', 'Document rejected: please upload again',
            format('%s was rejected: %s. Upload a new one from your team page.', what, coalesce(new.reject_reason, 'no reason given')),
            auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists documents_notify_rejected on documents;
create trigger documents_notify_rejected after update of status on documents for each row execute function notify_rejected_document();

-- ---------------------------------------------------------------- grants
revoke execute on function desk_balance(uuid, payment_method, int), desk_undo_balance(uuid), desk_refreshments(uuid, boolean),
  send_auto_notices(), notify_rejected_document() from public, anon;
grant execute on function desk_balance(uuid, payment_method, int), desk_undo_balance(uuid), desk_refreshments(uuid, boolean) to authenticated;
revoke execute on function send_auto_notices() from authenticated;
grant execute on all functions in schema public to service_role;

-- realtime for the desk and the read receipts
do $$ begin
  alter publication supabase_realtime add table notification_reads;
exception when others then null; end $$;

-- ---------------------------------------------------------------- every 5 minutes (pg_cron, free on Supabase)
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('ac-auto-notices', '*/5 * * * *', 'select public.send_auto_notices()');
exception when others then
  raise notice 'pg_cron is not available (%). Automatic notices still go out whenever an admin opens Match Control or the desk.', sqlerrm;
end $$;
