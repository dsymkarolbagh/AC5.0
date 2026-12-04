import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { LiveRefresh } from "@/components/LiveRefresh";
import { Generator, ScheduleBoard, type Row } from "./ScheduleBoard";

async function ScheduleContent() {
  const me = await requireRole("super_admin", "score_admin", "form_admin");
  const sb = await supabaseServer();
  const { data: ed } = await sb.from("editions").select("id,kickoff_at").eq("is_current", true).maybeSingle();
  if (!ed?.kickoff_at) return <p>Set the match day for the current edition first.</p>;
  const [{ data: matches }, { data: teams }, { data: groups }, { data: undo }] = await Promise.all([
    sb.from("matches").select("id,code,stage,slot_no,status,group_id,home_team_id,away_team_id,home_source,away_source,scheduled_at,kickoff_at").eq("edition_id", ed.id).order("slot_no"),
    sb.from("teams").select("id,name,status").eq("edition_id", ed.id),
    sb.from("groups").select("id,name").eq("edition_id", ed.id),
    me.role === "super_admin" ? supabaseAdmin().from("settings").select("value").eq("key", "last_reorder").maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const name = new Map((teams ?? []).map((t) => [t.id, t.name]));
  const gName = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const drawn = (teams ?? []).filter((t) => t.status === "active").length === 16;
  const rows: Row[] = (matches ?? []).map((m) => ({
    ...m, group: m.group_id ? gName.get(m.group_id) ?? null : null,
    home: m.home_team_id ? name.get(m.home_team_id) ?? null : null, away: m.away_team_id ? name.get(m.away_team_id) ?? null : null,
  }));
  return (
    <>
      <h1 className="m-0 mb-2 font-display text-[clamp(36px,5vw,56px)] leading-none font-black text-navy uppercase">Schedule</h1>
      <p className="m-0 mb-6 max-w-[70ch] text-muted">
        {me.role === "super_admin" ? "Drag a match (or use ▲/▼, Move to, Swap) and save. Times belong to the slots. Live and finished matches are locked; a knockout can never come before its feeder matches."
          : me.role === "score_admin" ? "Read-only order. Use Delay… to push this match and every later one back (or bring them forward)."
          : "Read-only. Only the Super Admin can reorder; Score Admins can delay."}
      </p>
      {rows.length === 0 ? (me.role === "super_admin" ? <Generator dayISO={ed.kickoff_at} ready={drawn} /> : <p className="text-muted">No schedule yet.</p>)
        : <ScheduleBoard rows={rows} canMove={me.role === "super_admin"} canDelay={me.role !== "form_admin"} canUndo={Array.isArray(undo?.value)} />}
      <LiveRefresh tables={["matches"]} />
    </>
  );
}

export default function SchedulePage() {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><ScheduleContent /></Suspense>;
}
