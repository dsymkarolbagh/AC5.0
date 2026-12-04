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
const MAX_BODY = 5000;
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
  if (body.length < 3 || body.length > MAX_BODY) return { error: "Write the message (up to 5,000 characters)." };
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

/** Edit the title, message and (for public notices) the hide-after time. Managers who already read it are not told again. */
export async function editNotice(_: NoticeState, fd: FormData): Promise<NoticeState> {
  await requireRole("super_admin", "form_admin", "score_admin");
  const id = String(fd.get("id") ?? "");
  const title = String(fd.get("title") ?? "").trim();
  const body = String(fd.get("body") ?? "").trim();
  if (title.length < 3 || title.length > 120) return { error: "Write a title (3–120 characters)." };
  if (body.length < 3 || body.length > MAX_BODY) return { error: "Write the message (up to 5,000 characters)." };
  const sb = await supabaseServer();
  const { data: n } = await sb.from("notifications").select("audience").eq("id", id).maybeSingle();
  if (!n) return { error: "This notification no longer exists." };
  const patch: { title: string; body: string; expires_at?: string | null } = { title, body };
  if (n.audience === "public") {
    const expiresLocal = String(fd.get("expires") ?? "");
    const expires_at = expiresLocal ? new Date(`${expiresLocal}:00+05:30`) : null;
    if (expires_at && (isNaN(+expires_at) || +expires_at < Date.now())) return { error: "The expiry must be in the future." };
    patch.expires_at = expires_at?.toISOString() ?? null;
  }
  const { error } = await sb.from("notifications").update(patch).eq("id", id);
  if (error) return { error: error.message };
  updateTag(SITE_TAG);
  refresh();
  return { ok: "Saved." };
}

/**
 * Move a notification one place up or down. It swaps places with the nearest neighbour in the same list
 * (public Updates, or team messages) that has the same pinned state, since pinned ones always stay on top.
 */
export async function moveNotice(fd: FormData) {
  await requireRole("super_admin", "form_admin", "score_admin");
  const id = String(fd.get("id") ?? "");
  const up = fd.get("dir") === "up";
  const sb = await supabaseServer();
  const { data: me } = await sb.from("notifications").select("id,edition_id,audience,pinned,sort_at").eq("id", id).maybeSingle();
  if (!me) return;
  let q = sb.from("notifications").select("id,sort_at").eq("edition_id", me.edition_id).eq("pinned", me.pinned);
  q = me.audience === "public" ? q.eq("audience", "public") : q.neq("audience", "public");
  const { data: nb } = await (up ? q.gt("sort_at", me.sort_at).order("sort_at", { ascending: true })
                                 : q.lt("sort_at", me.sort_at).order("sort_at", { ascending: false })).limit(1).maybeSingle();
  if (!nb) return;
  await sb.from("notifications").update({ sort_at: nb.sort_at }).eq("id", me.id);
  await sb.from("notifications").update({ sort_at: me.sort_at }).eq("id", nb.id);
  updateTag(SITE_TAG);
  refresh();
}
