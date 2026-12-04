import "server-only";
import webpush from "web-push";
import { supabaseAdmin } from "./supabase/admin";

/** True when the push keys are set (in .env.local and on Vercel). */
export const hasPush = () => !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

let ready = false;
function setup() {
  if (ready) return;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://ac-5-0.vercel.app", process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  ready = true;
}

/**
 * Sends one notification to every phone that should get it, once. Team messages go to that team's managers
 * (a group or all teams likewise); public updates go to everyone who turned alerts on. Dead subscriptions are removed.
 */
export async function pushNotification(id: string): Promise<{ sent: number; skipped?: string }> {
  if (!hasPush()) return { sent: 0, skipped: "push keys not set" };
  setup();
  const db = supabaseAdmin();
  // claim it, so a repeated call never sends twice
  const { data: n } = await db.from("notifications").update({ pushed_at: new Date().toISOString() })
    .eq("id", id).is("pushed_at", null).select("id,audience,team_id,group_id,title,body,expires_at,edition_id").maybeSingle();
  if (!n) return { sent: 0, skipped: "unknown or already sent" };
  if (n.expires_at && +new Date(n.expires_at) < Date.now()) return { sent: 0, skipped: "expired" };

  let q = db.from("push_subscriptions").select("id,endpoint,p256dh,auth,team_id");
  if (n.audience === "team") q = q.eq("team_id", n.team_id);
  else if (n.audience === "group") {
    const { data: ts } = await db.from("teams").select("id").eq("group_id", n.group_id);
    q = q.in("team_id", (ts ?? []).map((t) => t.id));
  } else if (n.audience === "all_teams") q = q.not("team_id", "is", null);
  const { data: subs } = await q;
  if (!subs?.length) return { sent: 0 };

  const payload = JSON.stringify({ title: n.title, body: n.body, url: n.audience === "public" ? "/updates" : "/team", tag: n.id });
  const dead: string[] = [];
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: "high" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) dead.push(s.id);
    }
  }));
  if (dead.length) await db.from("push_subscriptions").delete().in("id", dead);
  return { sent };
}
