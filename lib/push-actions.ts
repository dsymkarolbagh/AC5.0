"use server";
import { getMe } from "./auth";
import { supabaseAdmin } from "./supabase/admin";

type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };
const valid = (s: Sub) =>
  typeof s?.endpoint === "string" && /^https:\/\//.test(s.endpoint) && s.endpoint.length < 1000 &&
  typeof s.keys?.p256dh === "string" && s.keys.p256dh.length < 200 && typeof s.keys?.auth === "string" && s.keys.auth.length < 100;

/** Saves this phone for alerts. A signed-in team manager gets their team's messages; anyone else gets public updates. */
export async function savePushSubscription(sub: Sub): Promise<{ ok: boolean; team: boolean }> {
  if (!valid(sub)) return { ok: false, team: false };
  const me = await getMe();
  const teamId = me?.role === "team_manager" ? me.teamId : null;
  const { error } = await supabaseAdmin().from("push_subscriptions").upsert(
    { endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, user_id: me?.id ?? null, team_id: teamId },
    { onConflict: "endpoint" },
  );
  return { ok: !error, team: !!teamId };
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  if (typeof endpoint !== "string" || endpoint.length > 1000) return;
  await supabaseAdmin().from("push_subscriptions").delete().eq("endpoint", endpoint);
}
