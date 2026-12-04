import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { PageHead } from "@/components/site/PageHead";
import { LiveRefresh } from "@/components/LiveRefresh";
import { TeamCrest } from "@/components/TeamCrest";
import { getCurrentEdition, getSettings } from "@/lib/data";
import { ist, matchDay, STAGE, type PubMatch, type PubTeam } from "@/lib/matches";
import { TwitchPlayer } from "./TwitchPlayer";

export const metadata: Metadata = { title: "Live" };

function Side({ t, src }: { t?: PubTeam; src: string | null }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      {t ? <TeamCrest team={{ name: t.name, logo: t.logo_url ?? undefined, colours: [t.colour_primary, "#F2E8D2"] }} size={56} /> : <span className="size-14 border-2 border-dashed border-muted" />}
      <b className="w-full truncate text-sm sm:text-base">{t?.name ?? src ?? "TBC"}</b>
    </div>
  );
}

function Scorecard({ m, teams, label }: { m: PubMatch; teams: Map<string, PubTeam>; label: string }) {
  const started = m.status !== "scheduled";
  return (
    <section aria-label={label} className="border-2 border-navy bg-paper-2 p-4 shadow-print">
      <p className="m-0 mb-3 text-xs font-bold tracking-wider text-muted uppercase">{label} · Match {m.slot_no} · {m.stage === "group" ? "Group" : STAGE[m.stage]}</p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <Side t={m.home_team_id ? teams.get(m.home_team_id) : undefined} src={m.home_source} />
        <div className="text-center">
          {started ? <b className="font-display text-5xl leading-none">{m.home_score}–{m.away_score}</b> : <b className="font-display text-3xl">{ist(m.kickoff_at)}</b>}
          {m.pens_home !== null && <span className="block text-xs">pens {m.pens_home}–{m.pens_away}</span>}
          <span className="block text-xs font-semibold text-muted">{m.status === "half_time" ? "Half-time" : m.status === "live" ? "In play" : m.status === "finished" ? "Full time" : "Kick-off"}</span>
        </div>
        <Side t={m.away_team_id ? teams.get(m.away_team_id) : undefined} src={m.away_source} />
      </div>
    </section>
  );
}

async function Live() {
  const [d, s, e, h] = await Promise.all([matchDay(), getSettings(), getCurrentEdition(), headers()]);
  const parent = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost").split(":")[0];
  const channel = s.twitchChannel ?? "cac_live";
  const matches = d?.matches ?? [];
  const now = matches.find((m) => m.status === "live" || m.status === "half_time");
  const justEnded = !now ? matches.filter((m) => m.status === "finished").at(-1) : undefined;
  const next = matches.find((m) => m.status === "scheduled");
  const done = matches.length > 0 && matches.every((m) => m.status === "confirmed");
  const teams = d?.teams ?? new Map<string, PubTeam>();

  return (
    <div className="mx-auto grid max-w-[1100px] gap-6 px-4 pb-16 sm:px-[5vw] lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="grid content-start gap-3">
        <p className={`m-0 inline-flex w-fit items-center gap-2 px-3 py-1.5 text-sm font-black tracking-wider uppercase ${now ? "bg-red text-paper" : "bg-navy text-paper"}`}>
          <span aria-hidden="true" className={`size-2.5 rounded-full ${now ? "animate-pulse bg-paper" : "bg-muted"}`} />
          {now ? "Live from ClayGrounds" : done ? "The tournament has ended" : "Not live right now"}
        </p>
        <TwitchPlayer channel={channel} parent={parent} live={!!now} />
      </div>
      <div className="grid content-start gap-4">
        {now && <Scorecard m={now} teams={teams} label="Now playing" />}
        {justEnded && <Scorecard m={justEnded} teams={teams} label="Just finished" />}
        {next && <Scorecard m={next} teams={teams} label={now ? "Up next" : "Next kick-off"} />}
        {!next && !now && !justEnded && !done && (
          <section className="border-2 border-navy bg-paper-2 p-4 shadow-print">
            <p className="m-0 mb-1 text-xs font-bold tracking-wider text-muted uppercase">Next kick-off</p>
            <b className="font-display text-3xl">{e.kickoffISO ? ist(e.kickoffISO, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "Date to be announced"}</b>
            <p className="m-0 mt-1 text-sm text-muted">The stream and live scores start on match day.</p>
          </section>
        )}
        <div className="flex flex-wrap gap-2">
          <Link href="/fixtures" className="inline-flex min-h-11 items-center border-2 border-navy bg-paper px-4 text-sm font-semibold text-navy no-underline">All fixtures</Link>
          <Link href="/tables" className="inline-flex min-h-11 items-center border-2 border-navy bg-paper px-4 text-sm font-semibold text-navy no-underline">Tables & bracket</Link>
        </div>
      </div>
      <LiveRefresh tables={["matches", "match_events"]} />
    </div>
  );
}

export default function Page() {
  return (
    <>
      <PageHead kicker="Live from ClayGrounds" title="Live" />
      <Suspense fallback={<p className="mx-auto max-w-[1100px] px-4 text-muted sm:px-[5vw]">Loading…</p>}><Live /></Suspense>
    </>
  );
}
