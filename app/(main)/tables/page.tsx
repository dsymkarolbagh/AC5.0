import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHead, Empty } from "@/components/site/PageHead";
import { LiveRefresh } from "@/components/LiveRefresh";
import { TeamCrest } from "@/components/TeamCrest";
import { matchDay, type PubMatch, type PubTeam } from "@/lib/matches";

export const metadata: Metadata = { title: "Tables, bracket & leaderboards" };

type Row = { group_id: string; team_id: string; p: number; w: number; d: number; l: number; gf: number; ga: number; gd: number; pts: number; last3: string; pos: number };
const H = ({ id, children }: { id: string; children: React.ReactNode }) => <h2 id={id} className="m-0 mb-4 font-display text-[clamp(30px,4vw,44px)] leading-none font-black uppercase">{children}</h2>;
const Crest = ({ t, size = 24 }: { t?: PubTeam; size?: number }) => t ? <TeamCrest team={{ name: t.name, logo: t.logo_url ?? undefined, colours: [t.colour_primary, "#F2E8D2"] }} size={size} /> : <span className="flex-none border-2 border-dashed border-muted" style={{ width: size, height: size }} />;

function BracketMatch({ m, teams }: { m?: PubMatch; teams: Map<string, PubTeam> }) {
  if (!m) return null;
  const done = m.status === "confirmed";
  const winner = done ? (m.home_score > m.away_score || (m.home_score === m.away_score && (m.pens_home ?? 0) > (m.pens_away ?? 0)) ? m.home_team_id : m.away_team_id) : null;
  const line = (id: string | null, src: string | null, score: number, pens: number | null) => {
    const t = id ? teams.get(id) : undefined;
    return (
      <div className={`flex items-center gap-2 px-2 py-1.5 ${winner && winner === id ? "bg-gold font-bold" : ""}`}>
        <Crest t={t} size={20} />
        <span className={`min-w-0 flex-1 truncate text-sm ${t ? "" : "text-muted"}`}>{t?.name ?? src}</span>
        {m.status !== "scheduled" && <b className="font-display">{score}{pens !== null ? <sup className="ml-0.5 text-[10px]">({pens})</sup> : null}</b>}
      </div>
    );
  };
  return (
    <div className={`border-2 bg-paper ${["live", "half_time"].includes(m.status) ? "border-red" : "border-navy"}`}>
      <div className="bg-navy px-2 text-[11px] font-bold tracking-wider text-paper">{m.code}</div>
      {line(m.home_team_id, m.home_source, m.home_score, m.pens_home)}
      <div className="border-t border-[#D9CDB2]" />
      {line(m.away_team_id, m.away_source, m.away_score, m.pens_away)}
    </div>
  );
}

