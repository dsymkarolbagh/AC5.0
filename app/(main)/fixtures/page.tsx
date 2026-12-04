import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHead, Empty } from "@/components/site/PageHead";
import { LiveRefresh } from "@/components/LiveRefresh";
import { TeamCrest } from "@/components/TeamCrest";
import { fixtureDetails, ist, matchDay, STAGE, type PubTeam } from "@/lib/matches";
import { FixtureFilter } from "./FixtureFilter";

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

async function Fixtures() {
  const d = await matchDay();
  if (!d || d.matches.length === 0) return <Empty title="No fixtures yet">Fixtures appear here once the 16 teams are drawn into groups and the schedule is made.</Empty>;
  const { matches, teams, groups, editionId } = d;
  const gName = new Map(groups.map((g) => [g.id, g.name]));
  const slug = (id: string | null) => (id ? teams.get(id)?.slug ?? "" : "");
  const { events, lineups, players } = await fixtureDetails(editionId);
  const pn = new Map(players.map((p) => [p.id, p]));
  const items = matches.map((m) => ({ group: gName.get(m.group_id ?? "") ?? "", stage: m.stage, teams: [slug(m.home_team_id), slug(m.away_team_id)].filter(Boolean) }));

  return (
    <div className="mx-auto max-w-[1000px] px-4 pb-16 sm:px-[5vw]">
      <Suspense fallback={<div className="mb-5 min-h-11" />}>
        <FixtureFilter groups={groups.map((g) => g.name)} items={items}
          teams={[...teams.values()].sort((a, b) => a.name.localeCompare(b.name)).map((t) => ({ slug: t.slug, name: t.name }))} />
      </Suspense>
      <ol className="fx m-0 grid list-none gap-2 p-0">
        {matches.map((m, i) => {
          const h = m.home_team_id ? teams.get(m.home_team_id) : undefined, a = m.away_team_id ? teams.get(m.away_team_id) : undefined;
          const live = LIVE.includes(m.status), played = m.status !== "scheduled";
          const delayed = m.kickoff_at !== m.scheduled_at;
          const ev = events.filter((e) => e.match_id === m.id);
          const scorers = (side: string | null) => ev.filter((e) => e.team_id === side && e.kind !== "red")
            .map((e) => `${pn.get(e.player_id ?? "")?.full_name ?? "Goal"}${e.kind === "own_goal" ? " (OG)" : ""}`);
          const lu = lineups.filter((l) => l.match_id === m.id);
          return (
            <li key={m.id} data-group={items[i].group} data-stage={m.stage} data-teams={items[i].teams.join(" ")} className={`border-2 bg-paper-2 p-3 ${live ? "border-red shadow-[4px_4px_0_var(--red)]" : "border-navy"}`}>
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

export default function Page() {
  return (
    <>
      <PageHead kicker="31 matches · one pitch" title="Fixtures & results" />
      <Suspense fallback={<p className="mx-auto max-w-[1000px] px-4 text-muted sm:px-[5vw]">Loading fixtures…</p>}><Fixtures /></Suspense>
    </>
  );
}
