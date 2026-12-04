"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Re-renders the page when any of these tables change (Supabase Realtime), at most every 1.5 s. */
export function LiveRefresh({ tables }: { tables: string[] }) {
  const router = useRouter();
  const key = tables.join(",");
  useEffect(() => {
    const sb = supabaseBrowser();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const bump = () => { if (!timer) timer = setTimeout(() => { timer = null; router.refresh(); }, 1500); };
    const ch = sb.channel(`live-${key}`);
    for (const t of key.split(",")) ch.on("postgres_changes", { event: "*", schema: "public", table: t }, bump);
    ch.subscribe();
    const onVis = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { if (timer) clearTimeout(timer); sb.removeChannel(ch); document.removeEventListener("visibilitychange", onVis); };
  }, [key, router]);
  return null;
}
