import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { PageHead, Empty } from "@/components/site/PageHead";
import { LiveRefresh } from "@/components/LiveRefresh";
import { TeamCrest } from "@/components/TeamCrest";
import { ist, matchDay, STAGE, type PubTeam } from "@/lib/matches";

export const metadata: Metadata = { title: "Fixtures & results" };

const LIVE = ["live", "half_time"];

function TeamCell({ t, src, right }: { t?: PubTeam; src: string | null; right?: boolean }) {
  return (
    <span className={`flex min-w-0 items-center gap-2 ${right ? "flex-row-reverse text-right" : ""}`}>
      {t ? <TeamCrest team={{ name: t.name, logo: t.logo_url ?? undefined, colours: [t.colour_primary, "#F2E8D2"] }} size={28} /> : <span className="size-7 flex-none border-2 border-dashed border-muted" />}
      <span className={`truncate font-semibold ${t ? "" : "text-muted"}`}>{t?.name ?? src ?? "TBC"}</span>
    </span>
  );
}

async function Fixtures({ searchParams }: PageProps<"/fixtures">) {
  const sp = await searchParams;
  const d = await matchDay();
  if (!d || d.matches.length === 0) return <Empty title="No fixtures yet">Fixtures appear here once the 16 teams are drawn into groups and the schedule is made.</Empty>;
  const { matches, teams, groups, sb } = d;
  const gName = new Map(groups.map((g) => [g.id, g.name]));
  const team = typeof sp.team === "string" ? [...teams.values()].find((t) => t.slug === sp.team) : undefined;
  const shown = matches.filter((m) =>
    (typeof sp.group !== "string" || gName.get(m.group_id ?? "") === sp.group) &&
    (typeof sp.stage !== "string" || m.stage === sp.stage || (sp.stage === "ko" && m.stage !== "group")) &&
    (!team || m.home_team_id === team.id || m.away_team_id === team.id));

  const ids = shown.filter((m) => m.status !== "scheduled").map((m) => m.id);
  const [{ data: events }, { data: lineups }] = await Promise.all([
    ids.length ? sb.from("match_events").select("match_id,team_id,kind,player_id").in("match_id", ids).in("kind", ["goal", "own_goal", "red"]) : Promise.resolve({ data: [] }),
    sb.from("lineups").select("match_id,team_id,player_id,role,is_gk").in("match_id", shown.map((m) => m.id)),   // only locked lineups are readable
  ]);
  const pids = [...new Set([...(events ?? []).map((e) => e.player_id), ...(lineups ?? []).map((l) => l.player_id)].filter(Boolean))] as string[];
  const { data: players } = pids.length ? await sb.from("players").select("id,full_name,jersey_no").in("id", pids) : { data: [] };
  const pn = new Map((players ?? []).map((p) => [p.id, p]));

  const chip = (label: string, q: Record<string, string>, on: boolean) => (
    <Link key={label} href={{ query: q }} aria-current={on ? "page" : undefined}
      className={`inline-flex min-h-11 items-center border-2 border-navy px-3 text-sm font-semibold no-underline ${on ? "bg-navy text-paper" : "bg-paper text-navy"}`}>{label}</Link>
  );
  return (
    <div className="mx-auto max-w-[1000px] px-4 pb-16 sm:px-[5vw]">
      <nav aria-label="Filter fixtures" className="mb-5 flex flex-wrap gap-2">
        {chip("All", {}, !sp.group && !sp.stage && !sp.team)}
        {groups.map((g) => chip(`Group ${g.name}`, { group: g.name }, sp.group === g.name))}
        {chip("Knockouts", { stage: "ko" }, sp.stage === "ko")}
        <form className="flex gap-2">
          <label htmlFor="team" className="sr-only">Team</label>
          <select id="team" name="team" defaultValue={team?.slug ?? ""} className="min-h-11 border-2 border-navy bg-paper px-2 text-sm">
            <option value="">Any team</option>
            {[...teams.values()].sort((a, b) => a.name.localeCompare(b.name)).map((t) => <option key={t.id} value={t.slug}>{t.name}</option>)}
          </select>
          <button className="min-h-11 border-2 border-navy bg-paper px-3 text-sm font-semibold">Show</button>
        </form>
      </nav>
      {shown.length === 0 && <p className="text-muted">No matches for this filter.</p>}
      <ol className="m-0 grid list-none gap-2 p-0">
        {shown.map((m) => {
          const h = m.home_team_id ? teams.get(m.home_team_id) : undefined, a = m.away_team_id ? teams.get(m.away_team_id) : undefined;
          const live = LIVE.includes(m.status), played = m.status !== "scheduled";
          const delayed = m.kickoff_at !== m.scheduled_at;
          const ev = (events ?? []).filter((e) => e.match_id === m.id);
          const scorers = (side: string | null) => ev.filter((e) => e.team_id === side && e.kind !== "red")
            .map((e) => `${pn.get(e.player_id ?? "")?.full_name ?? "Goal"}${e.kind === "own_goal" ? " (OG)" : ""}`);
          const lu = (lineups ?? []).filter((l) => l.match_id === m.id);
          return (
            <li key={m.id} className={`border-2 bg-paper-2 p-3 ${live ? "border-red shadow-[4px_4px_0_var(--red)]" : "border-navy"}`}>
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                <b className="bg-navy px-1.5 py-0.5 text-paper">Match {m.slot_no}</b>
                <span className="font-semibold">{m.group_id ? `Group ${gName.get(m.group_id)}` : STAGE[m.stage]}</span>
                <span>{delayed && <s className="mr-1 text-muted">{ist(m.scheduled_at)}</s>}<b className={delayed ? "text-red" : ""}>{ist(m.kickoff_at)}</b></span>
                {live && <span className="animate-pulse bg-red px-1.5 py-0.5 font-bold text-paper">LIVE{m.status === "half_time" ? " · HT" : ""}</span>}
                {m.status === "finished" && <span className="font-semibold text-muted">Full time · awaiting confirmation</span>}
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
                <TeamCell t={h} src={m.home_source} />
                <span className="text-center">
                  {played ? <b className="font-display text-3xl leading-none">{m.home_score}–{m.away_score}</b> : <span className="font-display text-xl text-muted">v</span>}
                  {m.pens_home !== null && <span className="block text-xs">pens {m.pens_home}–{m.pens_away}</span>}
                </span>
                <TeamCell t={a} src={m.away_source} right />
              </div>
              {played && (scorers(m.home_team_id).length > 0 || scorers(m.away_team_id).length > 0) && (
                <div className="mt-2 grid grid-cols-2 gap-3 text-xs text-muted">
                  <span>{scorers(m.home_team_id).join(", ")}</span><span className="text-right">{scorers(m.away_team_id).join(", ")}</span>
                </div>
              )}
              {lu.length > 0 && (
                <details className="mt-2 text-sm">
                  <summary className="min-h-11 cursor-pointer py-2 font-semibold">Lineups</summary>
                  <div className="grid grid-cols-2 gap-3">
                    {[m.home_team_id, m.away_team_id].map((tid, i) => (
                      <ul key={i} className={`m-0 list-none p-0 ${i ? "text-right" : ""}`}>
                        {lu.filter((l) => l.team_id === tid).sort((x, y) => (x.role === y.role ? 0 : x.role === "starter" ? -1 : 1)).map((l) => {
                          const p = pn.get(l.player_id);
                          return <li key={l.player_id} className={l.role === "sub" ? "text-muted" : ""}>{p?.jersey_no} {p?.full_name}{l.is_gk ? " (GK)" : ""}{l.role === "sub" ? " · sub" : ""}</li>;
                        })}
                      </ul>
                    ))}
                  </div>
                </details>
              )}
            </li>
          );
        })}
      </ol>
      <LiveRefresh tables={["matches", "match_events"]} />
    </div>
  );
}

export default function Page(props: PageProps<"/fixtures">) {
  return (
    <>
      <PageHead kicker="31 matches · one pitch" title="Fixtures & results" />
      <Suspense fallback={<p className="mx-auto max-w-[1000px] px-4 text-muted sm:px-[5vw]">Loading fixtures…</p>}><Fixtures {...props} /></Suspense>
    </>
  );
}
