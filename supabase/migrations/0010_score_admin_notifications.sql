-- Score Admin can post and delete notifications too (Super Admin and Form Admin already could).
drop policy if exists "staff notifications" on notifications;
create policy "staff notifications" on notifications for all
  using (has_role('super_admin','form_admin','score_admin'))
  with check (has_role('super_admin','form_admin','score_admin'));
