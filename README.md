# Augustine Championship 5.0

Tournament site for AC 5.0 (DSYM Karol Bagh · tech support by CAC). Next.js (App Router, TypeScript) + Tailwind.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Set up Supabase (free)

1. Create a project at https://supabase.com (region: Mumbai). Keep the database password somewhere safe.
2. **Keys:** Project Settings → API Keys. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL` (Project URL)
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (publishable key, or the legacy `anon` key)
   - `SUPABASE_SECRET_KEY` (secret key, or the legacy `service_role` key). Never share it or put it in a `NEXT_PUBLIC_` variable.
3. **Turn off public sign-up:** Authentication → Sign In / Providers → Email: untick *Allow new users to sign up*. Leave *Confirm email* as it is.
4. **Create the schema:** SQL Editor → New query → paste `supabase/migrations/0001_init.sql` → Run. Then the same, in order, for `0002_demo.sql`, `0003_service_role_grants.sql`, `0004_registration.sql`, `0005_team_portal.sql`, `0006_match_day.sql`, `0007_notifications_desk.sql`, `0008_whatsapp_country_code.sql` and `0009_online_declaration.sql` (0004 also creates the Storage buckets `team-logos`, public, and `team-files`, private).
5. **Create the 3 admin users:** Authentication → Users → Add user → *Create new user*, once each for `super@ac.com`, `score@ac.com`, `form@ac.com`. Set a strong password and tick **Auto Confirm User**. No email is sent; these are not real inboxes.
6. **Seed:** SQL Editor → paste `supabase/seed.sql` → Run. This adds settings, the editions 1.0 → 5.0, groups A–D and the three admin roles. It adds **no teams**.
7. Restart `npm run dev` and sign in at `/login` as `super@ac.com`.

### Admin passwords

- There is no "forgot password" for admins. The Super Admin resets anyone's password in **Admin → Users**; the new one is shown once and the person must choose their own at next sign-in.
- To reset the **Super Admin's own** password (it isn't a real inbox, so recovery emails can't work): Supabase → SQL Editor → run, with your new password:

  ```sql
  update auth.users set encrypted_password = extensions.crypt('NEW-PASSWORD-HERE', extensions.gen_salt('bf'))
  where email = 'super@ac.com';
  ```

### Demo data (dry runs only)

`supabase/seed_demo.sql` adds 16 "DEMO Team" teams with 8 players each, all 31 matches and 8 results. Set `DEMO_MODE=true` while it's loaded. A red DEMO MODE banner shows on every page until the Super Admin presses **Wipe all demo data** on the admin overview. The script refuses to run once real teams exist.

## Registration and payments

- `/register` takes the team, contact, logo (cropped to a square) and the ₹1,000 advance screenshot + UPI reference. Places go first come, first served by server time, inside one database transaction, so a 17th team can never get in: once all places are taken the page becomes **Join the waitlist**.
- Set the real **UPI ID** and **QR image URL** in Admin → Settings before launch.
- **Admin → Registrations** (Form/Super Admin): check each UPI reference against the bank app, then **Verify advance & issue login**. That creates the Team Manager login (`team-<slug>`), shown once with *Send via WhatsApp* (to the representative's WhatsApp number from the registration form) and *Send via email*. Managers keep that password; they don't have to change it. To send it again later, press *Send login on WhatsApp* on the team's row: it makes a new password (the old one stops working), because passwords are never stored. Logins are never issued before the advance is verified.
- The Super Admin can **withdraw/reject** a team (reason required; frees the place and deletes its login) and **promote** the next team from the waitlist, with a WhatsApp invite to pay.
- Spam protection: a hidden honeypot field and at most 5 registrations per connection per hour.

## Team Manager portal (`/team`)

After the advance is verified, the manager signs in with `team-<slug>` and picks a new password. Their page has:

- **Team logo:** tap the logo at the top of the team page to pick a new image, crop it to a square and save; Fixtures, Tables and the home page update straight away.
- **Checklist:** advance paid · parish declaration · player proofs · balance paid · lineup for the next match.
- **Squad:** up to 8 players (name, unique number, position, guest from another parish: max 2), each with a Christian proof (baptism certificate or parish ID; photo or PDF, compressed on the phone). Badges: Being checked · Verified · Rejected with the reason. Editing a player's name or guest status, or uploading a new proof, sends them back for checking.
- **Parish declaration, signed online:** the manager hands the phone to the parish priest, who enters their name and phone number (with country code) and signs with a finger. The app saves a one-page signed declaration listing the squad as the team's declaration document; the Form Admin sees the priest's name and a tap-to-call number, and a warning if the squad changed after signing (the manager is asked to get it signed again). Needs `0009_online_declaration.sql`.
- **Roster lock:** set *Roster lock* in Admin → Settings. After it, managers can't change the squad; the database enforces it.
- **Lineup:** once fixtures exist, 6 starters (one GK) and up to 2 subs, editable until 15 minutes before kick-off.
- **Payment** status and **messages** from the organisers.

**Admin → Documents & players** (Form/Super Admin): an overview of what each team is missing, and Verify / Reject (with a reason) for every proof and declaration. Verifying a proof verifies the player.

## Match day (Phase 5)

1. **Groups & draw** (Super Admin): once 16 teams have a verified advance, press *Random draw* (teams from the same parish are kept apart; you can override by hand) and *Save draw*.
2. **Schedule** (Super Admin): set first kick-off, changeover, half-time, penalty buffer and breaks; the feasibility bar shows the projected final whistle against the 20:00 target, 21:00 limit and 22:00 booking end. *Generate 31 matches*: no team plays back-to-back.
   - Reorder by dragging, ▲/▼, *Move to…* or *Swap…*, then *Save new order*. Times belong to the slots. Live/finished matches are locked and a knockout can never come before its feeders (the database refuses it). Managers whose time changed get a message. *Undo last reorder* restores the previous order.
   - *Delay…* (Score or Super Admin): +5/+10/+15/+30/custom shifts that match and every later one, posts one public update and shows the old time struck through on Fixtures. Negative numbers bring matches forward (never earlier than planned).
3. **Match Control** (Score/Super Admin, phone-friendly): Start → (knockouts: Half-time → Second half) → End → Confirm. Goals (scorer + optional assist), own goals and cards from the lineup; Undo removes an event. Scores always come from the goals. A drawn knockout asks for the shootout score; shootout goals never count for the Golden Boot or GD. Starting late offers to shift later matches. Teams that missed the lineup lock get their last lineup copied; unpaid balances are flagged.
4. Confirming results updates the tables, fills the quarter-finals once a group is complete (teams still level after head-to-head: record the coin toss under Groups & draw) and moves knockout winners on. Public **Fixtures** and **Tables** (groups, bracket, Golden Boot, assists, Golden Glove) update live.
 (optional, free)

Each team gets a folder `<Team> – <Parish>` with `00 Logo`, `01 Payment`, `02 Declaration`, `03 Player Proofs` inside the parent folder. A Google service account can't do this (it has no Drive storage), so a small Apps Script runs as you:

1. Open https://script.google.com while signed in as the Drive owner → **New project**. Paste `apps-script/Code.gs` over the sample code. Save.
2. **Project Settings** (gear) → **Script properties** → add `APPS_SCRIPT_SECRET` with a long random value (for example the output of `openssl rand -hex 24`).
3. **Deploy → New deployment** → type **Web app** → *Execute as:* **Me** → *Who has access:* **Anyone** → Deploy → allow access. Copy the web app URL.
4. Put `APPS_SCRIPT_URL` (that URL), `APPS_SCRIPT_SECRET` (same value) and `DRIVE_PARENT_FOLDER_ID` in `.env.local` and in Vercel.
5. After editing `Code.gs` later: **Deploy → Manage deployments → Edit → New version**, so the same URL keeps working.

Without these variables everything still works: logos and payment screenshots stay in Supabase Storage (screenshots are private and only reachable through short-lived admin links). Drive stays private; document links never appear on public pages.

## Notifications and the match-day desk (Phase 6)

- **Notifications** (`/admin/notifications`, Super/Form Admin): post a public announcement (Updates page; tick *Pin* to show it under the home hero, optional expiry) or message all managers, one group or one team, with templates (refreshments ready, payment due, missing/rejected document, submit lineup, schedule change). Team messages come with prefilled WhatsApp links to each representative. Each sent message shows which teams have read it.
- **Automatic notices** (sent once each, by `send_auto_notices()`):
  - *Balance pending*: 19:00 IST the evening before match day and 08:00 on match day, to teams that still owe the ₹2,500. The balance is collected by volunteers who call each team (record it in the desk as soon as it arrives, any day).
  - *Submit lineup*: from 60 minutes before each kick-off until lineups lock, to teams with no lineup saved.
  - *Schedule change*: on every reorder (to the two teams) and delay (public).
  - *Document rejected*: as soon as the Form Admin rejects one.
  
  0007 schedules `send_auto_notices()` every 5 minutes with **pg_cron** (free on Supabase). Check it under Database → Cron Jobs (`ac-auto-notices`). If pg_cron is unavailable, the notices still go out whenever Match Control or the desk is open.
- **Match-day desk** (`/admin/desk`, Super/Form Admin, built for a phone): teams in order of first kick-off, with one tap for *Cash received* / *UPI received* (₹2,500 balance, marks the team fully paid) and *Refreshments collected*, each with Undo; documents complete or not; filters for what's still outstanding. Every tap is in the audit log.
- Web Push is not included (optional in the brief); managers see messages in their portal and on WhatsApp.

## Live page and the app on phones (Phase 7)

- **Live** (`/live`): the Twitch player for `cac_live` (change it under Admin → Settings → Twitch channel). The player loads only when a viewer taps it, to save mobile data, with a chat toggle and an "Open in Twitch app" link. A pulsing **LIVE FROM CLAYGROUNDS** badge and the scorecard appear while a match is in play; otherwise it shows the next kick-off. Twitch only plays on domains passed as `parent`, which the page takes from the address it is served on, so it works on `localhost`, the `*.vercel.app` address and any custom domain.
- **Install as an app**: Android Chrome shows *Install app* / *Add to Home screen*; on iPhone use Share → *Add to Home Screen*. Icons are made from the AC crest (`public/icons/`, `app/icon.png`, `app/apple-icon.png`).

## Deploy on Vercel (free)

1. Push the repo to GitHub (done) and sign in at vercel.com with GitHub → **Add New → Project** → import the repo. Framework: Next.js (auto). Leave build settings as they are.
2. **Environment variables** (Production and Preview): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DEMO_MODE=false`, and if Drive is used `APPS_SCRIPT_URL`, `APPS_SCRIPT_SECRET`, `DRIVE_PARENT_FOLDER_ID`. Paste the secret key yourself; never prefix it with `NEXT_PUBLIC_`. `NEXT_PUBLIC_SITE_URL` is optional (Vercel fills in its own address); set it if you add a custom domain.
3. **Deploy.** Note the address, e.g. `https://ac5.vercel.app`.
4. **Supabase → Authentication → URL Configuration**: set *Site URL* to that address (add `http://localhost:3000` under Redirect URLs for local work).
5. **Health cron**: `vercel.json` already calls `/api/health` once a day (06:00 UTC) so the free Supabase project never pauses. Check it under the Vercel project → Settings → Cron Jobs. (Vercel Hobby crons run at most once a day; the 5-minute automatic notices run inside Supabase with pg_cron instead.)
6. Open the site on a phone, check Home, Register (QR shows), Fixtures, Tables, Live (tap the player), Updates, and sign in as each admin.
7. Optional: run Lighthouse (Chrome DevTools → Lighthouse → Mobile) on Home, Fixtures and Live. Target ≥ 90.

