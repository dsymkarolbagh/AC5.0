"use server";
import { refresh } from "next/cache";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";

export type ReviewState = { error?: string; ok?: string } | undefined;

/** Form/Super Admin: verify or reject a player proof or a declaration letter. A proof decides the player's status too. */
export async function reviewDoc(_: ReviewState, fd: FormData): Promise<ReviewState> {
  await requireRole("super_admin", "form_admin");
  const ok = fd.get("decision") === "verify";
  const reason = String(fd.get("reason") ?? "").trim();
  if (!ok && reason.length < 3) return { error: "Write a short reason; the team sees it." };
  const sb = await supabaseServer();
  const { error } = await sb.rpc("review_document", { p_doc: String(fd.get("doc") ?? ""), p_ok: ok, p_reason: ok ? null : reason });
  if (error) return { error: error.message };
  refresh();
  return { ok: ok ? "Verified." : "Rejected; the team will see why." };
}
