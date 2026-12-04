"use server";
import { headers } from "next/headers";
import { after } from "next/server";
import { updateTag } from "next/cache";
import { requireRole, strongPassword, MANAGER_DOMAIN } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SITE_TAG, getSettings } from "@/lib/data";
import { waLink } from "@/lib/content";
import { createTeamFolder, driveEnabled, driveName, renameFolder, uploadToDrive } from "@/lib/drive";

export type RegState =
  | {
      error?: string;
      ok?: string;
      login?: { login: string; password: string; whatsapp: string; email: string | null };
      wa?: { label: string; href: string };
    }
  | undefined;

const audit = (actor: string, action: string, entity: string, entityId: string | null, after: unknown) =>
  supabaseAdmin().from("audit_log").insert({ actor, action, entity, entity_id: entityId, after });

async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
}

async function teamWithRep(teamId: string) {
  const { data } = await supabaseAdmin()
    .from("teams").select("id,name,slug,edition_id,status,registrations(id,rep_name,rep_whatsapp,rep_email,drive_folder_id)")
    .eq("id", teamId).maybeSingle();
  if (!data) return null;
  const r = (Array.isArray(data.registrations) ? data.registrations[0] : data.registrations) as
    { id: string; rep_name: string; rep_whatsapp: string; rep_email: string | null; drive_folder_id: string | null } | undefined;
  return { ...data, rep: r ?? null };
}

/**
 * Form/Super Admin: the ₹1,000 advance is in. Marks it verified, then creates the Team Manager
 * login (team-<slug>) — logins are only ever issued here, after the advance is verified.
 */
export async function verifyAdvance(_: RegState, fd: FormData): Promise<RegState> {
  const me = await requireRole("super_admin", "form_admin");
  const teamId = String(fd.get("team") ?? "");
  const t = await teamWithRep(teamId);
  if (!t || !t.rep) return { error: "Team not found." };
  if (t.status !== "registered" && t.status !== "active") return { error: "This team no longer holds a place." };

  const sb = await supabaseServer();
  const now = new Date().toISOString();
  const { data: pay, error: pe } = await sb.from("payments")
    .update({ status: "verified", verified_by: me.id, verified_at: now, reject_reason: null })
    .eq("team_id", teamId).eq("kind", "advance").select("id");
  if (pe) return { error: pe.message };
  if (!pay?.length) {
    const { error } = await sb.from("payments").insert({ edition_id: t.edition_id, team_id: teamId, kind: "advance", amount: 1000, status: "verified", verified_by: me.id, verified_at: now });
    if (error) return { error: error.message };
  }
  const { error: te } = await sb.from("teams").update({ payment_status: "advance_verified" }).eq("id", teamId);
  if (te) return { error: te.message };
  updateTag(SITE_TAG);

  // the login
  const admin = supabaseAdmin();
  const { data: existing } = await admin.from("profiles").select("id").eq("team_id", teamId).eq("role", "team_manager").maybeSingle();
  if (existing) return { ok: `${t.name}: advance verified. This team already has a login; reset its password under Users if needed.` };

  const login = `team-${t.slug}`.slice(0, 60);
  const password = strongPassword();
  const { data: u, error: ue } = await admin.auth.admin.createUser({ email: `${login}@${MANAGER_DOMAIN}`, password, email_confirm: true });
  if (ue || !u.user) return { error: `Advance verified, but the login could not be created: ${ue?.message ?? "unknown error"}` };
  const { error: pre } = await admin.from("profiles").insert({ id: u.user.id, role: "team_manager", team_id: teamId, display_name: t.name, must_change_password: false });
  if (pre) { await admin.auth.admin.deleteUser(u.user.id); return { error: `Advance verified, but the login could not be saved: ${pre.message}` }; }
  await audit(me.id, "issue_manager_login", "teams", teamId, { login });

  const msg = await loginMessage(t.rep.rep_name, t.name, login, password, true);
  return {
    ok: `${t.name}: advance verified and login issued. Send it now; the password is shown only once.`,
    login: {
      login, password,
      whatsapp: waLink(msg, t.rep.rep_whatsapp),
      email: t.rep.rep_email ? `mailto:${t.rep.rep_email}?subject=${encodeURIComponent(`Your AC Team Manager login · ${t.name}`)}&body=${encodeURIComponent(msg)}` : null,
    },
  };
}

