-- Notifications can be put in any order: lists sort by pinned first, then sort_at (newest first).
-- New notices get now(), so they appear on top; "Move up/down" in the admin swaps sort_at with the neighbour.
alter table notifications add column if not exists sort_at timestamptz not null default now();
update notifications set sort_at = created_at;
create index if not exists notifications_sort on notifications (edition_id, pinned desc, sort_at desc);