## Match-day checklist (24 Jan 2027)

**The week before**
- [ ] All 16 teams *fully verified*: advance, parish declaration, player proofs (Admin → Documents).
- [ ] Draw done (Groups & draw) and the schedule generated, checked and saved (Schedule). Coin tosses recorded if a group needs one later.
- [ ] Roster lock time set (Settings). Managers told to submit lineups.
- [ ] No demo data left (no red DEMO banner). If there is: Admin → Wipe all demo data.
- [ ] Phones for the Score Admin and Form Admin: signed in, charged, power bank. Twitch stream tested on `cac_live`.

**The evening before**
- [ ] Balance reminders go out at 19:00 automatically (check Admin → Notifications → *automatic*). Post a public "See you tomorrow" update, pinned.

**On the day**
- [ ] Desk (Form Admin, `/admin/desk`): tap *Cash/UPI received* and *Refreshments collected* as teams arrive. Unpaid teams show a flag in Match Control.
- [ ] Match Control (Score Admin): Start → goals/cards → Half-time → End → **Confirm result** for every match. Confirming fills the tables and the bracket.
- [ ] Running late? Match Control → *Delay from here* (everyone sees new times, with the old time struck through).
- [ ] Lineup reminders go out 60 minutes before each kick-off; a team that misses the lock keeps its last lineup.
- [ ] After the final: post the champions on Updates (pinned) and add the result to the editions archive (Supabase → Table Editor → `editions` → the 5.0 row → `results`, e.g. `{"champion":"…","runnerUp":"…","goldenBoot":"…"}`).

