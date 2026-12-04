import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { EDITIONS, SETTINGS, type Edition, type Settings, type Team } from "./content";
import { hasSupabase } from "./supabase/env";
import { supabasePublic } from "./supabase/public";

/** Cache tag for everything public on the site; admin actions call revalidateTag(SITE_TAG). */
export const SITE_TAG = "site";

type EditionRow = {
  number: string; year: number | null; kickoff_at: string | null; venue: string | null; venue_area: string | null;
  map_url: string | null; tagline: string | null; charity_cause: string | null; poster_url: string | null;
  photo_url: string | null; is_current: boolean; results: Edition["results"];
};

const toEdition = (r: EditionRow, i: number): Edition => ({
  number: r.number, year: r.year, kickoffISO: r.kickoff_at, venue: r.venue, venueArea: r.venue_area, mapUrl: r.map_url,
  tagline: r.tagline, charityCause: r.charity_cause, isCurrent: r.is_current, results: r.results,
  banner: r.poster_url ?? EDITIONS[i]?.banner ?? "/banners/AC-edition-5.0-banner.png",
  photo: r.photo_url ?? EDITIONS[i]?.photo ?? "/photos/e5.png",
});

const byNumber = (a: { number: string }, b: { number: string }) => parseFloat(a.number) - parseFloat(b.number);

export async function getEditions(): Promise<Edition[]> {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife("minutes");
  if (!hasSupabase()) return EDITIONS;
  const { data, error } = await supabasePublic().from("editions").select("*");
  if (error || !data?.length) return EDITIONS;
  return (data as EditionRow[]).sort(byNumber).map(toEdition);
}

export async function getCurrentEdition(): Promise<Edition> {
  const all = await getEditions();
  return all.find((e) => e.isCurrent) ?? all[all.length - 1];
}

export async function getSettings(): Promise<Settings> {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife("minutes");
  if (!hasSupabase()) return SETTINGS;
  const { data, error } = await supabasePublic().from("settings").select("key,value");
  if (error || !data) return SETTINGS;
  const v = Object.fromEntries(data.map((r) => [r.key, r.value])) as Record<string, unknown>;
  const pick = <T,>(k: string, d: T): T => (v[k] === undefined ? d : (v[k] as T));
  return {
    teamCap: pick("team_cap", SETTINGS.teamCap),
    registrationOpen: pick("registration_open", SETTINGS.registrationOpen),
    calendarEndISO: pick("calendar_end_at", SETTINGS.calendarEndISO),
    twitchChannel: pick<string | null>("twitch_channel", null) || SETTINGS.twitchChannel,
    upiId: pick<string | null>("upi_id", null) || SETTINGS.upiId,          // empty in Supabase → the default
    upiQrUrl: pick<string | null>("upi_qr_url", null) || SETTINGS.upiQrUrl,
    links: { ...SETTINGS.links, ...pick("links", {}), gallery: pick("gallery_url", SETTINGS.links.gallery) },
    contact: { ...SETTINGS.contact, ...pick("contact", {}) },
    credit: pick("credit", SETTINGS.credit),
  };
}

/** Teams that hold a place this edition, in registration order. */
export async function getTeams(): Promise<Team[]> {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife("minutes");
  if (!hasSupabase()) return [];
  const { data: ed } = await supabasePublic().from("editions").select("id").eq("is_current", true).maybeSingle();
  if (!ed) return [];
  const { data } = await supabasePublic()
    .from("teams").select("name,parish,logo_url,colour_primary,colour_secondary")
    .eq("edition_id", ed.id).in("status", ["registered", "active"]).order("registered_at");
  return (data ?? []).map((t) => ({ name: t.name, parish: t.parish, logo: t.logo_url ?? undefined, colours: [t.colour_primary, t.colour_secondary] }));
}

export async function getDemoMode(): Promise<boolean> {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife("minutes");
  if (!hasSupabase()) return false;
  const { data } = await supabasePublic().rpc("demo_data_exists");
  return data === true;
}

export type SlotStatus = { taken: number; cap: number; waiting: number; open: boolean };

/** Places taken this edition, the cap and the waitlist length. The register page also refreshes it live. */
export async function getSlotStatus(): Promise<SlotStatus> {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife("minutes");
  const s = await getSettings();
  const fallback = { taken: 0, cap: s.teamCap, waiting: 0, open: s.registrationOpen };
  if (!hasSupabase()) return fallback;
  const { data: ed } = await supabasePublic().from("editions").select("id").eq("is_current", true).maybeSingle();
  if (!ed) return fallback;
  const { data } = await supabasePublic().from("public_slot_status").select("taken,cap,waiting").eq("edition_id", ed.id).maybeSingle();
  return data ? { ...data, open: s.registrationOpen } : fallback;
}

/** The Register button is hidden from tournament day (IST) onward; it comes back when the next edition is set as current. */
export async function showRegister(): Promise<boolean> {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife("minutes");
  const e = await getCurrentEdition();
  if (!e.kickoffISO) return true;
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);   // YYYY-MM-DD
  return day(new Date()) < day(new Date(e.kickoffISO));
}
