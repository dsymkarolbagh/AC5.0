import { hasSupabase } from "@/lib/supabase/env";
import { supabasePublic } from "@/lib/supabase/public";

/** Called daily by Vercel Cron so the free Supabase project never pauses for inactivity. */
export async function GET() {
  if (!hasSupabase()) return Response.json({ ok: true, db: "not configured" });
  const { error } = await supabasePublic().from("settings").select("key").limit(1);
  return Response.json({ ok: !error, db: error ? "error" : "ok", at: new Date().toISOString() }, { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