async function Tables() {
  const d = await matchDay();
  const drawn = d ? [...d.teams.values()].some((t) => t.group_id) : false;
  if (!d || !drawn) return <Empty title="Tables fill on match day">Group tables, the knockout bracket and the leaderboards appear once the draw is made and results come in.</Empty>;
  const { sb, editionId, teams, groups, matches } = d;
  const [{ data: standings }, { data: goals }, { data: assists }, { data: sheets }] = await Promise.all([
    sb.from("standings").select("group_id,team_id,p,w,d,l,gf,ga,gd,pts,last3,pos").eq("edition_id", editionId).order("pos"),
    sb.from("leaderboard_goals").select("player_id,goals").eq("edition_id", editionId).order("goals", { ascending: false }).limit(10),
    sb.from("leaderboard_assists").select("player_id,assists").eq("edition_id", editionId).order("assists", { ascending: false }).limit(10),
    sb.from("leaderboard_clean_sheets").select("player_id,clean_sheets").eq("edition_id", editionId).order("clean_sheets", { ascending: false }).limit(10),
  ]);
  const pids = [...new Set([...(goals ?? []), ...(assists ?? []), ...(sheets ?? [])].map((x) => x.player_id))];
  const { data: players } = pids.length ? await sb.from("players").select("id,full_name,team_id").in("id", pids) : { data: [] };
  const pl = new Map((players ?? []).map((p) => [p.id, p]));
  const ko = new Map(matches.filter((m) => m.stage !== "group").map((m) => [m.code, m]));

  const board = (title: string, id: string, rows: { player_id: string; n: number }[], unit: string) => (
    <section aria-labelledby={id} className="border-2 border-navy bg-paper-2 p-4 shadow-print">
      <h3 id={id} className="m-0 mb-3 font-display text-2xl font-black">{title}</h3>
      {rows.length === 0 ? <p className="m-0 text-sm text-muted">No {unit} yet.</p> : (
        <ol className="m-0 grid list-none gap-1.5 p-0">
          {rows.map((r, i) => {
            const p = pl.get(r.player_id), t = p ? teams.get(p.team_id) : undefined;
            return (
              <li key={r.player_id} className="flex items-center gap-2 text-sm">
                <b className="w-5 text-right text-muted">{i + 1}</b><Crest t={t} size={20} />
                <span className="min-w-0 flex-1 truncate"><b>{p?.full_name}</b> <span className="text-xs text-muted">{t?.name}</span></span>
                <b className="font-display text-xl">{r.n}</b>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );

  return (
    <div className="mx-auto grid max-w-[1240px] gap-12 px-4 pb-16 sm:px-[5vw]">
      <section aria-labelledby="grpH">
        <H id="grpH">Groups</H>
        <p className="m-0 mb-4 text-sm text-muted">Win 3 · draw 1 · loss 0. Level teams: goal difference → goals scored → head-to-head → coin toss. Top 2 (gold) go to the quarter-finals.</p>
        <div className="grid gap-5 md:grid-cols-2">
          {groups.map((g) => {
            const rows = ((standings ?? []) as Row[]).filter((r) => r.group_id === g.id);
            return (
              <div key={g.id} className="overflow-x-auto border-2 border-navy bg-paper-2 shadow-print">
                <table className="w-full border-collapse text-sm">
                  <caption className="bg-navy px-3 py-2 text-left font-display text-xl font-black text-paper">Group {g.name}</caption>
                  <thead><tr className="text-xs text-muted">{["", "Team", "P", "W", "D", "L", "GF", "GA", "GD", "Pts", "Form"].map((h, i) => <th key={i} scope="col" className={`px-1.5 py-1.5 ${i > 1 ? "text-center" : "text-left"}`}>{h}</th>)}</tr></thead>
                  <tbody>
                    {rows.map((r) => {
                      const t = teams.get(r.team_id);
                      return (
                        <tr key={r.team_id} className={`border-t border-[#D9CDB2] ${r.pos <= 2 ? "bg-[#FBEBB8]" : ""}`}>
                          <td className="px-1.5 py-1.5 text-center font-bold">{r.pos}</td>
                          <th scope="row" className="px-1.5 py-1.5 text-left font-semibold"><span className="flex items-center gap-2"><Crest t={t} size={20} /><span className="truncate">{t?.name}</span></span></th>
                          {[r.p, r.w, r.d, r.l, r.gf, r.ga, r.gd > 0 ? `+${r.gd}` : r.gd].map((v, i) => <td key={i} className="px-1.5 text-center">{v}</td>)}
                          <td className="px-1.5 text-center font-display text-lg font-black">{r.pts}</td>
                          <td className="px-1.5 text-center font-mono text-xs tracking-wider">{r.last3.split("").reverse().join("") || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="brH">
        <H id="brH">Knockouts</H>
        <p className="m-0 mb-4 text-sm text-muted">20 minutes (2 × 10). A draw goes straight to penalties. No third-place match.</p>
        <div className="grid items-center gap-4 overflow-x-auto md:grid-cols-[1fr_1fr_1fr]">
          <div className="grid gap-3">{["QF1", "QF3", "QF2", "QF4"].map((c) => <BracketMatch key={c} m={ko.get(c)} teams={teams} />)}</div>
          <div className="grid gap-16">{["SF1", "SF2"].map((c) => <BracketMatch key={c} m={ko.get(c)} teams={teams} />)}</div>
          <div><BracketMatch m={ko.get("F")} teams={teams} /></div>
        </div>
        {ko.size === 0 && <p className="text-sm text-muted">The bracket appears once the schedule is made.</p>}
      </section>

      <section aria-labelledby="lbH">
        <H id="lbH">Leaderboards</H>
        <div className="grid gap-5 md:grid-cols-3">
          {board("Golden Boot", "gbH", (goals ?? []).map((x) => ({ player_id: x.player_id, n: x.goals })), "goals")}
          {board("Most assists", "maH", (assists ?? []).map((x) => ({ player_id: x.player_id, n: x.assists })), "assists")}
          {board("Golden Glove", "ggH", (sheets ?? []).map((x) => ({ player_id: x.player_id, n: x.clean_sheets })), "clean sheets")}
        </div>
        <p className="m-0 mt-3 text-xs text-muted">Shootout goals don’t count. A clean sheet goes to the starting goalkeeper when the other team doesn’t score.</p>
      </section>
      <LiveRefresh tables={["matches", "match_events", "groups"]} />
    </div>
  );
}

export default function Page() {
  return (
    <>
      <PageHead kicker="Groups A–D · top 2 qualify" title="Tables" />
      <Suspense fallback={<p className="mx-auto max-w-[1240px] px-4 text-muted sm:px-[5vw]">Loading tables…</p>}><Tables /></Suspense>
    </>
  );
}
