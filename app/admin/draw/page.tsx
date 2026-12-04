import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { DrawBoard, TossForm } from "./DrawBoard";

async function DrawContent() {
  await requireRole("super_admin");
  const sb = await supabaseServer();
  const { data: ed } = await sb.from("editions").select("id").eq("is_current", true).maybeSingle();
  if (!ed) return <p>No current edition is set.</p>;
  const [{ data: teams }, { data: groups }, { count: matchCount }, { data: standings }, { data: open }] = await Promise.all([
    sb.from("teams").select("id,name,parish,logo_url,group_id,payment_status,place_no").eq("edition_id", ed.id).in("status", ["registered", "active"])
      .in("payment_status", ["advance_verified", "balance_pending", "fully_paid"]).order("place_no"),
    sb.from("groups").select("id,name").eq("edition_id", ed.id).order("name"),
    sb.from("matches").select("id", { count: "exact", head: true }).eq("edition_id", ed.id),
    sb.from("standings").select("group_id,team_id,pos").eq("edition_id", ed.id),
    sb.from("matches").select("group_id").eq("edition_id", ed.id).eq("stage", "group").neq("status", "confirmed"),
  ]);
  const gName = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const teamName = new Map((teams ?? []).map((t) => [t.id, t.name]));
  const unfinished = new Set((open ?? []).map((m) => m.group_id));

  // groups that are finished but have teams sharing a position (level on everything incl. head-to-head)
  const tosses = (groups ?? []).filter((g) => (matchCount ?? 0) > 0 && !unfinished.has(g.id)).flatMap((g) => {
    const rows = (standings ?? []).filter((s) => s.group_id === g.id);
    const byPos = new Map<number, string[]>();
    for (const r of rows) byPos.set(r.pos, [...(byPos.get(r.pos) ?? []), r.team_id]);
    return [...byPos.values()].filter((ids) => ids.length > 1).map((ids) => ({ g, ids }));
  });

  return (
    <>
      <h1 className="m-0 mb-2 font-display text-[clamp(36px,5vw,56px)] leading-none font-black text-navy uppercase">Groups & draw</h1>
      <p className="m-0 mb-6 max-w-[70ch] text-muted">Draw the 16 teams with a verified advance into groups A–D. The random draw keeps teams from the same parish apart; you can override it by hand.</p>
      <DrawBoard locked={(matchCount ?? 0) > 0}
        teams={(teams ?? []).map((t) => ({ id: t.id, name: t.name, parish: t.parish, logo_url: t.logo_url, group: t.group_id ? gName.get(t.group_id) ?? null : null }))} />
      {tosses.length > 0 && (
        <section className="mt-8 grid gap-3">
          <h2 className="m-0 font-display text-3xl font-black">Coin tosses needed</h2>
          {tosses.map(({ g, ids }) => <TossForm key={g.id + ids.join()} groupId={g.id} group={g.name} teams={ids.map((id) => ({ id, name: teamName.get(id) ?? "?" }))} />)}
        </section>
      )}
    </>
  );
}

export default function DrawPage() {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><DrawContent /></Suspense>;
}