/** Form/Super Admin: the payment could not be matched. The team keeps its place until the Super Admin withdraws it. */
export async function rejectAdvance(_: RegState, fd: FormData): Promise<RegState> {
  const me = await requireRole("super_admin", "form_admin");
  const teamId = String(fd.get("team") ?? "");
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Write a short reason; the team will see it." };
  const t = await teamWithRep(teamId);
  if (!t || !t.rep) return { error: "Team not found." };
  const sb = await supabaseServer();
  const { error } = await sb.from("payments").update({ status: "rejected", reject_reason: reason, verified_by: me.id, verified_at: new Date().toISOString() }).eq("team_id", teamId).eq("kind", "advance");
  if (error) return { error: error.message };
  await sb.from("teams").update({ payment_status: "rejected" }).eq("id", teamId);
  updateTag(SITE_TAG);
  const first = t.rep.rep_name.split(" ")[0];
  return {
    ok: `${t.name}: payment marked as not received.`,
    wa: { label: `Tell ${first} on WhatsApp`, href: waLink(`Hi ${first}, we couldn't confirm the ₹1,000 advance for ${t.name} (${reason}). Could you send the payment screenshot again, or pay the advance so we can hold your place?`, t.rep.rep_whatsapp) },
  };
}

/** Super Admin: withdraw or reject a team. Frees its place and removes its manager login. */
export async function removeTeam(_: RegState, fd: FormData): Promise<RegState> {
  const me = await requireRole("super_admin");
  const teamId = String(fd.get("team") ?? "");
  const kind = String(fd.get("kind") ?? "withdrawn");
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "A reason is required." };
  const t = await teamWithRep(teamId);
  if (!t) return { error: "Team not found." };
  const sb = await supabaseServer();
  const { error } = await sb.rpc("remove_team", { p_team: teamId, p_kind: kind, p_reason: reason });
  if (error) return { error: error.message };
  const admin = supabaseAdmin();
  const { data: mgr } = await admin.from("profiles").select("id").eq("team_id", teamId).eq("role", "team_manager");
  for (const m of mgr ?? []) await admin.auth.admin.deleteUser(m.id);
  await audit(me.id, `team_${kind}`, "teams", teamId, { name: t.name, reason, logins_removed: mgr?.length ?? 0 });
  if (driveEnabled() && t.rep?.drive_folder_id) {
    const folder = t.rep.drive_folder_id;
    after(() => renameFolder(folder, `[WITHDRAWN] ${t.name}`).catch((e) => console.error("Drive rename", e)));
  }
  updateTag(SITE_TAG);
  return { ok: `${t.name} ${kind === "rejected" ? "rejected" : "withdrawn"}. Its place is free; promote the next team from the waitlist.` };
}

/** Super Admin: give the free place to a waitlisted team, then invite them to pay the advance. */
export async function promote(_: RegState, fd: FormData): Promise<RegState> {
  const me = await requireRole("super_admin");
  const waitId = String(fd.get("wait") ?? "");
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("promote_waitlist", { p_waitlist: waitId });
  if (error) return { error: error.message };
  const res = data as { place: number; team_id: string };
  const t = await teamWithRep(res.team_id);
  await audit(me.id, "promote_waitlist", "teams", res.team_id, { place: res.place, name: t?.name });
  updateTag(SITE_TAG);
  if (driveEnabled() && t) after(() => folderForPromoted(t.id).catch((e) => console.error("Drive folder", e)));
  if (!t?.rep) return { ok: `Promoted to place #${res.place}.` };
  const { upiId } = await getSettings();
  const upi = upiId ? ` to UPI ID ${upiId}` : "";
  const first = t.rep.rep_name.split(" ")[0];
  return {
    ok: `${t.name} now holds place #${res.place}. Invite them to pay the advance.`,
    wa: { label: `Invite ${first} on WhatsApp`, href: waLink(`Hi ${first}, good news: a place has opened for ${t.name} in Augustine Championship! To take it, please pay the ₹1,000 advance${upi} and send the payment screenshot here.`, t.rep.rep_whatsapp) },
  };
}

