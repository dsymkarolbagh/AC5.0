-- Production seed: settings, editions, and the three admin roles. ZERO teams.
-- Run after the migration, and after creating the 3 admin users in
-- Supabase → Authentication → Users (see README). Safe to run again.

insert into settings (key, value) values
  ('team_cap',          '16'),
  ('registration_open', 'true'),
  ('roster_lock_at',    'null'),
  ('calendar_end_at',   '"2027-01-24T18:00:00+05:30"'),
  ('twitch_channel',    'null'),
  ('gallery_url',       '"https://unimi2013-my.sharepoint.com/:f:/g/personal/precious_prince_studenti_unimi_it/IgBReQNp1Zn0TZ62eFk9TPNGAUxyrWBt7GHbOXCEbWda_os?e=AAfC3r"'),
  ('upi_id',            'null'),
  ('upi_qr_url',        'null'),
  ('links', '{"acInstagram":"https://www.instagram.com/dsym_karol_bagh/","dsymInstagram":"https://www.instagram.com/dsym_karol_bagh/","cacWebsite":"https://calcioac.com/","cacInstagram":"https://www.instagram.com/calcio_ac/"}'),
  ('contact', '{"name":"Shaun Saju","phone":"+918078795729","display":"+91 80787 95729"}'),
  ('credit',  '"Illustration style adapted from Lemo-Opuscar by Lemomo (LemoLab), Silkscreen Travel Poster, CC BY-NC 4.0; engine code MIT."')
on conflict (key) do nothing;

insert into editions (number, year, kickoff_at, venue, venue_area, map_url, tagline, palette, poster_url, photo_url, is_current) values
  ('1.0', null, null, null, null, null, null, '["#F6CD98","#EE9A73","#3E7079","#1E3B3F","#FBE6B4"]', '/banners/AC-edition-1.0-banner.png', '/photos/e1.png', false),
  ('2.0', null, null, null, null, null, null, '["#E8F0F2","#7FB3C8","#2F6E8E","#173247","#E8553D"]', '/banners/AC-edition-2.0-banner.png', '/photos/e2.png', false),
  ('3.0', null, null, null, null, null, null, '["#EEF1F4","#B8C9D9","#4A5D78","#1F2A3C","#F2B134"]', '/banners/AC-edition-3.0-banner.png', '/photos/e3.png', false),
  ('4.0', null, null, null, null, null, null, '["#F3E3C3","#D98E5A","#6E4B6B","#2E2236","#F5C542"]', '/banners/AC-edition-4.0-banner.png', '/photos/e4.png', false),
  ('5.0', 2027, '2027-01-24T09:00:00+05:30', 'ClayGrounds By Plaza', 'Naraina Vihar, New Delhi', 'https://maps.app.goo.gl/HwXiox1c5et4ou7x6',
   'Play with passion. Give with purpose.', '["#F6DDB0","#E31837","#132640","#0B192C","#F5C542"]', '/banners/AC-edition-5.0-banner.png', '/photos/e5.png', true)
on conflict (number) do nothing;

insert into groups (edition_id, name)
  select current_edition_id(), g from unnest(array['A','B','C','D']) g
on conflict do nothing;

-- admin roles (the users themselves are created in the dashboard; no email is sent)
insert into profiles (id, role, display_name)
  select u.id, r.role::app_role, r.label
  from auth.users u
  join (values ('super@ac.com','super_admin','Super Admin'),
               ('score@ac.com','score_admin','Score Admin'),
               ('form@ac.com','form_admin','Form Admin')) r(email, role, label) on lower(u.email) = r.email
on conflict (id) do update set role = excluded.role, display_name = excluded.display_name;
