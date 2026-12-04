-- Phase 4: Team Manager portal (squad, documents, lineups) and the Form Admin's review.
-- Run after 0004.

-- documents can live in Supabase Storage (team-files) as well as, or instead of, Google Drive
alter table documents alter column drive_file_id drop not null;
alter table documents add column file_path text;
alter table documents add column file_name text;
alter table documents add constraint documents_has_file check (file_path is not null or drive_file_id is not null);
create index on documents (player_id);

-- players: why a player was rejected (shown to the manager)
alter table players add column reject_reason text;
alter table players add constraint players_reject_reason check (status <> 'rejected' or reject_reason is not null);

-- managers can't change review status; changing who a player is (name or guest flag) sends them back for review
create or replace function guard_player_status() returns trigger
language plpgsql as $$
begin
  if my_role() = 'team_manager' and coalesce(current_setting('ac.system', true), '') <> 'on' then
    if new.status is distinct from old.status or new.reject_reason is distinct from old.reject_reason then
      raise exception 'Only the Form Admin can verify players.' using errcode = 'P0001';
    end if;
    if new.full_name is distinct from old.full_name or new.is_guest is distinct from old.is_guest then
      new.status := 'pending'; new.reject_reason := null;
    end if;
  end if;
  return new;
end $$;

-- a new proof (or declaration) goes back to review; for a proof the player does too
create or replace function document_resets_review() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'player_proof' and new.status = 'pending' then
    perform set_config('ac.system', 'on', true);
    update players set status = 'pending', reject_reason = null where id = new.player_id and status <> 'pending';
    perform set_config('ac.system', '', true);
  end if;
  return new;
end $$;
create trigger documents_reset_review after insert on documents for each row execute function document_resets_review();

-- the newest file of each kind (per player for proofs) is the one that counts
create or replace view current_documents with (security_invoker = true) as
  select distinct on (team_id, kind, coalesce(player_id, '00000000-0000-0000-0000-000000000000'::uuid)) *
  from documents
  order by team_id, kind, coalesce(player_id, '00000000-0000-0000-0000-000000000000'::uuid), created_at desc;
grant select on current_documents to authenticated;

-- Form/Super Admin: verify or reject a document. For a player proof the player gets the same decision.
create or replace function review_document(p_doc uuid, p_ok boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare d documents;
begin
  if not has_role('super_admin','form_admin') and auth.uid() is not null then
    raise exception 'Only the Form Admin can review documents.' using errcode = '42501'; end if;
  if not p_ok and length(coalesce(trim(p_reason), '')) < 3 then raise exception 'A reason is required.'; end if;
  update documents set status = case when p_ok then 'verified'::review_status else 'rejected'::review_status end,
                       reject_reason = case when p_ok then null else trim(p_reason) end
  where id = p_doc returning * into d;
  if d is null then raise exception 'Document not found.'; end if;
  if d.kind = 'player_proof' then
    update players set status = d.status, reject_reason = d.reject_reason where id = d.player_id;
  end if;
end $$;
revoke execute on function review_document(uuid, boolean, text) from public, anon;
grant execute on function review_document(uuid, boolean, text) to authenticated;

grant execute on all functions in schema public to service_role;
grant all on all tables in schema public to service_role;