## Who can do what

| Role | Login | Can |
|---|---|---|
| Super Admin | super@ac.com | Everything, incl. settings, users, reordering the schedule, audit log |
| Score Admin | score@ac.com | Match Control: start/end, scores, cards, penalties, delays. No registrations or documents |
| Form Admin | form@ac.com | Registrations, payments, documents, players, manager logins, desk |
| Team Manager | team-&lt;slug&gt; | Own team only |

Rules are enforced in the database (row-level security and triggers), not only in the app: squad max 8 with max 2 guests, roster lock, only the Super Admin can reorder matches, live/finished matches can't move, a knockout can't be placed before its feeder matches, no penalties in group matches, lineups of exactly 6 starters with 1 GK + up to 2 subs locking 15 minutes before kick-off. Standings (points → GD → goals → head-to-head → coin toss) and leaderboards are SQL views computed from results.

## Where things live

- `supabase/`: database schema (`migrations/`), production seed, demo seed
- `lib/data.ts`: public data from Supabase (cached for a minute), falling back to `lib/content.ts` until Supabase is set up
- `lib/auth.ts`, `proxy.ts`: sign-in, roles, session refresh
- `app/(main)/register`: registration form; `app/admin/registrations`: payment checks, logins, waitlist
- `apps-script/Code.gs`: Google Drive helper
- `app/admin`: admin area (tabs depend on role); `app/team`: team manager area
- `components/story/config.js`: story intro text, chapters, shop signs, banners, palettes, photos
- `components/story/engine.js`: story intro drawing code (ported from `story-intro.html`)
- `public/logos`, `public/photos`, `public/banners`: web images

The original prototypes (`story-intro.html`, `register.html`, `teams.js`) are kept as they are.

Credits: Illustration style adapted from Lemo-Opuscar by Lemomo (LemoLab), Silkscreen Travel Poster, CC BY-NC 4.0; engine code MIT.
