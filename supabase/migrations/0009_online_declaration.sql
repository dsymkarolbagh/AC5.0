-- The parish declaration is signed online in the Team Manager portal (no print and upload).
-- The rendered page is stored as the team's 'declaration' document (so review, checklist and Drive work as before);
-- this table keeps the details: who signed, their phone, and the squad they signed for. Run after 0008.

create table if not exists parish_declarations (
  id           uuid primary key default gen_random_uuid(),
  edition_id   uuid not null references editions on delete cascade,
  team_id      uuid not null references teams on delete cascade,
  document_id  uuid not null references documents on delete cascade,
  priest_name  text not null check (length(trim(priest_name)) between 3 and 80),
  priest_phone text not null check (priest_phone ~ '^\+[1-9][0-9]{6,14}$'),
  players      jsonb not null,                       -- [{id, name, no, position, guest}] at signing
  signed_by    uuid references auth.users,           -- the manager's account the priest signed on
  signed_at    timestamptz not null default now()
);
create index if not exists parish_declarations_team on parish_declarations (team_id, signed_at desc);

alter table parish_declarations enable row level security;
drop policy if exists "staff declarations" on parish_declarations;
create policy "staff declarations" on parish_declarations for select using (has_role('super_admin','form_admin'));
drop policy if exists "own declarations" on parish_declarations;
create policy "own declarations" on parish_declarations for select using (team_id = my_team_id());
-- rows are written only by the server (service role) after checking the manager's session
grant select on parish_declarations to authenticated;
grant all on parish_declarations to service_role;
