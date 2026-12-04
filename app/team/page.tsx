import type { Metadata } from "next";
import { LogoChanger } from "./LogoChanger";
import { DeclarationForm, RemoveDeclaration } from "./Declaration";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { waLink } from "@/lib/content";
import { getSettings } from "@/lib/data";
import { signOut } from "@/app/(auth)/actions";
import { markRead } from "./actions";
import { LineupPicker, PlayerActions, PlayerForm, UploadDoc, type Player } from "./TeamForms";
import { PushToggle } from "@/components/pwa/PushToggle";
import Link from "next/link";
import { PortalBrand } from "@/components/PortalBrand";

export const metadata: Metadata = { title: "My team", robots: { index: false } };

type Doc = { id: string; kind: string; player_id: string | null; status: "pending" | "verified" | "rejected"; reject_reason: string | null; file_path: string | null; drive_url: string | null; created_at: string };
type PlayerRow = Player & { status: "pending" | "verified" | "rejected"; reject_reason: string | null };

const ist = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...o }).format(new Date(iso));
const H2 = ({ id, children }: { id: string; children: React.ReactNode }) => <h2 id={id} className="m-0 mb-3 font-display text-3xl leading-none font-black text-navy uppercase">{children}</h2>;
const Card = ({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) => (
  <section aria-labelledby={label} className={`border-2 border-navy bg-paper-2 p-5 shadow-print ${className}`}>{children}</section>
);

function Badge({ status, reason }: { status?: "pending" | "verified" | "rejected" | "missing"; reason?: string | null }) {
  const s = status ?? "missing";
  const map = {
    missing: ["Not uploaded", "border-2 border-dashed border-muted text-muted"],
    pending: ["Being checked", "bg-gold text-navy"],
    verified: ["Verified", "bg-[#1E6B4E] text-paper"],
    rejected: ["Rejected", "bg-red text-paper"],
  } as const;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className={`px-2 py-0.5 text-xs font-bold ${map[s][1]}`}>{map[s][0]}</span>
      {s === "rejected" && reason && <span className="text-xs font-semibold text-red">{reason}</span>}
    </span>
  );
}