async function folderForPromoted(teamId: string) {
  const admin = supabaseAdmin();
  const { data: r } = await admin.from("registrations").select("id,team_name,parish,logo_path,drive_folder_id,edition_id").eq("team_id", teamId).maybeSingle();
  if (!r || r.drive_folder_id) return;
  const f = await createTeamFolder(`${r.team_name} – ${r.parish}`);
  await admin.from("registrations").update({ drive_folder_id: f.folderId, drive_folder_url: f.folderUrl }).eq("id", r.id);
  if (r.logo_path) {
    const { data: blob } = await admin.storage.from("team-logos").download(r.logo_path);
    if (blob) {
      const l = await uploadToDrive(f.folderId, "00 Logo", driveName(r.team_name, "LOGO", r.logo_path.split(".").pop() ?? "webp"), blob);
      await admin.from("documents").insert({ edition_id: r.edition_id, team_id: teamId, kind: "logo", drive_file_id: l.fileId, drive_url: l.url, status: "verified" });
    }
  }
}

async function loginMessage(repName: string, team: string, login: string, password: string, first: boolean) {
  const url = await siteUrl();
  const hi = `Hi ${repName.split(" ")[0]}, `;
  const intro = first
    ? `${hi}your ₹1,000 advance for ${team} is verified. Your place in Augustine Championship is confirmed!`
    : `${hi}here is your Team Manager login for ${team}.`;
  return `${intro}\n\nTeam Manager login: ${url}/login\nUsername: ${login}\nPassword: ${password}\n\nSign in to add your players, upload documents and pick your lineups.`;
}

/**
 * Form/Super Admin: send a team its login on WhatsApp again. Passwords are never stored, so this makes
 * a new one (the old one stops working) and returns a prefilled WhatsApp message to the representative.
 */
export async function resendLogin(_: RegState, fd: FormData): Promise<RegState> {
  const me = await requireRole("super_admin", "form_admin");
  const teamId = String(fd.get("team") ?? "");
  const t = await teamWithRep(teamId);
  if (!t || !t.rep) return { error: "Team not found." };
  const admin = supabaseAdmin();
  const { data: mgr } = await admin.from("profiles").select("id").eq("team_id", teamId).eq("role", "team_manager").maybeSingle();
  if (!mgr) return { error: "This team has no login yet. Verify the advance first." };
  const { data: u } = await admin.auth.admin.getUserById(mgr.id);
  const login = (u.user?.email ?? "").split("@")[0] || `team-${t.slug}`;
  const password = strongPassword();
  const { error } = await admin.auth.admin.updateUserById(mgr.id, { password });
  if (error) return { error: error.message };
  await admin.from("profiles").update({ must_change_password: false }).eq("id", mgr.id);
  await audit(me.id, "resend_manager_login", "teams", teamId, { login });
  const msg = await loginMessage(t.rep.rep_name, t.name, login, password, false);
  return {
    ok: `New password made for ${t.name}. Send it now; the old password no longer works.`,
    login: { login, password, whatsapp: waLink(msg, t.rep.rep_whatsapp), email: t.rep.rep_email ? `mailto:${t.rep.rep_email}?subject=${encodeURIComponent(`Your AC Team Manager login · ${t.name}`)}&body=${encodeURIComponent(msg)}` : null },
  };
}
