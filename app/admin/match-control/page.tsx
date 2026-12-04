import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { after } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { LiveRefresh } from "@/components/LiveRefresh";
import { Control, type Ev, type M, type Side } from "./Control";

const t = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

async function MatchControlContent({ searchParams }: PageProps<"/admin/match-control">) {
  await requireRole("super_admin", "score_admin");
  const { m: wanted } = await searchParams;
  after(async () => { await supabaseAdmin().rpc("send_auto_notices"); });   // backup for pg_cron: lineup and payment reminders
  const sb = await supabaseServer();
  const { data: ed } = await sb.from("editions").select("id").eq("is_current", true).maybeSingle();
  if (!ed) return <p>No current edition is set.</p>;
  const [{ data: matches }, { data: teams }] = await Promise.all([
    sb.from("matches").select("id,code,stage,status,slot_no,home_team_id,away_team_id,home_source,away_source,home_score,away_score,pens_home,pens_away,started_at,kickoff_at").eq("edition_id", ed.id).order("slot_no"),
    sb.from("teams").select("id,name,logo_url,payment_status").eq("edition_id", ed.id),
  ]);
  const all = matches ?? [];
  if (all.length === 0) return <><Title /><p className="text-muted">No schedule yet. The Super Admin generates it under Schedule.</p></>;
  const team = new Map((teams ?? []).map((x) => [x.id, x]));
  const current = all.find((x) => x.id === wanted)
    ?? all.find((x) => ["live", "half_time", "finished"].includes(x.status))
    ?? all.find((x) => x.status === "scheduled") ?? all[all.length - 1];

  const ids = [current.home_team_id, current.away_team_id].filter(Boolean) as string[];
  const [{ data: players }, { data: lineup }, { data: events }] = await Promise.all([
    ids.length ? sb.from("players").select("id,team_id,full_name,jersey_no").in("team_id", ids).order("jersey_no") : Promise.resolve({ data: [] }),
    sb.from("lineups").select("team_id,player_id,role,is_gk").eq("match_id", current.id),
    sb.from("match_events").select("id,kind,team_id,player_id,assist_player_id,minute,created_at").eq("match_id", current.id).order("created_at", { ascending: false }),
  ]);
  const pname = new Map((players ?? []).map((p) => [p.id, `${p.full_name} (#${p.jersey_no})`]));
  const lu = new Map((lineup ?? []).map((l) => [l.player_id, l]));
  const side = (id: string | null, src: string | null): Side => {
    const tm = id ? team.get(id) : null;
    return {
      id, name: tm?.name ?? src ?? "TBC", logo: tm?.logo_url ?? null, unpaid: !!tm && tm.payment_status !== "fully_paid",
      noLineup: !!id && current.status === "scheduled" && !(lineup ?? []).some((l) => l.team_id === id),
      players: (players ?? []).filter((p) => p.team_id === id).map((p) => ({ id: p.id, name: p.full_name, no: p.jersey_no, role: lu.get(p.id)?.role ?? null, gk: !!lu.get(p.id)?.is_gk })),
    };
  };
  const evs: Ev[] = (events ?? []).map((e) => ({ id: e.id, kind: e.kind, team_id: e.team_id, minute: e.minute, created_at: e.created_at, player: e.player_id ? pname.get(e.player_id) ?? null : null, assist: e.assist_player_id ? pname.get(e.assist_player_id) ?? null : null }));
  const label = (x: (typeof all)[number]) => `${x.home_team_id ? team.get(x.home_team_id)?.name : x.home_source ?? "TBC"} v ${x.away_team_id ? team.get(x.away_team_id)?.name : x.away_source ?? "TBC"}`;

  return (
    <>
      <Title />
      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <nav aria-label="Matches" className="order-2 max-h-[70vh] overflow-y-auto border-2 border-navy bg-paper-2 lg:order-1">
          <ol className="m-0 list-none p-0">
            {all.map((x) => (
              <li key={x.id}>
                <Link href={`?m=${x.id}`} aria-current={x.id === current.id ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-2 border-b border-[#D9CDB2] px-2 py-1.5 text-sm no-underline ${x.id === current.id ? "bg-navy text-paper" : "text-navy"}`}>
                  <b className="w-6 text-right">{x.slot_no}</b><span className="w-11 text-xs">{t(x.kickoff_at)}</span>
                  <span className="min-w-0 flex-1 truncate">{label(x)}</span>
                  {x.status === "live" || x.status === "half_time" ? <span className="bg-red px-1 text-[10px] font-bold text-paper">LIVE</span>
                    : x.status === "confirmed" ? <span className="text-xs">{x.home_score}–{x.away_score}</span>
                    : x.status === "finished" ? <span className="bg-gold px-1 text-[10px] font-bold text-navy">CHECK</span> : null}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
        <div className="order-1 lg:order-2">
          <p className="m-0 mb-2 text-sm text-muted">Match {current.slot_no} · {current.code} · kick-off {t(current.kickoff_at)} · {current.stage === "group" ? "15 min, one half; a draw stands" : "2 × 10 min; a draw goes straight to penalties"}</p>
          <Control key={current.id} m={current as M} home={side(current.home_team_id, current.home_source)} away={side(current.away_team_id, current.away_source)} events={evs} />
        </div>
      </div>
      <LiveRefresh tables={["matches", "match_events"]} />
    </>
  );
}

const Title = () => <h1 className="m-0 mb-4 font-display text-[clamp(36px,5vw,56px)] leading-none font-black text-navy uppercase">Match Control</h1>;

export default function MatchControlPage(props: PageProps<"/admin/match-control">) {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><MatchControlContent {...props} /></Suspense>;
}
