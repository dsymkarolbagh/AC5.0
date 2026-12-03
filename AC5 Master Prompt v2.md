# MASTER PROMPT — Augustine Championship 5.0 Web App (v2)

> Paste everything below the line into Cursor / Claude Code / Lovable / Bolt / v0.
> Lines marked **[CONFIRM]** are assumptions — fix them before pasting.

---

## 0. Role & objective

You are a senior full-stack engineer and sports-product designer. Build a production-ready, mobile-first tournament management + live spectator web app for **Augustine Championship 5.0** — an inter-parish 6-a-side football tournament hosted by **DSYM Karol Bagh** at St. Augustine's Forane Church, Karol Bagh, New Delhi. Tech support by **CAC**.

Work in phases (Section 12). After each phase, stop, summarise what was built, list anything I must configure manually (env vars, Supabase settings, Google script), and wait for me.

---

## 1. Hard constraint: ₹0 running cost

Use only free tiers. Do not add any paid service, paid SMS, or paid API.

| Need | Use | Free-tier note |
|---|---|---|
| Frontend + API routes | **Next.js 14+ (App Router, TypeScript)** on **Vercel Hobby** | Free `*.vercel.app` domain |
| Database, Auth, Realtime | **Supabase Free** (Postgres + Auth + Realtime + Storage) | Project pauses after ~7 days of no activity → add a Vercel Cron that pings a lightweight `/api/health` route daily |
| Documents | **Google Drive** via a **Google Apps Script web app** (Section 7) | Free, runs as the Drive owner |
| Email (credentials, reminders) | **Resend free tier** OR Supabase Auth emails | Low daily cap — fine for 16 teams |
| WhatsApp | `https://wa.me/<number>?text=<prefilled>` click-to-chat links only | No WhatsApp API |
| Live video | Twitch embed | `parent` param must equal the deployed domain |
| Fonts/icons | Google Fonts, lucide-react | — |
| Styling | Tailwind CSS + shadcn/ui (customised, not default look) | — |

Performance budget for spectators on Indian mobile data: compress every image client-side before upload (max 1600px, WebP/JPEG ~80%), lazy-load the Twitch player, no heavy animation libraries beyond `framer-motion`.

---

## 2. Visual design — creative, not template

**Style:** dark-mode Bento Grid + subtle glassmorphism (`backdrop-filter: blur(12px)`, 1px borders at 10% white), high-contrast type.

**Palette (single source of truth — define as CSS variables / Tailwind tokens):**
- `--navy-900` #0B192C (page background) · `--navy-800` #132640 (cards)
- `--crimson` #E31837 (primary CTAs, LIVE indicators)
- `--gold` #F5C542 (trophies, charity, qualifying spots)
- `--clay` #C8643B (ClayGrounds accent — use sparingly for pitch/venue elements)
- `--white` #FFFFFF text, `--muted` #9FB0C8 secondary text
**[CONFIRM]** exact hexes against the crest files.

**Typography:** condensed athletic display font for headings and scores (e.g. *Anton* or *Bebas Neue*), *Inter* for body. Scores use tabular numerals.

**Make it feel like match day, not a SaaS dashboard:**
- Hero: big "AUGUSTINE CHAMPIONSHIP 5.0" lockup over a subtle pitch-line SVG pattern and grain texture; live countdown to **24 Jan 2027, 09:00 IST** in a scoreboard/flip-clock style.
- A thin **live ticker** bar under the navbar during the event (current scores, next kickoff), fed by Supabase Realtime.
- Goal animation: score digits flip + brief crimson flash when a goal is logged.
- Team crests: if no crest is uploaded, auto-generate a monogram badge from the parish name in team colours.
- Group tables: top 2 rows highlighted gold with a "Q" badge.
- Respect `prefers-reduced-motion`.

**Responsive:** design at 360px first, then tablet and desktop. Bento cards stack to one column on mobile. Bottom tab bar on mobile (Home · Live · Fixtures · Tables · Updates); top navbar on desktop. Make the app an installable **PWA** (manifest + icons) so fans can "Add to Home Screen".

