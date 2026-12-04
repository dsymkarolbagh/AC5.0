import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { hasSupabase } from "./supabase/env";
import { supabaseServer } from "./supabase/server";

export type Role = "super_admin" | "score_admin" | "form_admin" | "team_manager";
export type Me = { id: string; email: string; role: Role; displayName: string | null; teamId: string | null; mustChangePassword: boolean };

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: "Super Admin", score_admin: "Score Admin", form_admin: "Form Admin", team_manager: "Team Manager",
};

/** Manager logins are "team-<slug>"; Supabase needs an email, so they use this non-routable domain. */
export const MANAGER_DOMAIN = "manager.ac.invalid";

export const homeFor = (role: Role) => (role === "team_manager" ? "/team" : "/admin");

/** The signed-in user and their role, verified against Supabase Auth. Null when signed out. */
export async function getMe(): Promise<Me | null> {
  await connection(); // always per request, never prerendered
  if (!hasSupabase()) return null;
  const sb = await supabaseServer();
  const { data } = await sb.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const { data: p } = await sb.from("profiles").select("role,display_name,team_id,must_change_password").eq("id", claims.sub).maybeSingle();
  if (!p) return null;
  return { id: claims.sub, email: String(claims.email ?? ""), role: p.role, displayName: p.display_name, teamId: p.team_id, mustChangePassword: p.must_change_password };
}

/** Use at the top of every private page and server action. */
export async function requireRole(...roles: Role[]): Promise<Me> {
  const me = await getMe();
  if (!me) redirect("/login");
  if (me.mustChangePassword) redirect("/account/password");
  if (!roles.includes(me.role)) redirect(homeFor(me.role));
  return me;
}

/** A strong, readable one-time password (no look-alike characters). */
export function strongPassword(len = 16): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint32Array(len));
  const raw = Array.from(bytes, (b) => chars[b % chars.length]).join("");
  return raw.replace(/(.{4})(?!$)/g, "$1-");
}
