import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { Composer } from "./Composer";
import { deleteNotice, moveNotice, togglePin } from "./actions";
import { EditNotice } from "./EditNotice";

const when = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
/** ISO time -> value for a datetime-local input, in IST. */
const istLocal = (iso: string | null) => (iso ? new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" }).slice(0, 16).replace(" ", "T") : "");
const btn = "inline-flex min-h-11 cursor-pointer items-center border-2 border-navy bg-paper px-3 text-sm font-semibold text-navy";

async function NotificationsContent() {
  await requireRole("super_admin", "form_admin", "score_admin");
  const admin = supabaseAdmin();
  const { data: ed } = await admin.from("editions").select("id").eq("is_current", true).maybeSingle();
  if (!ed) return <p>No current edition is set.</p>;
  const [{ data: teams }, { data: groups }, { data: notes }, { data: mgrs }, { data: players }, { data: docs }] = await Promise.all([
    admin.from("teams").select("id,name,group_id").eq("edition_id", ed.id).in("status", ["registered", "active"]).order("name"),
    admin.from("groups").select("id,name").eq("edition_id", ed.id).order("name"),
    admin.from("notifications").select("id,audience,team_id,group_id,title,body,pinned,expires_at,template,auto_key,created_at,sort_at,notification_reads(user_id,read_at)").eq("edition_id", ed.id).order("pinned", { ascending: false }).order("sort_at", { ascending: false }).limit(100),
    admin.from("profiles").select("id,team_id").eq("role", "team_manager"),
    admin.from("players").select("id,team_id,full_name,status").eq("edition_id", ed.id),
    admin.from("current_documents").select("team_id,kind,player_id,status").eq("edition_id", ed.id).in("kind", ["declaration", "player_proof"]),
  ]);
  const tList = teams ?? [];
  const tName = new Map(tList.map((t) => [t.id, t.name]));
  const gName = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const mgrTeam = new Map((mgrs ?? []).map((m) => [m.id, m.team_id as string]));

  // what each team still owes, for the "missing document" template
  const missing: Record<string, string[]> = {};
  for (const t of tList) {
    const out: string[] = [];
    const decl = (docs ?? []).find((d) => d.team_id === t.id && d.kind === "declaration");
    if (!decl) out.push("parish declaration (signed online by the priest)"); else if (decl.status === "rejected") out.push("parish declaration (rejected: sign again)");
    for (const p of (players ?? []).filter((x) => x.team_id === t.id)) {
      const d = (docs ?? []).find((x) => x.player_id === p.id);
      if (!d) out.push(`ID proof for ${p.full_name}`); else if (d.status === "rejected") out.push(`ID proof for ${p.full_name} (rejected)`);
    }
    if (out.length) missing[t.id] = out;
  }

  const recipients = (n: { audience: string; team_id: string | null; group_id: string | null }) =>
    n.audience === "team" ? tList.filter((t) => t.id === n.team_id)
    : n.audience === "group" ? tList.filter((t) => t.group_id === n.group_id)
    : n.audience === "all_teams" ? tList : [];
  const to = (n: { audience: string; team_id: string | null; group_id: string | null }) =>
    n.audience === "public" ? "Public" : n.audience === "all_teams" ? "All teams" : n.audience === "group" ? `Group ${gName.get(n.group_id ?? "") ?? "?"}` : tName.get(n.team_id ?? "") ?? "Team";

  return (
    <>
      <h1 className="m-0 mb-2 font-display text-[clamp(36px,5vw,56px)] leading-none font-black text-navy uppercase">Notifications</h1>
      <p className="m-0 mb-6 max-w-[70ch] text-muted">Public announcements go on the Updates page (and the home page if pinned). Team messages appear in each manager&apos;s portal. Payment reminders, lineup reminders, schedule changes and rejected documents are sent automatically.</p>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Composer teams={tList.map((t) => ({ id: t.id, name: t.name }))} groups={(groups ?? []).map((g) => ({ id: g.id, name: g.name }))} missing={missing} />
        <section aria-labelledby="sentH">
          <h2 id="sentH" className="m-0 mb-1 font-display text-3xl font-black text-navy uppercase">Sent</h2>
          <p className="m-0 mb-3 text-sm text-muted">Shown in the same order as on the Updates page and in the managers&apos; portal. Pinned ones always stay on top.</p>
          {(notes ?? []).length === 0 ? <p className="text-muted">Nothing sent yet.</p> : [
            { key: "pub", label: "Public · Updates page", list: (notes ?? []).filter((n) => n.audience === "public") },
            { key: "team", label: "Team messages · Manager portal", list: (notes ?? []).filter((n) => n.audience !== "public") },
          ].filter((g) => g.list.length > 0).map((g) => (
            <div key={g.key} className="mb-6">
            <h3 className="m-0 mb-2 text-sm font-bold tracking-[.12em] text-muted uppercase">{g.label}</h3>
            <ol className="m-0 grid list-none gap-3 p-0">
              {g.list.map((n, i) => {
                const prev = g.list[i - 1], next = g.list[i + 1];
                const canUp = !!prev && prev.pinned === n.pinned, canDown = !!next && next.pinned === n.pinned;
                const rc = recipients(n);
                const readBy = new Set((n.notification_reads ?? []).map((r) => mgrTeam.get(r.user_id)).filter(Boolean));
                return (
                  <li key={n.id} className="border-2 border-navy bg-paper-2 p-3">
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                      <b className="bg-navy px-1.5 py-0.5 text-paper">{to(n)}</b>
                      <span className="text-muted">{when(n.created_at)}</span>
                      {n.auto_key && <span className="font-semibold text-muted">automatic</span>}
                      {n.pinned && <span className="bg-gold px-1.5 py-0.5 font-bold text-navy">Pinned</span>}
                      {n.expires_at && <span className="text-muted">hides {when(n.expires_at)}</span>}
                    </div>
                    <b className="block text-navy">{n.title}</b>
                    <p className="m-0 text-sm whitespace-pre-line">{n.body}</p>
                    {rc.length > 0 && (
                      <details className="mt-2 text-sm">
                        <summary className="min-h-11 cursor-pointer py-2 font-semibold">Read by {rc.filter((t) => readBy.has(t.id)).length} of {rc.length}</summary>
                        <ul className="m-0 grid list-none gap-1 p-0 sm:grid-cols-2">
                          {rc.map((t) => <li key={t.id} className={readBy.has(t.id) ? "" : "text-muted"}>{readBy.has(t.id) ? "✓" : "○"} {t.name}</li>)}
                        </ul>
                      </details>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <form action={moveNotice}><input type="hidden" name="id" value={n.id} /><input type="hidden" name="dir" value="up" /><button className={`${btn} disabled:cursor-default disabled:opacity-40`} disabled={!canUp} aria-label={`Move “${n.title}” up`}>↑ Up</button></form>
                      <form action={moveNotice}><input type="hidden" name="id" value={n.id} /><input type="hidden" name="dir" value="down" /><button className={`${btn} disabled:cursor-default disabled:opacity-40`} disabled={!canDown} aria-label={`Move “${n.title}” down`}>↓ Down</button></form>
                      {n.audience === "public" && (
                        <form action={togglePin}><input type="hidden" name="id" value={n.id} /><input type="hidden" name="pinned" value={String(!n.pinned)} /><button className={btn}>{n.pinned ? "Unpin" : "Pin on home"}</button></form>
                      )}
                      <form action={deleteNotice}><input type="hidden" name="id" value={n.id} /><button className={btn}>Delete</button></form>
                    </div>
                    <EditNotice n={{ id: n.id, title: n.title, body: n.body, audience: n.audience, expires_local: istLocal(n.expires_at) }} />
                  </li>
                );
              })}
            </ol>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

export default function NotificationsPage() {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><NotificationsContent /></Suspense>;
}
