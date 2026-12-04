"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type Item = { group: string; stage: string; teams: string[] };
const safe = (v: string | null) => (v && /^[A-Za-z0-9-]{1,60}$/.test(v) ? v : null);

/**
 * Filter chips for Fixtures. The list itself is one shared pre-built page; filtering happens here in the
 * browser by hiding rows, so filters never cost a database read.
 */
export function FixtureFilter({ groups, teams, items }: { groups: string[]; teams: { slug: string; name: string }[]; items: Item[] }) {
  const sp = useSearchParams();
  const group = safe(sp.get("group")), stage = safe(sp.get("stage")), team = safe(sp.get("team"));
  const rules: string[] = [];
  if (group) rules.push(`.fx>li:not([data-group="${group}"]){display:none}`);
  if (stage === "ko") rules.push(`.fx>li[data-stage="group"]{display:none}`);
  else if (stage) rules.push(`.fx>li:not([data-stage="${stage}"]){display:none}`);
  if (team) rules.push(`.fx>li:not([data-teams~="${team}"]){display:none}`);
  const shown = items.filter((m) => (!group || m.group === group) && (!stage || (stage === "ko" ? m.stage !== "group" : m.stage === stage)) && (!team || m.teams.includes(team))).length;

  const chip = (label: string, q: Record<string, string>, on: boolean) => (
    <Link key={label} href={{ query: q }} scroll={false} aria-current={on ? "page" : undefined}
      className={`inline-flex min-h-11 items-center border-2 border-navy px-3 text-sm font-semibold no-underline ${on ? "bg-navy text-paper" : "bg-paper text-navy"}`}>{label}</Link>
  );
  return (
    <>
      {rules.length > 0 && <style>{rules.join("")}</style>}
      <nav aria-label="Filter fixtures" className="mb-5 flex flex-wrap gap-2">
        {chip("All", {}, !group && !stage && !team)}
        {groups.map((g) => chip(`Group ${g}`, { group: g }, group === g))}
        {chip("Knockouts", { stage: "ko" }, stage === "ko")}
        <form className="flex gap-2">
          <label htmlFor="team" className="sr-only">Team</label>
          <select id="team" name="team" key={team ?? ""} defaultValue={team ?? ""} className="min-h-11 border-2 border-navy bg-paper px-2 text-sm">
            <option value="">Any team</option>
            {teams.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
          </select>
          <button className="min-h-11 border-2 border-navy bg-paper px-3 text-sm font-semibold">Show</button>
        </form>
      </nav>
      {shown === 0 && <p className="text-muted">No matches for this filter.</p>}
    </>
  );
}
