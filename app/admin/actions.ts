"use server";
import { updateTag } from "next/cache";
import { requireRole, strongPassword, ROLE_LABEL, type Role } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SITE_TAG } from "@/lib/data";

export type ActionState = { error?: string; ok?: string; secret?: { login: string; password: string } } | undefined;

const audit = async (actor: string, action: string, entity: string, entityId: string | null, after: unknown) =>
  supabaseAdmin().from("audit_log").insert({ actor, action, entity, entity_id: entityId, after });

/** Super Admin: remove every DEMO team, player and match. */
export async function wipeDemo(): Promise<ActionState> {
  await requireRole("super_admin");
  const { error } = await (await supabaseServer()).rpc("wipe_demo_data");
  if (error) return { error: error.message };
  updateTag(SITE_TAG);
  return { ok: "All demo data was removed." };
}

/** Super Admin: give any user a new one-time password. They must change it at next sign-in. */
export async function resetPassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole("super_admin");
  const id = String(fd.get("id") ?? "");
  const login = String(fd.get("login") ?? "");
  if (!id) return { error: "No user selected." };
  const password = strongPassword();
  const admin = supabaseAdmin();
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) return { error: error.message };
  if (id !== me.id) await admin.from("profiles").update({ must_change_password: true }).eq("id", id).neq("role", "team_manager");   // managers keep the password they are sent
  await audit(me.id, "reset_password", "auth.users", id, { login });
  return { ok: `New password for ${login}. It is shown only once.`, secret: { login, password } };
}

/** Super Admin: add a Score or Form admin (no email is sent; the account is confirmed at once). */
export async function addStaff(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole("super_admin");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const role = String(fd.get("role") ?? "") as Role;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email (it can be a made-up one like score2@ac.com)." };
  if (!["score_admin", "form_admin", "super_admin"].includes(role)) return { error: "Pick a role." };
  const password = strongPassword();
  const admin = supabaseAdmin();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) return { error: error?.message.includes("already") ? "That email already has an account." : error?.message ?? "Could not create the user." };
  const { error: pe } = await admin.from("profiles").insert({ id: data.user.id, role, display_name: ROLE_LABEL[role], must_change_password: true });
  if (pe) { await admin.auth.admin.deleteUser(data.user.id); return { error: pe.message }; }
  await audit(me.id, "add_staff", "profiles", data.user.id, { email, role });
  return { ok: `${ROLE_LABEL[role]} ${email} added. Share this password privately; it is shown only once.`, secret: { login: email, password } };
}

const SETTING_FIELDS: { key: string; kind: "text" | "url" | "bool" | "datetime" | "int" }[] = [
  { key: "registration_open", kind: "bool" },
  { key: "team_cap", kind: "int" },
  { key: "roster_lock_at", kind: "datetime" },
  { key: "calendar_end_at", kind: "datetime" },
  { key: "twitch_channel", kind: "text" },
  { key: "gallery_url", kind: "url" },
  { key: "upi_id", kind: "text" },
  { key: "upi_qr_url", kind: "url" },
];

/** Super Admin: save site settings. Links and contact are saved as objects. */
export async function saveSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole("super_admin");
  const rows: { key: string; value: unknown }[] = [];
  for (const f of SETTING_FIELDS) {
    const raw = String(fd.get(f.key) ?? "").trim();
    let value: unknown = raw || null;
    if (f.kind === "bool") value = fd.get(f.key) === "on";
    if (f.kind === "int") { value = Number(raw); if (!Number.isInteger(value) || (value as number) < 2 || (value as number) > 16) return { error: "Team cap must be a whole number from 2 to 16." }; }
    if (f.kind === "datetime" && raw) value = new Date(raw + ":00+05:30").toISOString();
    if (f.kind === "url" && raw && !/^https:\/\//.test(raw)) return { error: `${f.key.replace(/_/g, " ")} must start with https://` };
    if (f.key === "upi_id" && raw && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(raw)) return { error: "That UPI ID doesn't look right (example: name@okhdfcbank)." };
    rows.push({ key: f.key, value });
  }
  const links: Record<string, string> = {};
  for (const k of ["acInstagram", "dsymInstagram", "cacWebsite", "cacInstagram"]) {
    const v = String(fd.get(k) ?? "").trim();
    if (v && !/^https:\/\//.test(v)) return { error: "Links must start with https://" };
    if (v) links[k] = v;
  }
  rows.push({ key: "links", value: links });
  const phone = String(fd.get("contact_phone") ?? "").replace(/\s/g, "");
  if (!/^\+91[6-9]\d{9}$/.test(phone)) return { error: "Contact number must be an Indian mobile like +91 98765 43210." };
  rows.push({ key: "contact", value: { name: String(fd.get("contact_name") ?? "").trim() || "Organiser", phone, display: `+91 ${phone.slice(3, 8)} ${phone.slice(8)}` } });
  const sb = await supabaseServer();
  const { error } = await sb.from("settings").upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })));
  if (error) return { error: error.message };
  updateTag(SITE_TAG);
  return { ok: "Settings saved." };
}
