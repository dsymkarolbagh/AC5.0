import { Suspense } from "react";
import { formatPhone } from "@/lib/phone";
import { requireRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { waLink } from "@/lib/content";
import { PromoteButton, RejectPayment, RemoveTeam, ResendLogin, VerifyButton } from "./RegButtons";

type Reg = {
  id: string; team_id: string | null; team_name: string; parish: string; rep_name: string; rep_whatsapp: string; rep_email: string | null;
  upi_txn_id: string | null; payment_path: string | null; logo_url: string | null; colour_primary: string; colour_secondary: string;
  drive_folder_url: string | null; status: "placed" | "waitlisted" | "withdrawn" | "rejected"; decision_reason: string | null; created_at: string;
};
type Team = { id: string; slug: string; place_no: number | null; payment_status: string; status: string };
type Pay = { team_id: string; status: string; reject_reason: string | null; verified_at: string | null; upi_txn_id: string | null; file_path: string | null };

const when = (iso: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
const phone = formatPhone;

const BADGE: Record<string, [string, string]> = {
  advance_pending: ["Advance to check", "bg-gold text-navy"],
  advance_verified: ["Advance verified", "bg-[#1E6B4E] text-paper"],
  balance_pending: ["Balance due", "bg-gold text-navy"],
  fully_paid: ["Fully paid", "bg-[#1E6B4E] text-paper"],
  rejected: ["Payment not received", "bg-red text-paper"],
};

async function RegistrationsContent() {
  const me = await requireRole("super_admin", "form_admin");
  const isSuper = me.role === "super_admin";
  const admin = supabaseAdmin();
  const { data: ed } = await admin.from("editions").select("id,number").eq("is_current", true).maybeSingle();
  if (!ed) return <p>No current edition is set.</p>;

  const [{ data: regs }, { data: teams }, { data: pays }, { data: waits }, { data: mgrs }, { data: slot }] = await Promise.all([
    admin.from("registrations").select("*").eq("edition_id", ed.id).order("created_at"),
    admin.from("teams").select("id,slug,place_no,payment_status,status").eq("edition_id", ed.id),
    admin.from("payments").select("team_id,status,reject_reason,verified_at,upi_txn_id,file_path").eq("edition_id", ed.id).eq("kind", "advance"),
    admin.from("waitlist").select("id,registration_id,status,created_at").eq("edition_id", ed.id).in("status", ["waiting", "invited"]).order("created_at"),
    admin.from("profiles").select("team_id").eq("role", "team_manager"),
    admin.from("public_slot_status").select("taken,cap,waiting").eq("edition_id", ed.id).maybeSingle(),
  ]);
  const all = (regs ?? []) as Reg[];
  const team = new Map(((teams ?? []) as Team[]).map((t) => [t.id, t]));
  const pay = new Map(((pays ?? []) as Pay[]).map((p) => [p.team_id, p]));
  const hasLogin = new Set((mgrs ?? []).map((m) => m.team_id));
  const regById = new Map(all.map((r) => [r.id, r]));

  // signed, short-lived links to the private screenshots
  const paths = [...new Set(all.map((r) => r.payment_path).concat([...pay.values()].map((p) => p.file_path)).filter(Boolean) as string[])];
  const signed = new Map<string, string>();
  if (paths.length) {
    const { data } = await admin.storage.from("team-files").createSignedUrls(paths, 60 * 60);
    for (const s of data ?? []) if (s.signedUrl && s.path) signed.set(s.path, s.signedUrl);
  }

  const placed = all.filter((r) => r.status === "placed" && r.team_id).sort((a, b) => (team.get(a.team_id!)?.place_no ?? 99) - (team.get(b.team_id!)?.place_no ?? 99));
  const waiting = (waits ?? []).map((w) => ({ w, r: regById.get(w.registration_id)! })).filter((x) => x.r);
  const gone = all.filter((r) => r.status === "withdrawn" || r.status === "rejected");
  const free = (slot?.taken ?? 0) < (slot?.cap ?? 16);

  const Contact = ({ r }: { r: Reg }) => (
    <p className="m-0 text-sm">
      {r.rep_name} · <a href={waLink(`Hi ${r.rep_name.split(" ")[0]}, this is about ${r.team_name}'s registration for Augustine Championship ${ed.number}.`, r.rep_whatsapp)} target="_blank" rel="noopener">{phone(r.rep_whatsapp)}</a>
      {r.rep_email && <> · <a href={`mailto:${r.rep_email}`}>{r.rep_email}</a></>}
    </p>
  );
  const Logo = ({ r }: { r: Reg }) => (
    // eslint-disable-next-line @next/next/no-img-element
    r.logo_url ? <img src={r.logo_url} alt="" width={64} height={64} className="size-16 flex-none border-2 border-navy bg-paper object-cover" />
      : <span className="size-16 flex-none border-2 border-navy" style={{ background: `linear-gradient(135deg, ${r.colour_primary} 50%, ${r.colour_secondary} 50%)` }} />
  );
  const Proof = ({ path, utr }: { path: string | null; utr: string | null }) => (
    <p className="m-0 text-sm">
      UPI ref: <b className="font-mono">{utr ?? "—"}</b>
      {path && signed.get(path) && <> · <a href={signed.get(path)} target="_blank" rel="noopener">Open screenshot ↗</a></>}
    </p>
  );

  return (
    <>
      <h1 className="m-0 mb-2 font-display text-[clamp(36px,5vw,56px)] leading-none font-black text-navy uppercase">Registrations</h1>
      <p className="m-0 mb-6 max-w-[70ch] text-muted">
        {slot?.taken ?? 0} of {slot?.cap ?? 16} places taken · {waiting.length} waiting. Check each UPI reference against your bank app, then verify: that issues the team’s manager login.
        {!isSuper && " Only the Super Admin can withdraw teams or promote from the waitlist."}
      </p>

      <h2 className="m-0 mb-3 font-display text-3xl font-black text-navy">Places</h2>
      {placed.length === 0 && <p className="mb-8 border-2 border-dashed border-muted bg-paper-2 p-5 text-muted">No teams yet. Registrations appear here the moment a team submits the form.</p>}
      <ol className="m-0 mb-10 grid list-none gap-4 p-0">
        {placed.map((r) => {
          const t = team.get(r.team_id!)!, p = pay.get(r.team_id!);
          const [label, cls] = BADGE[t.payment_status] ?? [t.payment_status, "bg-paper text-navy"];
          const canVerify = t.payment_status === "advance_pending" || t.payment_status === "rejected";
          return (
            <li key={r.id} className="grid gap-4 border-2 border-navy bg-paper-2 p-4 shadow-print md:grid-cols-[minmax(0,1fr)_280px]">
              <div className="flex min-w-0 gap-4">
                <b className="w-10 flex-none font-display text-4xl leading-none font-black text-red">{t.place_no}</b>
                <Logo r={r} />
                <div className="grid min-w-0 gap-1">
                  <p className="m-0 font-display text-2xl leading-tight font-black">{r.team_name} <span className="font-sans text-base font-normal text-muted">· {r.parish}</span></p>
                  <Contact r={r} />
                  <Proof path={p?.file_path ?? r.payment_path} utr={p?.upi_txn_id ?? r.upi_txn_id} />
                  <p className="m-0 flex flex-wrap items-center gap-2 text-sm">
                    <span className={`px-2 py-0.5 text-xs font-bold ${cls}`}>{label}</span>
                    {hasLogin.has(r.team_id) && <span className="text-xs text-muted">Login issued: team-{t.slug}</span>}
                    {p?.reject_reason && t.payment_status === "rejected" && <span className="text-xs text-red">{p.reject_reason}</span>}
                    <span className="text-xs text-muted">Registered {when(r.created_at)}</span>
                    {r.drive_folder_url && <a className="text-xs" href={r.drive_folder_url} target="_blank" rel="noopener">Drive folder ↗</a>}
                  </p>
                </div>
              </div>
              <div className="grid content-start gap-2">
                {canVerify && <VerifyButton team={r.team_id!} name={r.team_name} again={t.payment_status === "rejected"} />}
                {t.payment_status === "advance_pending" && <RejectPayment team={r.team_id!} />}
                {hasLogin.has(r.team_id) && <ResendLogin team={r.team_id!} name={r.team_name} />}
                {isSuper && <RemoveTeam team={r.team_id!} name={r.team_name} />}
              </div>
            </li>
          );
        })}
      </ol>

      <h2 className="m-0 mb-3 font-display text-3xl font-black text-navy">Waitlist</h2>
      {waiting.length === 0 ? <p className="mb-10 text-muted">Nobody is waiting.</p> : (
        <ol className="m-0 mb-10 grid list-none gap-4 p-0">
          {waiting.map(({ w, r }, i) => (
            <li key={w.id} className="grid gap-4 border-2 border-navy bg-paper p-4 md:grid-cols-[minmax(0,1fr)_280px]">
              <div className="flex min-w-0 gap-4">
                <b className="w-10 flex-none font-display text-4xl leading-none font-black text-navy">{i + 1}</b>
                <Logo r={r} />
                <div className="grid min-w-0 gap-1">
                  <p className="m-0 font-display text-2xl leading-tight font-black">{r.team_name} <span className="font-sans text-base font-normal text-muted">· {r.parish}</span></p>
                  <Contact r={r} />
                  {r.upi_txn_id ? <><Proof path={r.payment_path} utr={r.upi_txn_id} /><p className="m-0 text-xs font-bold text-red">Paid the advance just as places filled: refund it, or promote them first.</p></> : <p className="m-0 text-xs text-muted">Joined {when(w.created_at)} · no payment yet</p>}
                </div>
              </div>
              <div className="grid content-start gap-2">{isSuper ? <PromoteButton wait={w.id} name={r.team_name} disabled={!free} /> : <span className="text-sm text-muted">Super Admin promotes</span>}</div>
            </li>
          ))}
        </ol>
      )}

      {gone.length > 0 && (
        <>
          <h2 className="m-0 mb-3 font-display text-3xl font-black text-navy">Withdrawn & rejected</h2>
          <ul className="m-0 grid list-none gap-2 p-0">
            {gone.map((r) => (
              <li key={r.id} className="border-l-4 border-muted bg-paper-2 px-4 py-2 text-sm">
                <b>{r.team_name}</b> · {r.parish} · <span className="uppercase">{r.status}</span>{r.decision_reason && <> · {r.decision_reason}</>}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

export default function RegistrationsPage() {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><RegistrationsContent /></Suspense>;
}
