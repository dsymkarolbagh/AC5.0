"use server";
import { refresh, updateTag } from "next/cache";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SITE_TAG } from "@/lib/data";
import { DEFAULTS, generate, type ScheduleOptions } from "@/lib/schedule";

export type SchedState = { error?: string; ok?: string } | undefined;
const audit = (actor: string, action: string, after: unknown) =>
  supabaseAdmin().from("audit_log").insert({ actor, action, entity: "matches", after });
const done = (ok: string): SchedState => { updateTag(SITE_TAG); refresh(); return { ok }; };

/** Super Admin: build the 31 matches from the draw. */
export async function generateSchedule(o: ScheduleOptions): Promise<SchedState> {
  const me = await requireRole("super_admin");
  const opts = { ...DEFAULTS, ...o };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(opts.firstKickoff)) return { error: "First kick-off must look like 09:00." };
  for (const k of ["changeover", "halfTime", "penBuffer", "breakQF", "breakFinal"] as const)
    if (!Number.isInteger(opts[k]) || opts[k] < 0 || opts[k] > 60) return { error: "Minutes must be whole numbers from 0 to 60." };
  const sb = await supabaseServer();
  const { data: ed } = await sb.from("editions").select("id,kickoff_at").eq("is_current", true).single();
  if (!ed?.kickoff_at) return { error: "Set the match day for the current edition first." };
  const { count } = await sb.from("matches").select("id", { count: "exact", head: true }).eq("edition_id", ed.id);
  if (count) return { error: "A schedule already exists. Clear it first." };
  const { data: groups } = await sb.from("groups").select("id,name").eq("edition_id", ed.id);
  const { data: teams } = await sb.from("teams").select("id,group_id,place_no").eq("edition_id", ed.id).eq("status", "active").order("place_no");
  const byGroup = { A: [], B: [], C: [], D: [] } as Record<"A" | "B" | "C" | "D", string[]>;
  const gName = new Map((groups ?? []).map((g) => [g.id, g.name as "A" | "B" | "C" | "D"]));
  for (const t of teams ?? []) { const g = gName.get(t.group_id); if (g) byGroup[g].push(t.id); }
  if (Object.values(byGroup).some((ids) => ids.length !== 4)) return { error: "Make the draw first: each group needs 4 teams." };
  const gId = new Map((groups ?? []).map((g) => [g.name, g.id]));

  const rows = generate(byGroup, ed.kickoff_at, opts).map(({ group, ...m }) => ({
    ...m, edition_id: ed.id, group_id: group ? gId.get(group) : null, kickoff_at: m.scheduled_at,
  }));
  const { error } = await sb.from("matches").insert(rows);
  if (error) return { error: error.message };
  await audit(me.id, "generate_schedule", opts);
  return done("Schedule created: 31 matches.");
}

export async function clearSchedule(): Promise<SchedState> {
  const me = await requireRole("super_admin");
  const { error } = await (await supabaseServer()).rpc("clear_schedule");
  if (error) return { error: error.message };
  await audit(me.id, "clear_schedule", null);
  return done("Schedule cleared.");
}

/** Super Admin: save a new order. Times stay with the slots; the database refuses knockouts before their feeders. */
export async function saveOrder(order: string[]): Promise<SchedState> {
  const me = await requireRole("super_admin");
  const { data, error } = await (await supabaseServer()).rpc("reorder_matches", { p_order: order });
  if (error) return { error: error.message };
  await audit(me.id, "reorder", { moved: data });
  return done(`Saved: ${data} match${data === 1 ? "" : "es"} moved. Managers whose time changed were notified.`);
}

export async function undoReorder(): Promise<SchedState> {
  await requireRole("super_admin");
  const { data } = await supabaseAdmin().from("settings").select("value").eq("key", "last_reorder").maybeSingle();
  if (!Array.isArray(data?.value)) return { error: "Nothing to undo." };
  return saveOrder(data.value as string[]);
}

/** Score/Super Admin: shift this match (unless it has started) and every later one. */
export async function delayFrom(match: string, minutes: number, includeSelf = true): Promise<SchedState> {
  const me = await requireRole("super_admin", "score_admin");
  const { data, error } = await (await supabaseServer()).rpc("delay_from", { p_match: match, p_minutes: minutes, p_include_self: includeSelf });
  if (error) return { error: error.message };
  await audit(me.id, "delay", { match, minutes, includeSelf, shifted: data });
  return done(data ? `${data} match${data === 1 ? "" : "es"} moved ${minutes > 0 ? "later" : "earlier"} by ${Math.abs(minutes)} min. A public update was posted.` : "No matches to move.");
}
