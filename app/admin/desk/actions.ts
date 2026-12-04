"use server";
import { refresh, updateTag } from "next/cache";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { SITE_TAG } from "@/lib/data";

export type DeskState = { error?: string } | undefined;

/** Form/Super Admin: the ₹2,500 balance was handed over at the desk (cash or UPI). */
export async function balanceReceived(_: DeskState, fd: FormData): Promise<DeskState> {
  await requireRole("super_admin", "form_admin");
  const method = fd.get("method") === "cash" ? "cash" : "upi";
  const sb = await supabaseServer();
  const { error } = await sb.rpc("desk_balance", { p_team: String(fd.get("team") ?? ""), p_method: method });
  if (error) return { error: error.message };
  updateTag(SITE_TAG);
  refresh();
}

export async function undoBalance(_: DeskState, fd: FormData): Promise<DeskState> {
  await requireRole("super_admin", "form_admin");
  const sb = await supabaseServer();
  const { error } = await sb.rpc("desk_undo_balance", { p_team: String(fd.get("team") ?? "") });
  if (error) return { error: error.message };
  updateTag(SITE_TAG);
  refresh();
}

export async function setRefreshments(_: DeskState, fd: FormData): Promise<DeskState> {
  await requireRole("super_admin", "form_admin");
  const sb = await supabaseServer();
  const { error } = await sb.rpc("desk_refreshments", { p_team: String(fd.get("team") ?? ""), p_collected: fd.get("on") === "true" });
  if (error) return { error: error.message };
  refresh();
}
