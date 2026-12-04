import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { SITE_TAG } from "./data";
import { hasSupabase } from "./supabase/env";
import { supabasePublic } from "./supabase/public";

export type PubTeam = { id: string; name: string; slug: string; logo_url: string | null; colour_primary: string; group_id: string | null };
export type PubMatch = {
  id: string; code: string; stage: "group" | "qf" | "sf" | "final"; slot_no: number; group_id: string | null; status: string;
  home_team_id: string | null; away_team_id: string | null; home_source: string | null; away_source: string | null;
  home_score: number; away_score: number; pens_home: number | null; pens_away: number | null; scheduled_at: string; kickoff_at: string;
};
type Group = { id: string; name: string };

/**
 * How public match pages are cached. They are pre-built pages stored on Vercel's network and shared by every
 * viewer, so 500 spectators cause one database read, not 500. Every Match Control, schedule and draw save
 * clears SITE_TAG, so the next viewer gets a fresh page straight away; `revalidate` is only a 30-second
 * backstop for changes made elsewhere (lineups becoming public at the lock, edits in Supabase).
 */
const LIVE = { stale: 30, revalidate: 30, expire: 3600 };   // stale under 30 s would keep this out of the stored page

async function load() {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife(LIVE);
  if (!hasSupabase()) return null;
  const sb = supabasePublic();
  const { data: ed } = await sb.from("editions").select("id").eq("is_current", true).maybeSingle();
  if (!ed) return null;
  const [{ data: matches }, { data: teams }, { data: groups }] = await Promise.all([
    sb.from("matches").select("id,code,stage,slot_no,group_id,status,home_team_id,away_team_id,home_source,away_source,home_score,away_score,pens_home,pens_away,scheduled_at,kickoff_at").eq("edition_id", ed.id).order("slot_no"),
    sb.from("teams").select("id,name,slug,logo_url,colour_primary,group_id").eq("edition_id", ed.id).in("status", ["registered", "active"]),
    sb.from("groups").select("id,name").eq("edition_id", ed.id).order("name"),
  ]);
  return { editionId: ed.id as string, matches: (matches ?? []) as PubMatch[], teams: (teams ?? []) as PubTeam[], groups: (groups ?? []) as Group[] };
}

/** Match-day data for public pages (shared cache, see LIVE). Teams come as a Map by id. */
export async function matchDay() {
  const d = await load();
  return d ? { ...d, teams: new Map(d.teams.map((t) => [t.id, t])) } : null;
}

export type FxEvent = { match_id: string; team_id: string; kind: string; player_id: string | null };
export type FxLineup = { match_id: string; team_id: string; player_id: string; role: string; is_gk: boolean };
export type FxPlayer = { id: string; full_name: string; jersey_no: number };

/** Goals, red cards and public lineups for every match, plus the players they name (shared cache). */
export async function fixtureDetails(editionId: string) {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife(LIVE);
  const sb = supabasePublic();
  const { data: ms } = await sb.from("matches").select("id").eq("edition_id", editionId);
  const ids = (ms ?? []).map((m) => m.id);
  if (!ids.length) return { events: [] as FxEvent[], lineups: [] as FxLineup[], players: [] as FxPlayer[] };
  const [{ data: events }, { data: lineups }] = await Promise.all([
    sb.from("match_events").select("match_id,team_id,kind,player_id").in("match_id", ids).in("kind", ["goal", "own_goal", "red"]),
    sb.from("lineups").select("match_id,team_id,player_id,role,is_gk").in("match_id", ids),   // RLS: only locked lineups
  ]);
  const pids = [...new Set([...(events ?? []).map((e) => e.player_id), ...(lineups ?? []).map((l) => l.player_id)].filter(Boolean))] as string[];
  const { data: players } = pids.length ? await sb.from("players").select("id,full_name,jersey_no").in("id", pids) : { data: [] };
  return { events: (events ?? []) as FxEvent[], lineups: (lineups ?? []) as FxLineup[], players: (players ?? []) as FxPlayer[] };
}

export type Standing = { group_id: string; team_id: string; p: number; w: number; d: number; l: number; gf: number; ga: number; gd: number; pts: number; last3: string; pos: number };

/** Group standings and the three leaderboards with player names (shared cache). */
export async function tablesData(editionId: string) {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife(LIVE);
  const sb = supabasePublic();
  const [{ data: standings }, { data: goals }, { data: assists }, { data: sheets }] = await Promise.all([
    sb.from("standings").select("group_id,team_id,p,w,d,l,gf,ga,gd,pts,last3,pos").eq("edition_id", editionId).order("pos"),
    sb.from("leaderboard_goals").select("player_id,goals").eq("edition_id", editionId).order("goals", { ascending: false }).limit(10),
    sb.from("leaderboard_assists").select("player_id,assists").eq("edition_id", editionId).order("assists", { ascending: false }).limit(10),
    sb.from("leaderboard_clean_sheets").select("player_id,clean_sheets").eq("edition_id", editionId).order("clean_sheets", { ascending: false }).limit(10),
  ]);
  const pids = [...new Set([...(goals ?? []), ...(assists ?? []), ...(sheets ?? [])].map((x) => x.player_id))];
  const { data: players } = pids.length ? await sb.from("players").select("id,full_name,team_id").in("id", pids) : { data: [] };
  return {
    standings: (standings ?? []) as Standing[],
    goals: (goals ?? []).map((x) => ({ player_id: x.player_id as string, n: x.goals as number })),
    assists: (assists ?? []).map((x) => ({ player_id: x.player_id as string, n: x.assists as number })),
    sheets: (sheets ?? []).map((x) => ({ player_id: x.player_id as string, n: x.clean_sheets as number })),
    players: (players ?? []) as { id: string; full_name: string; team_id: string }[],
  };
}

/** Public announcements (shared cache; posting or deleting one clears SITE_TAG). */
export async function publicUpdates() {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife(LIVE);
  if (!hasSupabase()) return [];
  const sb = supabasePublic();
  const { data: ed } = await sb.from("editions").select("id").eq("is_current", true).maybeSingle();
  if (!ed) return [];
  const { data } = await sb.from("notifications").select("id,title,body,pinned,created_at,expires_at").eq("edition_id", ed.id).eq("audience", "public")
    .order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(50);
  return (data ?? []) as { id: string; title: string; body: string; pinned: boolean; created_at: string; expires_at: string | null }[];
}

export const ist = (iso: string, o: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hour12: false }) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", ...o }).format(new Date(iso));

export const STAGE: Record<string, string> = { group: "Group", qf: "Quarter-final", sf: "Semi-final", final: "Final" };
