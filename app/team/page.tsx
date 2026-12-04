import type { Metadata } from "next";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { signOut } from "@/app/(auth)/actions";

export const metadata: Metadata = { title: "My team", robots: { index: false } };

const PAY: Record<string, string> = {
  advance_pending: "Advance waiting for verification", advance_verified: "Advance verified", balance_pending: "₹2,500 balance due at the desk",
  fully_paid: "Fully paid", rejected: "Payment rejected",
};

async function TeamHome() {
  const me = await requireRole("team_manager");
  const sb = await supabaseServer();
  const { data: team } = await sb.from("teams").select("name,parish,payment_status").eq("id", me.teamId!).maybeSingle();
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 font-display text-[clamp(40px,7vw,72px)] leading-none font-black text-navy uppercase misreg">{team?.name ?? "My team"}</h1>
        <form action={signOut}><button className="min-h-11 cursor-pointer border-2 border-navy bg-transparent px-4 font-semibold text-navy">Sign out</button></form>
      </div>
      {team && <p className="m-0 mb-6 text-muted">{team.parish} · {PAY[team.payment_status] ?? team.payment_status}</p>}
      <div className="border-2 border-dashed border-muted bg-paper-2 p-6 text-muted">
        Your squad, documents, lineups and messages arrive here in the next phase.
      </div>
    </>
  );
}

export default function TeamPage() {
  return (
    <main id="main" className="paper min-h-[80vh] px-4 py-10 sm:px-[5vw]">
      <div className="mx-auto max-w-[1000px]">
        <Suspense fallback={<p className="text-muted">Loading…</p>}><TeamHome /></Suspense>
      </div>
    </main>
  );
}
