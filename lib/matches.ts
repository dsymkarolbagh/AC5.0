import "server-only";
import { connection } from "next/server";
import { hasSupabase } from "./supabase/env";
import { supabasePublic } from "./supabase/public";

export type PubTeam = { id: string; name: string; slug: string; logo_url: string | null; colour_primary: string; group_id: string | null };
export type PubMatch = {
  id: string; code: string; stage: "group" | "qf" | "sf" | "final"; slot_no: number; group_id: string | null; status: string;
  home_team_id: string | null; away_team_id: string | null; home_source: string | null; away_source: string | null;
  home_score: number; away_score: number; pens_home: number | null; pens_away: number | null; scheduled_at: string; kickoff_at: string;
};

/** Live match-day data for public pages: always fresh (never cached), refreshed in the browser by Realtime. */
export async function matchDay() {
  await connection();
  if (!hasSupabase()) return null;
  const sb = supabasePublic();
  const { data: ed } = await sb.from("editions").select("id").eq("is_current", true).maybeSingle();
  if (!ed) return null;
  const [{ data: matches }, { data: teams }, { data: groups }] = await Promise.all([
    sb.from("matches").select("id,code,stage,slot_no,group_id,status,home_team_id,away_team_id,home_source,away_source,home_score,away_score,pens_home,pens_away,scheduled_at,kickoff_at").eq("edition_id", ed.id).order("slot_no"),
    sb.from("teams").select("id,name,slug,logo_url,colour_primary,group_id").eq("edition_id", ed.id).in("status", ["registered", "active"]),
    sb.from("groups").select("id,name").eq("edition_id", ed.id).order("name"),
  ]);
  return {
    sb, editionId: ed.id as string,
    matches: (matches ?? []) as PubMatch[],
    teams: new Map(((teams ?? []) as PubTeam[]).map((t) => [t.id, t])),
    groups: (groups ?? []) as { id: string; name: string }[],
  };
}

export const ist = (iso: string, o: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hour12: false }) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", ...o }).format(new Date(iso));

export const STAGE: Record<string, string> = { group: "Group", qf: "Quarter-final", sf: "Semi-final", final: "Final" };
