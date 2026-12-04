"use server";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { hasSupabase } from "@/lib/supabase/env";
import { getMe, homeFor, MANAGER_DOMAIN } from "@/lib/auth";

export type FormState = { error?: string; ok?: string } | undefined;

const safeNext = (n: FormDataEntryValue | null) => {
  const s = typeof n === "string" ? n : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : null;
};

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  if (!hasSupabase()) return { error: "Sign-in is not set up yet (Supabase keys missing)." };
  const login = String(fd.get("email") ?? "").trim().toLowerCase();
  // team managers sign in with their login name (team-<slug>); it maps to a private placeholder email
  const email = login.includes("@") ? login : `${login}@${MANAGER_DOMAIN}`;
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  const sb = await supabaseServer();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: error.status === 429 ? "Too many attempts. Wait a minute and try again." : "Wrong email or password." };
  const me = await getMe();
  if (!me) { await sb.auth.signOut(); return { error: "This account has no role yet. Ask the Super Admin." }; }
  if (me.mustChangePassword) redirect("/account/password");
  const next = safeNext(fd.get("next"));
  redirect(next && (me.role !== "team_manager" ? next.startsWith("/admin") : next.startsWith("/team")) ? next : homeFor(me.role));
}

export async function signOut() {
  const sb = await supabaseServer();
  await sb.auth.signOut();
  redirect("/login");
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const me = await getMe();
  if (!me) redirect("/login");
  const pw = String(fd.get("password") ?? ""), again = String(fd.get("again") ?? "");
  if (pw.length < 10) return { error: "Use at least 10 characters." };
  if (pw !== again) return { error: "The two passwords don't match." };
  const sb = await supabaseServer();
  const { error } = await sb.auth.updateUser({ password: pw });
  if (error) return { error: error.message.includes("different") ? "Pick a password different from the old one." : "Could not change the password. Try again." };
  if (me.mustChangePassword) await supabaseAdmin().from("profiles").update({ must_change_password: false }).eq("id", me.id);
  redirect(homeFor(me.role));
}
