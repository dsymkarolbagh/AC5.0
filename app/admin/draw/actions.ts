"use server";
import { refresh, updateTag } from "next/cache";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SITE_TAG } from "@/lib/data";

export type DrawState = { error?: string; ok?: string } | undefined;

/** Super Admin: save the group draw (4 teams per group, verified advance only; checked again in the database). */
export async function saveDraw(assign: Record<string, string>): Promise<DrawState> {
  const me = await requireRole("super_admin");
  const sb = await supabaseServer();
  const { error } = await sb.rpc("save_draw", { p_assign: assign });
  if (error) return { error: error.message };
  await supabaseAdmin().from("audit_log").insert({ actor: me.id, action: "save_draw", entity: "groups", after: assign });
  updateTag(SITE_TAG);
  refresh();
  return { ok: "Draw saved. Next: generate the schedule." };
}

/** Super Admin: teams still level after head-to-head: record the coin toss order (first = higher). */
export async function saveToss(groupId: string, order: string[]): Promise<DrawState> {
  const me = await requireRole("super_admin");
  const sb = await supabaseServer();
  const { data: g } = await sb.from("groups").select("toss_ranking").eq("id", groupId).single();
  const rest = ((g?.toss_ranking ?? []) as string[]).filter((t) => !order.includes(t));
  const { error } = await sb.from("groups").update({ toss_ranking: [...order, ...rest] }).eq("id", groupId);
  if (error) return { error: error.message };
  await supabaseAdmin().from("audit_log").insert({ actor: me.id, action: "coin_toss", entity: "groups", entity_id: groupId, after: order });
  updateTag(SITE_TAG);
  refresh();
  return { ok: "Coin toss recorded; the table and knockouts are updated." };
}
