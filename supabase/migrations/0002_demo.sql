-- Demo data support: a flag on matches and a one-click wipe for the Super Admin.
alter table matches add column is_demo boolean not null default false;

create or replace function demo_data_exists() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from teams where is_demo) or exists (select 1 from matches where is_demo)
$$;
grant execute on function demo_data_exists() to anon, authenticated;

create or replace function wipe_demo_data() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_super() and auth.uid() is not null then raise exception 'Only the Super Admin can wipe demo data.' using errcode = '42501'; end if;
  delete from matches where is_demo;
  delete from teams where is_demo;  -- cascades to players, documents, payments, lineups, events
  update groups set toss_ranking = '{}';
end $$;
revoke execute on function wipe_demo_data() from public;
grant execute on function wipe_demo_data() to authenticated;
