"use client";
import { useRef } from "react";
import Link from "next/link";
import { calendarUrl, fmtIST, type Edition, type Team } from "@/lib/content";
import { TeamCrest } from "@/components/TeamCrest";

/** The fact boxes: date → Google Calendar, venue → Maps, teams → popup of the 16 places. */
export function Facts({ edition: e, teams, teamCap, calendarEndISO, register = true }: { edition: Edition; teams: Team[]; teamCap: number; calendarEndISO: string; register?: boolean }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const cal = calendarUrl(e, calendarEndISO);
  const date = e.kickoffISO ? fmtIST(e.kickoffISO, { day: "numeric", month: "short", year: "numeric" }) : "Date TBA";
  const time = e.kickoffISO ? fmtIST(e.kickoffISO, { hour: "numeric", minute: "2-digit" }).toLowerCase() : "";
  const venueShort = e.venue?.split(" By ")[0] ?? "Venue TBA";
  const venueSub = [e.venue?.includes(" By ") ? `By ${e.venue.split(" By ")[1]}` : null, e.venueArea?.split(",")[0]].filter(Boolean).join(", ");

  return (
    <>
      <div className="facts">
        {cal ? (
          <a href={cal} target="_blank" rel="noopener" aria-label={`${date}, kick-off ${time}. Add to Google Calendar`}>
            <b>{date}</b><small>Kick-off {time}</small><i className="go" aria-hidden="true">+ Calendar</i>
          </a>
        ) : <div><b>{date}</b></div>}
        {e.mapUrl ? (
          <a href={e.mapUrl} target="_blank" rel="noopener" aria-label={`${venueShort}, ${venueSub}. Open in Google Maps`}>
            <b>{venueShort}</b><small>{venueSub}</small><i className="go" aria-hidden="true">Maps ↗</i>
          </a>
        ) : <div><b>{venueShort}</b></div>}
        <button type="button" aria-haspopup="dialog" onClick={() => dlg.current?.showModal()}>
          <b>{teamCap} teams</b><small>4 groups · knockouts</small><i className="go" aria-hidden="true">See teams</i>
        </button>
      </div>
      <TeamsDialog ref={dlg} teams={teams} cap={teamCap} register={register} />
    </>
  );
}

function TeamsDialog({ ref, teams, cap, register }: { ref: React.Ref<HTMLDialogElement>; teams: Team[]; cap: number; register: boolean }) {
  const n = Math.min(teams.length, cap);
  const left = cap - n;
  const sub = n === 0 ? "Registration is open. No teams yet: be the first." : n >= cap ? `All ${cap} places are taken.` : `${n} of ${cap} registered · ${left} ${left === 1 ? "place" : "places"} left`;
  return (
    <dialog ref={ref} className="print-dlg" aria-labelledby="teamsH" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div className="flex items-baseline justify-between gap-3 px-5 pt-[18px] pb-1.5">
        <h2 id="teamsH" className="m-0 font-display text-[34px] leading-none font-black text-paper">The {cap} teams</h2>
        <form method="dialog" className="shrink-0"><button className="min-h-11 min-w-11 shrink-0 cursor-pointer bg-transparent px-3 border-2 border-paper font-bold text-paper" aria-label="Close">✕</button></form>
      </div>
      <p className="m-0 px-5 pb-3.5 text-sm text-muted-dk">{sub}</p>
      <ul className="grid list-none grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2.5 px-4 pb-5 sm:px-5">
        {Array.from({ length: cap }, (_, i) => {
          const t = teams[i];
          if (!t)
            return (
              <li key={i} className="flex min-h-[150px] flex-col items-center justify-center gap-2 border-2 border-dashed border-line-dk bg-navy-2 p-3 text-center text-[#7F93AE]">
                <span className="font-display text-[30px] font-black text-line-dk">{i + 1}</span>
                <span>Open place</span>
                {register && i === n && <Link href="/register" className="text-[13px] font-semibold text-gold underline">Register your team</Link>}
              </li>
            );
          return (
            <li key={i} className="flex min-h-[150px] flex-col items-center justify-center gap-2 border-2 border-gold bg-navy-2 p-3 text-center">
              <TeamCrest team={t} size={72} />
              <span className="text-[15px] leading-tight font-bold text-paper">{t.name}</span>
              {t.parish && <span className="text-xs leading-snug text-muted-dk">{t.parish}</span>}
            </li>
          );
        })}
      </ul>
    </dialog>
  );
}
