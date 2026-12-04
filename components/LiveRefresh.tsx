"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

const POLL_MS = 60_000;

/**
 * Re-renders the page when any of these tables change (Supabase Realtime), at most every 1.5 s.
 * If Realtime can't connect (the free plan allows about 200 viewers at once), the page refreshes
 * itself every minute instead while it is on screen, and on coming back to the tab.
 */
export function LiveRefresh({ tables }: { tables: string[] }) {
  const router = useRouter();
  const key = tables.join(",");
  useEffect(() => {
    const sb = supabaseBrowser();
    let timer: ReturnType<typeof setTimeout> | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    const bump = () => { if (!timer) timer = setTimeout(() => { timer = null; router.refresh(); }, 1500); };
    const startPolling = () => {
      if (poll) return;
      poll = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, POLL_MS + Math.random() * 10_000);
    };
    const stopPolling = () => { if (poll) { clearInterval(poll); poll = null; } };

    const ch = sb.channel(`live-${key}`);
    for (const t of key.split(",")) ch.on("postgres_changes", { event: "*", schema: "public", table: t }, bump);
    ch.subscribe((status) => {
      if (status === "SUBSCRIBED") stopPolling();
      else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") startPolling();
    });
    const onVis = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { if (timer) clearTimeout(timer); stopPolling(); sb.removeChannel(ch); document.removeEventListener("visibilitychange", onVis); };
  }, [key, router]);
  return null;
}