async function TeamHome() {
  const me = await requireRole("team_manager");
  const sb = await supabaseServer();
  const teamId = me.teamId!;
  const [{ data: team }, { data: pays }, { data: players }, { data: docs }, { data: lock }, { data: lockedNow }, s] = await Promise.all([
    sb.from("teams").select("id,name,parish,payment_status,status,logo_url,group_id").eq("id", teamId).maybeSingle(),
    sb.from("payments").select("kind,status,amount,reject_reason").eq("team_id", teamId),
    sb.from("players").select("id,full_name,jersey_no,position,is_guest,status,reject_reason").eq("team_id", teamId).order("jersey_no"),
    sb.from("current_documents").select("id,kind,player_id,status,reject_reason,file_path,drive_url,created_at").eq("team_id", teamId),
    sb.from("settings").select("value").eq("key", "roster_lock_at").maybeSingle(),
    sb.rpc("roster_locked"),
    getSettings(),
  ]);
  const { data: decl } = await sb.from("parish_declarations").select("priest_name,priest_phone,players,signed_at").eq("team_id", teamId).order("signed_at", { ascending: false }).limit(1).maybeSingle();
  if (!team) return <p>Your team could not be found. Please contact the organisers.</p>;
  if (team.status === "withdrawn" || team.status === "rejected") return <p>Your team is no longer registered for this edition.</p>;

  const squad = (players ?? []) as PlayerRow[];
  const allDocs = (docs ?? []) as Doc[];
  const proof = new Map(allDocs.filter((d) => d.kind === "player_proof").map((d) => [d.player_id!, d]));
  const declaration = allDocs.find((d) => d.kind === "declaration");
  const lockAt = typeof lock?.value === "string" ? lock.value : null;
  const locked = lockedNow === true; // decided by the database clock, same rule as the squad trigger
  const guests = squad.filter((p) => p.is_guest).length;
  const advance = (pays ?? []).find((p) => p.kind === "advance");
  const signedIds = new Set(((decl?.players ?? []) as { id: string; name: string; guest: boolean }[]).map((p) => `${p.id}|${p.name}|${p.guest}`));
  const squadChanged = !!decl && (signedIds.size !== squad.length || squad.some((p) => !signedIds.has(`${p.id}|${p.full_name}|${p.is_guest}`)));

  // signed links to the manager's own files (1 hour)
  const paths = allDocs.map((d) => d.file_path).filter(Boolean) as string[];
  const signed = new Map<string, string>();
  if (paths.length) {
    const { data } = await supabaseAdmin().storage.from("team-files").createSignedUrls(paths, 3600);
    for (const x of data ?? []) if (x.path && x.signedUrl) signed.set(x.path, x.signedUrl);
  }
  const view = (d?: Doc) => (d?.file_path && signed.get(d.file_path)) || d?.drive_url || null;

  // next match and our lineup for it
  const { data: next } = await sb.from("matches")
    .select("id,code,kickoff_at,home_team_id,away_team_id,home_source,away_source")
    .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`).eq("status", "scheduled")
    .order("kickoff_at").limit(1).maybeSingle();
  let opponent = "TBC", lineup = { starters: [] as string[], subs: [] as string[], gk: null as string | null };
  if (next) {
    const oppId = next.home_team_id === teamId ? next.away_team_id : next.home_team_id;
    if (oppId) opponent = (await sb.from("teams").select("name").eq("id", oppId).maybeSingle()).data?.name ?? "TBC";
    const { data: l } = await sb.from("lineups").select("player_id,role,is_gk").eq("match_id", next.id).eq("team_id", teamId);
    lineup = { starters: (l ?? []).filter((x) => x.role === "starter").map((x) => x.player_id), subs: (l ?? []).filter((x) => x.role === "sub").map((x) => x.player_id), gk: (l ?? []).find((x) => x.is_gk)?.player_id ?? null };
  }
  const lockISO = next ? new Date(new Date(next.kickoff_at).getTime() - 15 * 60_000).toISOString() : null;

  // notifications for this team (RLS filters to ours, all teams, our group and public)
  const [{ data: notes }, { data: reads }] = await Promise.all([
    sb.from("notifications").select("id,title,body,created_at,audience,pinned").in("audience", ["team", "all_teams", "group", "public"]).order("pinned", { ascending: false }).order("sort_at", { ascending: false }).limit(20),
    sb.from("notification_reads").select("notification_id").eq("user_id", me.id),
  ]);
  const read = new Set((reads ?? []).map((r) => r.notification_id));
  const unread = (notes ?? []).filter((n) => !read.has(n.id)).length;

  // checklist
  const advanceOk = ["advance_verified", "balance_pending", "fully_paid"].includes(team.payment_status);
  const verifiedPlayers = squad.filter((p) => p.status === "verified").length;
  const proofsOk = squad.length >= 6 && squad.every((p) => p.status === "verified");
  const steps: [string, boolean, string][] = [
    ["Advance paid", advanceOk, advanceOk ? "₹1,000 verified" : team.payment_status === "rejected" ? "Payment not received: see below" : "Waiting for the organisers"],
    ["Parish declaration", declaration?.status === "verified" && !squadChanged, declaration ? (squadChanged ? "Squad changed: sign again" : declaration.status === "verified" ? "Verified" : declaration.status === "rejected" ? "Rejected: sign again" : "Being checked") : "Not signed yet"],
    ["Player proofs", proofsOk, `${verifiedPlayers} of ${squad.length} players verified${squad.length < 6 ? " · add at least 6" : ""}`],
    ["Balance paid", team.payment_status === "fully_paid", team.payment_status === "fully_paid" ? "Fully paid" : "₹2,500 · our volunteers will contact you"],
    ["Lineup for next match", !!next && lineup.starters.length === 6, next ? (lineup.starters.length === 6 ? "Saved" : "Not picked yet") : "Fixtures not out yet"],
  ];
  const first = s.contact.name.split(" ")[0];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <LogoChanger url={team.logo_url} name={team.name} />
        <div className="min-w-0 flex-1">
          <h1 className="m-0 font-display text-[clamp(36px,7vw,64px)] leading-none font-black text-navy uppercase misreg">{team.name}</h1>
          <p className="m-0 mt-1 text-muted">{team.parish} · Team Manager</p>
        </div>
        <form action={signOut}><button className="min-h-11 cursor-pointer border-2 border-navy bg-transparent px-4 font-semibold text-navy">Sign out</button></form>
      </div>

      <div className="mb-6">
        <PushToggle title="Match alerts on this phone"
          offText="Get a notification when you're next on the pitch, 30 minutes before kick-off, and for lineup and payment reminders."
          onText="Alerts are on. You'll be told when you're next, 30 minutes before kick-off, and when the organisers message your team." />
      </div>

      {/* checklist */}
      <Card label="ckH" className="mb-6 bg-navy text-paper shadow-[4px_4px_0_var(--red)]">
        <h2 id="ckH" className="m-0 mb-3 font-display text-3xl leading-none font-black text-paper uppercase">Your checklist</h2>
        <ol className="m-0 grid list-none gap-2 p-0 sm:grid-cols-5">
          {steps.map(([t, ok, sub]) => (
            <li key={t} className={`border-2 p-3 ${ok ? "border-gold" : "border-line-dk"}`}>
              <span aria-hidden="true" className={`mb-1 block font-display text-2xl leading-none ${ok ? "text-gold" : "text-muted-dk"}`}>{ok ? "✓" : "○"}</span>
              <b className="block text-sm">{t}</b><span className="text-xs text-muted-dk">{sub}</span>
            </li>
          ))}
        </ol>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid content-start gap-6">
          {/* lineup */}
          {next && lockISO && (
            <Card label="luH" className="border-red">
              <H2 id="luH">Lineup · {next.code}</H2>
              <p className="m-0 mb-3 text-sm text-muted">Kick-off {ist(next.kickoff_at, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}. Pick 6 starters (one goalkeeper) and up to 2 subs. If you miss the lock, your last lineup is used.</p>
              {squad.length < 6 ? <p className="m-0 font-semibold">Add at least 6 players to pick a lineup.</p>
                : <LineupPicker match={next.id} players={squad} current={lineup} lockISO={lockISO} opponent={opponent} />}
            </Card>
          )}

          {/* squad */}
          <Card label="sqH">
            <H2 id="sqH">Squad · {squad.length}/8</H2>
            <p className="m-0 mb-4 text-sm text-muted">
              Up to 8 players, at most 2 from outside your parish ({guests}/2 used). Each player needs a Christian proof: a baptism certificate or parish ID.
              {lockAt && !locked && <> Squad changes close {ist(lockAt, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}.</>}
            </p>
            {locked && <p className="mb-4 border-2 border-red bg-[#FCE3E7] p-3 font-semibold text-[#8E0E22]">The squad is locked. For changes, WhatsApp the organisers.</p>}
            {squad.length === 0 && <p className="mb-4 text-muted">No players yet. Add your first one below.</p>}
            <ul className="m-0 mb-4 grid list-none gap-3 p-0">
              {squad.map((p) => {
                const d = proof.get(p.id), url = view(d);
                return (
                  <li key={p.id} className="grid gap-3 border-2 border-[#D9CDB2] bg-paper p-3 sm:grid-cols-[48px_minmax(0,1fr)_auto]">
                    <b className="font-display text-3xl leading-none text-red">{p.jersey_no}</b>
                    <div className="grid min-w-0 gap-1">
                      <span className="font-semibold">{p.full_name}{p.is_guest && <span className="ml-2 border border-navy px-1.5 text-xs">Guest</span>}</span>
                      <span className="text-xs text-muted">{{ GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" }[p.position]}</span>
                      <span className="flex flex-wrap items-center gap-2 text-sm">
                        Proof: <Badge status={d ? p.status : "missing"} reason={p.reject_reason ?? d?.reject_reason} />
                        {url && <a href={url} target="_blank" rel="noopener" className="text-xs">View ↗</a>}
                      </span>
                    </div>
                    <div className="grid content-start gap-2">
                      {!locked && <UploadDoc kind="player_proof" player={p.id} label={d ? "Replace proof" : "Upload proof"} />}
                      <PlayerActions player={p} guestsLeft={2 - guests} locked={locked} />
                    </div>
                  </li>
                );
              })}
            </ul>
            {!locked && squad.length < 8 && <PlayerForm guestsLeft={2 - guests} />}
          </Card>

          {/* declaration */}
          <Card label="dcH">
            <H2 id="dcH">Parish declaration</H2>
            <p className="m-0 mb-3 text-sm text-muted">Signed online by your parish priest, confirming your players belong to the parish. No printing: open this page on your phone, give it to the priest to fill in and sign with a finger.</p>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <Badge status={declaration?.status} reason={declaration?.reject_reason} />
              {view(declaration) && <a href={view(declaration)!} target="_blank" rel="noopener" className="text-sm">View signed page ↗</a>}
              {declaration && !locked && <RemoveDeclaration />}
            </div>
            {decl && <p className="m-0 mb-3 text-sm">Signed by <b>{decl.priest_name}</b> ({decl.priest_phone}) on {new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(decl.signed_at))}.</p>}
            {squadChanged && <p role="alert" className="m-0 mb-3 border-2 border-red bg-[#FCE3E7] p-3 text-sm font-semibold text-[#8E0E22]">Your squad changed after the priest signed. Ask the priest to sign again for the new squad.</p>}
            <DeclarationForm team={team.name} parish={team.parish} players={squad} again={!!declaration && declaration.status !== "rejected" && !squadChanged} />
          </Card>
        </div>

        <div className="grid content-start gap-6">
          {/* payment */}
          <Card label="pyH">
            <H2 id="pyH">Payment</H2>
            <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 text-sm">
              <dt>Advance · ₹1,000</dt>
              <dd className="m-0 text-right"><Badge status={advanceOk ? "verified" : advance?.status === "rejected" ? "rejected" : "pending"} reason={advance?.reject_reason} /></dd>
              <dt>Balance · ₹2,500</dt>
              <dd className="m-0 text-right">{team.payment_status === "fully_paid" ? <Badge status="verified" /> : <span className="text-xs font-semibold">Pending</span>}</dd>
            </dl>
            <p className="m-0 mt-3 text-xs text-muted">Our volunteers will call you to arrange the ₹2,500 balance (cash or UPI). Questions? WhatsApp the organisers below.</p>
          </Card>

          {/* inbox */}
          <Card label="nbH">
            <H2 id="nbH">Messages{unread > 0 && <span className="ml-2 bg-red px-2 py-0.5 align-middle font-sans text-sm text-paper">{unread} new</span>}</H2>
            {(notes ?? []).length === 0 ? <p className="m-0 text-sm text-muted">No messages yet. Updates from the organisers appear here.</p> : (
              <ul className="m-0 grid list-none gap-3 p-0">
                {(notes ?? []).map((n) => (
                  <li key={n.id} className={`border-l-4 p-3 ${read.has(n.id) ? "border-[#D9CDB2] bg-paper" : "border-red bg-paper"}`}>
                    <b className="block">{n.title}</b>
                    <p className="m-0 text-sm whitespace-pre-line">{n.body}</p>
                    <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted">
                      {ist(n.created_at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                      {!read.has(n.id) && <form action={markRead}><input type="hidden" name="id" value={n.id} /><button className="min-h-11 cursor-pointer border-0 bg-transparent px-1 text-xs font-semibold text-navy underline">Mark as read</button></form>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <a href={waLink(`Hi ${first}, this is ${team.name}'s manager. `, s.contact.phone)} target="_blank" rel="noopener"
            className="inline-flex min-h-12 items-center justify-center bg-[#1E6B4E] px-5 font-bold text-paper no-underline">Questions? WhatsApp {first}</a>
        </div>
      </div>
    </>
  );
}

export default function TeamPage() {
  return (
    <>
    <header className="border-b-4 border-gold bg-navy">
      <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-3 px-4 py-3 sm:px-[5vw]">
        <PortalBrand label="Team" />
        <Link href="/fixtures" className="inline-flex min-h-11 items-center text-sm font-semibold text-paper">Fixtures</Link>
      </div>
    </header>
    <main id="main" className="paper min-h-[80vh] px-4 py-10 sm:px-[5vw]">
      <div className="mx-auto max-w-[1180px]">
        <Suspense fallback={<p className="text-muted">Loading…</p>}><TeamHome /></Suspense>
      </div>
    </main>
    </>
  );
}
