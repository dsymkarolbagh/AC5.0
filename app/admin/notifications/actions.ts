"use server";
import { refresh, updateTag } from "next/cache";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SITE_TAG } from "@/lib/data";
import { waLink } from "@/lib/content";

export type WaLink = { team: string; href: string };
export type NoticeState = { error?: string; ok?: string; wa?: WaLink[] } | undefined;

const AUDIENCES = ["public", "all_teams", "group", "team"] as const;
type Audience = (typeof AUDIENCES)[number];

/** Prefilled WhatsApp links to each targeted team's representative. */
export async function waLinksFor(editionId: string, audience: Audience, target: string | null, title: string, body: string): Promise<WaLink[]> {
  if (audience === "public") return [];
  let q = supabaseAdmin().from("teams").select("id,name,registrations(rep_name,rep_whatsapp)").eq("edition_id", editionId).in("status", ["registered", "active"]);
  if (audience === "team" && target) q = q.eq("id", target);
  if (audience === "group" && target) q = q.eq("group_id", target);
  const { data } = await q.order("place_no");
  return (data ?? []).flatMap((t) => {
    const r = (Array.isArray(t.registrations) ? t.registrations[0] : t.registrations) as { rep_name: string; rep_whatsapp: string } | undefined;
    if (!r?.rep_whatsapp) return [];
    return [{ team: t.name, href: waLink(`Hi ${r.rep_name.split(" ")[0]}, ${title}\n\n${body}\n\n· Augustine Championship organisers`, r.rep_whatsapp) }];
  });
}

/** Super/Form Admin: post a public announcement or a message to one team, a group or all teams. */
export async function sendNotice(_: NoticeState, fd: FormData): Promise<NoticeState> {
  const me = await requireRole("super_admin", "form_admin", "score_admin");
  const audience = String(fd.get("audience") ?? "") as Audience;
  if (!AUDIENCES.includes(audience)) return { error: "Choose who gets this message." };
  const target = String(fd.get("target") ?? "") || null;
  if ((audience === "team" || audience === "group") && !target) return { error: audience === "team" ? "Choose the team." : "Choose the group." };
  const title = String(fd.get("title") ?? "").trim();
  const body = String(fd.get("body") ?? "").trim();
  if (title.length < 3 || title.length > 120) return { error: "Write a title (3–120 characters)." };
  if (body.length < 3 || body.length > 2000) return { error: "Write the message (up to 2,000 characters)." };
  const pinned = audience === "public" && fd.get("pinned") === "on";
  const expiresLocal = String(fd.get("expires") ?? "");
  const expires_at = audience === "public" && expiresLocal ? new Date(`${expiresLocal}:00+05:30`) : null;
  if (expires_at && (isNaN(+expires_at) || +expires_at < Date.now())) return { error: "The expiry must be in the future." };

  const sb = await supabaseServer();
  const { data: ed } = await sb.from("editions").select("id").eq("is_current", true).maybeSingle();
  if (!ed) return { error: "No current edition is set." };
  const { error } = await sb.from("notifications").insert({
    edition_id: ed.id, audience, title, body, pinned, expires_at: expires_at?.toISOString() ?? null,
    team_id: audience === "team" ? target : null, group_id: audience === "group" ? target : null,
    template: String(fd.get("template") ?? "") || null, created_by: me.id,
  });
  if (error) return { error: error.message };
  if (audience === "public") updateTag(SITE_TAG);
  refresh();
  const wa = fd.get("whatsapp") === "on" ? await waLinksFor(ed.id, audience, target, title, body) : [];
  return {
    ok: audience === "public" ? "Posted on Updates." : `Sent to ${audience === "all_teams" ? "all teams" : audience === "group" ? "the group" : "the team"}.${wa.length ? " Now send it on WhatsApp:" : ""}`,
    wa,
  };
}

export async function deleteNotice(fd: FormData) {
  await requireRole("super_admin", "form_admin", "score_admin");
  const sb = await supabaseServer();
  await sb.from("notifications").delete().eq("id", String(fd.get("id") ?? ""));
  updateTag(SITE_TAG);
  refresh();
}

export async function togglePin(fd: FormData) {
  await requireRole("super_admin", "form_admin", "score_admin");
  const sb = await supabaseServer();
  await sb.from("notifications").update({ pinned: fd.get("pinned") === "true" }).eq("id", String(fd.get("id") ?? "")).eq("audience", "public");
  updateTag(SITE_TAG);
  refresh();
}
