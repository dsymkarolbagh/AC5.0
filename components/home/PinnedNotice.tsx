import Link from "next/link";
import { cacheLife, cacheTag } from "next/cache";
import { SITE_TAG } from "@/lib/data";
import { hasSupabase } from "@/lib/supabase/env";
import { supabasePublic } from "@/lib/supabase/public";

/** The newest pinned public announcement, shown under the hero. Nothing renders when none is pinned. */
export async function PinnedNotice() {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife("minutes");
  if (!hasSupabase()) return null;
  const sb = supabasePublic();
  const { data: ed } = await sb.from("editions").select("id").eq("is_current", true).maybeSingle();
  if (!ed) return null;
  const { data: n } = await sb.from("notifications").select("title,body").eq("edition_id", ed.id).eq("audience", "public").eq("pinned", true)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!n) return null;
  return (
    <aside aria-label="Announcement" className="border-y-2 border-navy bg-gold px-4 py-3 sm:px-[5vw]">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-3 gap-y-1 text-navy">
        <b className="bg-red px-1.5 py-0.5 text-xs text-paper">UPDATE</b>
        <b>{n.title}</b>
        <span className="min-w-0 flex-1 truncate">{n.body}</span>
        <Link href="/updates" className="font-bold text-navy">All updates</Link>
      </div>
    </aside>
  );
}