**Story intro (scroll animation) — the first thing visitors see:**
A working prototype is in `story-intro.html` (same folder as this prompt). Port it into the app as a client-only React component (`<StoryIntro />`, `"use client"`, canvas + `requestAnimationFrame`) at the top of the home page; keep its drawing code, story config and attribution line. What it does:
- Illustration style: **Silkscreen Travel Poster** from the Lemo-Opuscar library (`silkscreen-style-reference.zip` holds its `STYLE.md` and engine). Opaque flat inks, no gradients (stepped bands), slight misregistration, paper grain, every sign and poster "pulled" by a squeegee as it comes into view. Follow `STYLE.md` §1–§5 for any new art. Credit line in the footer: "Illustration style adapted from Lemo-Opuscar by Lemomo (LemoLab), CC BY-NC 4.0; engine code MIT" (non-commercial use only — fine for a charity tournament; a commercial reuse needs their licence).
- Story, driven by scroll: a kid in a red #33 jersey dribbles through the Karol Bagh market crowd → St. Augustine's Forane Church → a line of edition posters 1.0 → 5.0 → a charity mural ("Play with passion. Give with purpose.") → the scene is re-inked from day to night → ClayGrounds under floodlights → he scores, the net bulges, and the "AUGUSTINE CHAMPIONSHIP 5.0" lockup + info band prints → the normal site (hero, facts, Register / Watch live / Sponsor) follows.
- **It autoplays** (about 40 s, no scrolling needed) in a single full-screen section, pauses when scrolled off-screen or the tab is hidden, and **stops on the final lockup** so the title stays visible. Controls: play/pause/replay, 6 chapter buttons to jump, "Skip intro ↓" (becomes "Enter the site ↓" at the end). Reduced-motion visitors start paused.
- Logos: AC 5.0 crest, DSYM Karol Bagh and CAC in a top bar over the animation; the AC crest is printed large in the final lockup. Use the ready-made `ac-web.png`, `dsym-web.png`, `cac-web.png` from the `Logos` folder (backgrounds removed, cream sticker edge), copied to `/public/logos/`; if a file is missing a text chip shows instead. Logos are links (new tab): AC 5.0 crest and DSYM → https://www.instagram.com/dsym_karol_bagh/ , CAC → https://calcioac.com/ (keep these URLs in `settings`). Venue link on the site: https://maps.app.goo.gl/HwXiox1c5et4ou7x6
- The 1.0 → 5.0 posters show real photos from past editions (`photos/e1.png`…`e5.png`, already converted to each poster's screen-print inks; swap by editing the `PHOTOS` array). The street carries faith banners (JESUS SAVES, PLAY FOR HIS GLORY, RUN TO WIN · 1 COR 9:24, FAITH · FOOTBALL · FELLOWSHIP, ALL THINGS THROUGH CHRIST · PHIL 4:13, GOD IS GOOD) and lamp-post pennants; the church carries its name board: St. Augustine's Forane Syro-Malabar Church, Catholic parish · Karol Bagh. The charity mural reads "16 teams · proceeds to charity" (no fee amount).
- Reactive: the crowd steps aside as he approaches and cheers after he passes; people near the cursor/finger turn and wave; a tap makes him flick the ball up; when the visitor stops scrolling he juggles; spectators cheer the goal.
- Must keep: "Skip intro" button, screen-reader text of the six story lines, `prefers-reduced-motion` = no idle animation, devicePixelRatio capped at 1.5, pause drawing when the section is off-screen, works from 360px wide.
- Story text, chapter scroll positions, shop signs and palettes are config arrays at the top of the script, so next year's edition is an edit, not a rebuild.

**Every year is a new edition:** add an `editions` table (number e.g. 5.0, year, date, venue, tagline, ink palette, charity cause, is_current). All pages read the current edition; past editions keep their results and winners in an archive page (`/editions/4-0` etc.), each with its own poster palette — the same template re-inked, matching the poster line in the intro. Super Admin can create next year's edition by copying the current one.

**Branding:** Navbar: AC 5.0 crest + DSYM Karol Bagh logo. Footer: "Tech Support by CAC" + CAC `< >` logo, contact **Shaun Saju +91 80787 95729** (Call + WhatsApp buttons). Logos go in `/public/brand/` — use placeholders until I add files.

---

## 3. Event content

- **Title:** AUGUSTINE CHAMPIONSHIP 5.0
- **Tagline:** "Play with passion. Give with purpose."
- **About:** A celebration of sport, community and generosity bringing together youth teams from parishes across the Delhi region to promote fellowship, teamwork and sportsmanship while supporting a charitable cause.
- **Key info cards:** Date 24 Jan 2027 · Venue ClayGrounds By Plaza, Naraina Vihar, New Delhi ("Open in Maps" button → https://maps.app.goo.gl/HwXiox1c5et4ou7x6; store it in `editions`/`settings`, not hardcoded) · Format 16 teams (a parish can enter more than one team) · 4 groups · 6-a-side · Fee ₹3,500 per team.
- **Community & Charity bento:** Attend & Cheer · Sponsor the Event · Contribute to Charity — each with a WhatsApp click-to-chat button to Shaun Saju with a prefilled message.
- **Gallery card:** "Match Photos & Videos" button opening the OneDrive/SharePoint gallery link in a new tab. Store this URL in the `settings` table (editable by Super Admin), not hardcoded.

---

## 4. Tournament rules (encode these in logic, not just text)

**Format:** 16 teams → 4 groups (A–D) of 4 → single round-robin (6 matches per group, 24 total) → top 2 per group → Quarter-Finals → Semi-Finals → Final. **No 3rd-place match.** Total: 31 matches on **one pitch**.

**Match durations:**
| Stage | Duration | Draw at full time |
|---|---|---|
| Group | 15 min, single half | Draw stands (W 3 · D 1 · L 0) |
| QF / SF / Final | 20 min (2 × 10, short half-time) | **Straight to penalty shootout** (no extra time) |

**Group tiebreakers (in order):** points → goal difference → goals scored → head-to-head result → coin toss by admin (admin records the toss winner in the app; the table then updates).

**Knockout seeding (avoid same-group rematch in QF):** QF1 A1 v B2 · QF2 B1 v A2 · QF3 C1 v D2 · QF4 D1 v C2 · SF1 W-QF1 v W-QF3 · SF2 W-QF2 v W-QF4. Winners auto-advance into the bracket when a result is confirmed.

**Penalty shootouts:** stored separately (`pens_home`, `pens_away`). Shootout goals do NOT count toward Golden Boot, GD or team goals.

**Squad:** max 8 players; max 2 players from another parish (hard validation, server-side too). Match lineup = Starting 6 + 2 subs. Lineup locks 15 min before kickoff.

**Day schedule:** ground booked 08:00–22:00. First kickoff 09:00. Target finish 20:00, hard limit 21:00.

---

## 5. Fixture & schedule generator

**One pitch only.** Admin inputs: first kickoff (09:00), changeover gap (default 5 min), half-time length (default 2 min), penalty buffer per knockout match (default 5 min), break before QFs (default 15 min), break before Final (default 10 min), minimum rest between a team's matches (default 1 slot).

The generator must:
1. Build the 24 group fixtures in sequence on the single pitch and never schedule a team in back-to-back slots; spread each team's 3 group matches across the day as evenly as possible.
2. Place the 7 knockout slots (4 QF, 2 SF, Final) after the last group match + the break.
3. Show a **feasibility bar**: projected final whistle vs 20:00 target, 21:00 hard limit and 22:00 ground booking end, turning amber/red as each is passed.
4. Allow manual time edits afterwards (Super Admin only).

**Drag-and-drop match reordering (Super Admin only):**
- The Schedule tab shows the day as a vertical list of numbered slots (Match 1, Match 2 … Match 31), each with its kickoff time. Super Admin can drag any match card to another position, e.g. drag Match 3 to position 5 or 6. Use `@dnd-kit` with touch support so it works on a phone at the ground, plus ▲/▼ buttons and a "Move to slot #" input as a fallback.
- **Times belong to slots, not matches:** when a match moves, it takes the kickoff time of its new slot, and the matches in between shift up or down one slot each. Offer a "Swap with" option too (exchange two matches only, everything else stays put).
- Before saving, show a **preview with warnings**: a team playing back-to-back slots, a team playing 3 matches too close together, or a knockout match placed before the matches that decide its teams (e.g. a SF before its QFs). Warnings can be overridden, but a knockout can never be placed before its feeder matches.
- Completed and live matches are locked and cannot be dragged.
- On save: update kickoff times, move lineup locks and reminders, renumber matches, push the new order live to public fixtures via Realtime, notify the managers of every team whose kickoff time changed ("Your match vs X moved from 10:30 to 11:10"), and write before → after to the audit log. Provide an "Undo last reorder" button.
- Score Admin and Form Admin see the schedule read-only — no drag handles, and the server route + RLS reject reorder requests from any role except Super Admin.

**Cascade delay (required):** every match has `scheduled_at` (original plan) and `kickoff_at` (current). In Match Control and Schedule, a **"Delay from this match onward"** action takes N minutes (quick buttons: +5, +10, +15, +30, custom) and shifts `kickoff_at` for that match and **every later match**, keeping the same gaps. Example: +30 on the 09:00 match → 09:00 becomes 09:30, 10:30 becomes 11:00, and so on to the Final. It must also:
- move every lineup lock (15 min before the new kickoff) and lineup reminder;
- post one automatic public announcement + notify all affected managers ("Schedule shifted by 30 min — your next match is now 11:00");
- show the original time struck through next to the new time on public fixtures;
- re-run the feasibility bar;
- be reversible ("Bring forward by N min") and written to the audit log.
Optionally, Score Admin gets a prompt "Match started X min late — shift later matches?" when they press Start after the scheduled time.

**Reference timeline (5-min changeover, no delays):**
| Block | Time |
|---|---|
| Group stage, 24 × 20-min slots | 09:00 – 17:00 |
| Break | 17:00 – 17:15 |
| QFs, 4 × ~30 min | 17:15 – 19:15 |
| SFs, 2 × ~30 min | 19:15 – 20:15 |
| Break | 20:15 – 20:25 |
| Final | 20:25 – ~20:55 |
A 30-min overall delay → Final ends ≈ 21:25: past the 21:00 limit but inside the 22:00 booking. The feasibility bar should suggest recovery options: shorter changeovers (4 min saves ~30 min across the day), a shorter break before QFs, or an 08:30 first kickoff (ground opens 08:00).

---

## 6. Roles, auth & permissions

Use **Supabase Auth (email + password)**. Disable public sign-up. Store role in a `profiles` table and enforce it with **Row Level Security** on every table + checks in server routes. Never expose the `service_role` key to the browser.

| Role | Login | Can do |
|---|---|---|
| **Super Admin** | super@ac.com | Everything: settings, stream URL, gallery URL, group draw, schedule (only role that can reorder/swap matches), edit/delete any record, manage admins, post notifications, view audit log |
| **Score Admin** | score@ac.com | Only: start/end matches, update live score, log goals/assists/cards, record penalty shootout, confirm result. No access to registrations or documents |
| **Form Admin** | form@ac.com | Only: view registrations, payment screenshots and documents; verify/reject advance payment, documents and players; mark balance paid; send reminders. Issuing manager credentials happens **only after** advance payment is verified |
| **Team Manager** | issued per team | Own team only: roster, documents, lineups, own notifications, payment status |
| Public | — | Read-only spectator pages |

**Admin accounts are login IDs only, not real inboxes.** Create super@ac.com, score@ac.com and form@ac.com in the Supabase dashboard (Authentication → Users → Add user → set password → tick **Auto Confirm User**); no email is ever sent to them. Insert their roles into `profiles` via the seed SQL. Because these inboxes don't exist, there is no "forgot password" email for admins: the Super Admin changes any admin's or manager's password from inside the app (server route using the service role key), and the README explains how to reset the Super Admin password from the Supabase dashboard. Disable email-confirmation and "forgot password" flows for these accounts in the UI.

**Manager credentials flow:** when Form Admin clicks *Verify advance payment* → server route (service role) creates the manager's Supabase user with username `team-<slug>` / generated strong password → shows it once to the admin with a **"Send via WhatsApp"** (prefilled wa.me message) and **"Send via Email"** button → forces the manager to change the password on first login.

**Audit log:** every score change, verification, approval and credential issue is written to `audit_log` (who, what, before → after, timestamp). Score Admin can correct a score; the correction stays in the log.

---

## 7. Google Drive: one folder per team (automatic)

Documents live in my Drive parent folder: `12dvcDO2tSACWGTWggAde1dYf8XFsHfrD` (store as env var `DRIVE_PARENT_FOLDER_ID`).

Do NOT use a Google service account for uploads (service accounts have no Drive storage quota and uploads into a personal Drive fail). Instead:

1. Write a **Google Apps Script** (`Code.gs`) that I deploy as a *Web app → Execute as: Me → Access: Anyone*. It exposes `doPost(e)` which:
   - checks a shared secret (`APPS_SCRIPT_SECRET`) in the JSON body, rejects otherwise;
   - action `createTeamFolder` → creates `<Team Name> – <Parish>` under the parent folder with subfolders `00 Logo`, `01 Payment`, `02 Declaration`, `03 Player Proofs`; returns folder IDs. Folders are created only when a real team registers — never pre-created;
   - action `uploadFile` → receives base64 file + target subfolder + filename, saves it, returns file ID and view URL.
2. Next.js server route `/api/drive` calls that web app (never from the browser directly, so the secret stays server-side).
3. Flow: on registration submit → create the team folder → upload the payment screenshot into `01 Payment`. Later manager uploads go into the right subfolder. File naming: `<TEAM>_<DOCTYPE>_<PlayerName>_<YYYYMMDD>.jpg`.
4. Save Drive file IDs/URLs in Supabase so Form Admin can open them from the admin portal.
5. Keep the Drive folder **private** — baptism certificates and IDs are personal data. Never show document links on public pages.
6. Include the full `Code.gs` file plus step-by-step deployment instructions in the README.

Limit uploads to images/PDF, ≤ 5 MB after compression.

---

## 8. Payments

- Total fee **₹3,500** per team. **Advance ₹1,000** is mandatory to register; balance **₹2,500** is paid **at the registration desk on match day morning** (cash or UPI).
- **Match-day desk view** (Form/Super, mobile-friendly): list of 16 teams with balance status, refreshments collected yes/no, documents complete yes/no; one tap marks "Balance received (cash/UPI)" and "Refreshments collected". Teams with unpaid balance are flagged on Match Control before their first kickoff.
- Automatic notification to all managers the evening before and at 08:00 on match day: "Bring ₹2,500 balance to the desk before your first match."
- Registration form shows the GPay/UPI QR (placeholder image in `/public/payment/upi-qr.png`) + UPI ID + instructions, and a mandatory screenshot upload + UPI transaction ID field.
- Payment statuses: `advance_pending` → `advance_verified` (credentials issued) → `balance_pending` → `fully_paid`, or `rejected` (with reason).
- Manager portal shows a payment card: paid / due / status. Form Admin can upload the balance screenshot or mark cash received.

---

## 9. Modules

### 9.1 Public registration (16-team cap)
- **Working prototype: `register.html`** (same folder). Port its layout, copy, validation and states into `/register`: logo bar, "Register your team" title, 16 printed slot tiles filling live, one-column form (Your team · Team contact · Advance payment ticket stub ₹3,500 = ₹1,000 now + ₹2,500 at the desk · Check and submit), square logo crop dialog, client-side screenshot compression, Indian mobile / email / UTR validation, waitlist state when full, and the confirmation ticket (place number, team logo, next steps, WhatsApp help). Replace the QR and UPI ID placeholders with the real ones from `settings`.
- **No pre-filled or dummy teams.** The tournament starts with 0 teams; every team, parish name and Drive folder comes from a real registration.
- **First come, first served:** slots go to the first 16 registrations by submission timestamp (server time). Live slot counter ("12 / 16 slots filled") via Realtime. Handle the race for the last slot inside a database transaction so a 17th team can never get in.
- When 16 slots are taken → form auto-locks and shows "Registration Closed – All 16 Slots Filled"; the form becomes a **waitlist** form (same fields, queue position shown).
- **Admin slot management** (Super; Form can propose): withdraw a team (reason required) or reject it after payment check → slot frees → admin either promotes the next waitlisted team with one click (they get a notification + WhatsApp prefilled message to pay the advance) or replaces it manually. Also: re-open/close registration override, edit team details, and swap a team's group after the draw. Every change goes to the audit log, and a withdrawn team's Drive folder is renamed `[WITHDRAWN] …`, not deleted.
- Fields: Team Name, Parish Name (free text — parishes come from registrations, no fixed list), Representative Name, WhatsApp number (Indian format validation), Email, **team logo (required)**, team colours (primary/secondary pickers), advance payment screenshot, UPI transaction ID, consent checkbox for storing documents.
- **Logo upload:** PNG/JPG/SVG/WebP, ≤ 2 MB, square crop tool before upload, preview on the form. Save the original to the team's Drive `00 Logo` folder AND a compressed 512×512 WebP to a **public Supabase Storage bucket `team-logos`** (logos are shown on public pages, so they must load fast; Drive images are not reliable for embedding). Logos appear on fixtures, tables, bracket, team pages and the live ticker. Fallback to the monogram badge only if a logo fails to load.
- Prevent duplicate team names; the same parish may register more than one team (e.g. "Karol Bagh A" and "Karol Bagh B"). Optionally avoid drawing two teams of the same parish into one group. Basic spam protection (honeypot field + rate limit per IP).
- Confirmation screen: "Admin will verify your payment and send your Team Manager login."

### 9.2 Team Manager portal
- **Checklist card** at the top showing completion: Advance paid ✔ · Declaration letter · 8 player proofs · Balance paid · Lineup for next match.
- Squad (max 8): full name, jersey number (unique within team), position (GK/DEF/MID/FWD), Home vs Guest parish toggle (max 2 guests, enforced), Christian proof upload (Baptism cert / Parish ID). Per-document status badge: Pending · Verified · Rejected (with reason).
- Parish Declaration Letter upload (signed by Parish Priest + Team Captain).
- Roster locks after Form Admin verification **[CONFIRM]** or at a fixed deadline.
- **Lineup selector:** before each match, a prominent banner prompts selection of Starting 6 (exactly 1 GK) + 2 subs; locks 15 min before kickoff; shows a countdown to lock. If not submitted, the last lineup is reused and admins are flagged.
- Notifications inbox (Section 9.4).

### 9.3 Admin portal
Tabs shown according to role.
- **Registrations** (Form/Super): table in registration order with filters, logo preview, document viewer (opens Drive link), verify/reject with reason, issue credentials, waitlist with promote button, withdraw/replace team.
- **Match-day desk** (Form/Super): see Section 8.
- **Documents & players** (Form/Super): per-team checklist and missing-document overview.
- **Groups & draw** (Super): manual assignment or animated random draw (pots optional), only from verified teams.
- **Schedule** (Super edits; Score/Form read-only): generator, drag-and-drop reordering and cascade delay from Section 5.
- **Match Control** (Score/Super): mobile-friendly big-button screen for the touchline — Start / Half-time / End, "Delay from this match onward" (Section 5), +Goal (pick scorer + optional assist from that team's lineup), own goal, yellow/red card, penalty shootout entry, Confirm Result. Clean sheets are auto-credited to the starting GK when the opponent scores 0. Changes push live via Realtime.
- **Notifications** (Super/Form): composer (Section 9.4).
- **Settings** (Super): Twitch channel, gallery URL, UPI ID/QR, contact numbers, registration open/closed override, balance due date.
- **Audit log** (Super).

### 9.4 Notifications
Two channels in one `notifications` table:
- **Public announcements** — shown on a public "Updates" tab and pinned on the home page (e.g. "Group A matches delayed 10 min"). Posted by Super or Form Admin. Optional pin + expiry time.
- **Targeted manager notifications** — to one team, a group, or all managers. Types with templates:
  - 🥤 *Refreshments ready* — "Collect your team's refreshments at the desk before <time>."
  - 💰 *Payment due* — balance amount and deadline
  - 📄 *Missing / rejected document* — lists which player/doc
  - 📋 *Submit lineup* — auto-generated 60 min before each team's kickoff
  - ⏰ *Schedule change* — auto-generated when the schedule shifts
- Managers see an unread badge; mark as read; admins can see who has read each notice.
- Each notice has a **"Also send on WhatsApp"** button that opens a prefilled wa.me message to that team's representative (free; admin taps send).
- **[Optional, still free]** Web Push via service worker + VAPID keys for managers who allow notifications.

### 9.5 Public hub (spectator)
- **Live:** responsive Twitch embed + chat toggle, pulsing "LIVE FROM CLAYGROUNDS" badge, current match scorecard beside it. If stream is offline, show next kickoff.
- **Fixtures & results:** filter by group/stage/team/pitch; each match card shows time, pitch, lineups (once locked), score, scorers, penalties.
- **Tables:** Group A–D tabs (P, W, D, L, GF, GA, GD, PTS, last-3 form), top 2 in gold.
- **Bracket:** visual QF → SF → Final, filling automatically.
- **Leaderboards:** Golden Boot, Most Assists, Golden Glove (clean sheets).
- **Team pages:** squad (names, numbers, positions only — no documents), results.
- **Updates:** public announcements.
- **Gallery:** link to the OneDrive folder.

---

## 10. Data model (Supabase / Postgres)

Generate SQL migrations with RLS policies for: `profiles(role)`, `settings`, `editions` (every other table carries `edition_id`), `teams`, `registrations`, `payments`, `players`, `documents`, `groups`, `matches(stage, group, pitch, kickoff_at, status, home/away scores, pens)`, `lineups`, `match_events(goal, assist, own_goal, yellow, red)`, `notifications`, `notification_reads`, `audit_log`, `waitlist`. Standings and leaderboards must be **SQL views computed from match results**, never typed in by hand.

Two separate seed files:
- `seed.sql` (production): only settings + the 3 admin role rows. **Zero teams.**
- `seed_demo.sql` (dry runs only): 16 clearly fake teams named "DEMO Team 01…16" with 8 players each, a generated schedule and some results, so every screen can be tested. Load it only when `DEMO_MODE=true`. Super Admin gets a "Wipe all demo data" button, and the app shows a red "DEMO MODE" banner whenever demo data exists so it can never go live by accident.

---

## 11. Quality bar

- Every validation rule enforced on the server and in RLS, not only in the UI.
- Accessible: WCAG AA contrast, keyboard navigation, labelled form fields.
- Lighthouse mobile ≥ 90 on public pages.
- Times stored in UTC, displayed in IST (Asia/Kolkata).
- Empty, loading and error states for every screen.
- README: local setup, env vars list, Supabase setup, Apps Script deployment, Vercel deployment, how to create the 3 admin users, match-day checklist.

---

## 12. Build phases (stop after each)

1. Project setup, design system, story intro animation (port `story-intro.html`), public landing page with countdown, gallery link, charity section.
2. Supabase schema, RLS, seed data, auth + 3 admin roles.
3. Registration + Drive Apps Script + payment verification + credential issuing.
4. Manager portal (roster, documents, checklist, notifications inbox).
5. Groups, schedule generator, Match Control, Realtime scores, tables, bracket, leaderboards.
6. Notifications composer + automatic notifications + optional Web Push.
7. Live page (Twitch), PWA, performance pass, README, Vercel deploy.
