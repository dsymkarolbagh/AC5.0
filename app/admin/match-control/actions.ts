"use server";
import { refresh, updateTag } from "next/cache";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { SITE_TAG } from "@/lib/data";

export type CtlState = { error?: string; ok?: string; lateMin?: number; missing?: string[] } | undefined;
const done = (s: CtlState = {}): CtlState => { updateTag(SITE_TAG); refresh(); return s; };
const NEXT: Record<string, string[]> = {
  scheduled: ["live"], live: ["half_time", "finished"], half_time: ["live"], finished: ["live", "confirmed"], confirmed: ["finished"],
};

/** Start: reuse last lineups for teams that missed the lock, then go live. Reports how late it started. */
export async function startMatch(id: string): Promise<CtlState> {
  await requireRole("super_admin", "score_admin");
  const sb = await supabaseServer();
  const { data: m } = await sb.from("matches").select("status,kickoff_at,home_team_id,away_team_id").eq("id", id).single();
  if (!m || m.status !== "scheduled") return { error: "This match has already started." };
  if (!m.home_team_id || !m.away_team_id) return { error: "Both teams must be known before kick-off." };
  const { data: missing, error: le } = await sb.rpc("ensure_lineups", { p_match: id });
  if (le) return { error: le.message };
  const now = new Date();
  const { error } = await sb.from("matches").update({ status: "live", started_at: now.toISOString() }).eq("id", id).eq("status", "scheduled");
  if (error) return { error: error.message };
  const lateMin = Math.round((now.getTime() - new Date(m.kickoff_at).getTime()) / 60000);
  let names: string[] = [];
  if ((missing as string[] | null)?.length) {
    const { data: t } = await sb.from("teams").select("name").in("id", missing as string[]);
    names = (t ?? []).map((x) => x.name);
  }
  return done({ ok: "Match started.", lateMin: lateMin >= 3 ? lateMin : undefined, missing: names });
}

export async function setStatus(id: string, to: "live" | "half_time" | "finished" | "confirmed"): Promise<CtlState> {
  await requireRole("super_admin", "score_admin");
  const sb = await supabaseServer();
  const { data: m } = await sb.from("matches").select("status,stage").eq("id", id).single();
  if (!m || !NEXT[m.status]?.includes(to)) return { error: "That step isn't possible from here." };
  if (to === "half_time" && m.stage === "group") return { error: "Group matches are one 15-minute half." };
  const patch: Record<string, unknown> = { status: to };
  if (to === "finished" && m.status === "live") patch.ended_at = new Date().toISOString();
  const { error } = await sb.from("matches").update(patch).eq("id", id);
  if (error) return { error: error.message };
  return done({ ok: to === "confirmed" ? "Result confirmed. Tables, bracket and leaderboards are updated." : undefined });
}

export async function setPens(id: string, home: number, away: number): Promise<CtlState> {
  await requireRole("super_admin", "score_admin");
  if (![home, away].every((n) => Number.isInteger(n) && n >= 0 && n <= 30)) return { error: "Enter the shootout goals." };
  if (home === away) return { error: "A shootout needs a winner." };
  const { error } = await (await supabaseServer()).from("matches").update({ pens_home: home, pens_away: away }).eq("id", id);
  if (error) return { error: error.message };
  return done();
}

export async function addEvent(fd: FormData): Promise<CtlState> {
  const me = await requireRole("super_admin", "score_admin");
  const kind = String(fd.get("kind"));
  if (!["goal", "own_goal", "yellow", "red"].includes(kind)) return { error: "Unknown event." };
  const row = {
    match_id: String(fd.get("match")), team_id: String(fd.get("team")), kind,
    player_id: String(fd.get("player") ?? "") || null,
    assist_player_id: kind === "goal" ? String(fd.get("assist") ?? "") || null : null,
    minute: fd.get("minute") ? Number(fd.get("minute")) : null, created_by: me.id,
  };
  if (kind !== "goal" && !row.player_id) return { error: "Pick the player." };
  const { error } = await (await supabaseServer()).from("match_events").insert(row);
  if (error) return { error: error.message };
  return done();
}

export async function removeEvent(id: string): Promise<CtlState> {
  await requireRole("super_admin", "score_admin");
  const { error } = await (await supabaseServer()).from("match_events").delete().eq("id", id);
  if (error) return { error: error.message };
  return done();
}

/** After a late start: shift every later match by the same number of minutes. */
export async function shiftLater(id: string, minutes: number): Promise<CtlState> {
  await requireRole("super_admin", "score_admin");
  const { data, error } = await (await supabaseServer()).rpc("delay_from", { p_match: id, p_minutes: minutes, p_include_self: false });
  if (error) return { error: error.message };
  return done({ ok: `${data} later match${data === 1 ? "" : "es"} moved by ${minutes} min.` });
}
