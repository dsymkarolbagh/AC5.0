/** Schedule generator and checks for one pitch. Pure functions: used by the server (generate) and the browser (preview). */

export type ScheduleOptions = {
  firstKickoff: string;   // "09:00" (IST)
  changeover: number;     // minutes between matches
  halfTime: number;       // knockout half-time
  penBuffer: number;      // per knockout, for a possible shootout
  breakQF: number;        // before the quarter-finals
  breakFinal: number;     // before the final
};
export const DEFAULTS: ScheduleOptions = { firstKickoff: "09:00", changeover: 5, halfTime: 2, penBuffer: 5, breakQF: 15, breakFinal: 10 };
export const GROUP_MIN = 15, KO_MIN = 20;

export type NewMatch = {
  stage: "group" | "qf" | "sf" | "final"; code: string; slot_no: number; group?: "A" | "B" | "C" | "D";
  home_team_id: string | null; away_team_id: string | null; home_source: string | null; away_source: string | null;
  scheduled_at: string;
};

const KO: [NewMatch["stage"], string, string, string][] = [
  ["qf", "QF1", "A1", "B2"], ["qf", "QF2", "B1", "A2"], ["qf", "QF3", "C1", "D2"], ["qf", "QF4", "D1", "C2"],
  ["sf", "SF1", "W-QF1", "W-QF3"], ["sf", "SF2", "W-QF2", "W-QF4"], ["final", "F", "W-SF1", "W-SF2"],
];
// single round-robin for 4 teams in 3 rounds of 2 matches
const ROUNDS = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];

/** IST wall-clock "HH:MM" on the day of `dayISO` → UTC ISO string. */
export function istAt(dayISO: string, hhmm: string) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(dayISO));
  return new Date(`${day}T${hhmm}:00+05:30`).toISOString();
}
const add = (iso: string, min: number) => new Date(new Date(iso).getTime() + min * 60_000).toISOString();

/**
 * 24 group matches ordered round by round, then match, then group (A–D). Neighbouring slots are always different
 * groups, so no team plays back-to-back and each team's 3 matches spread across the day. Then QFs, SFs and the final.
 */
export function generate(groups: Record<"A" | "B" | "C" | "D", string[]>, dayISO: string, o: ScheduleOptions): NewMatch[] {
  const out: NewMatch[] = [];
  let t = istAt(dayISO, o.firstKickoff), slot = 0;
  for (const round of ROUNDS) for (const [a, b] of round) for (const g of ["A", "B", "C", "D"] as const) {
    slot++;
    out.push({ stage: "group", code: `G${slot}`, slot_no: slot, group: g, home_team_id: groups[g][a], away_team_id: groups[g][b], home_source: null, away_source: null, scheduled_at: t });
    t = add(t, GROUP_MIN + o.changeover);
  }
  t = add(t, o.breakQF);
  for (const [stage, code, h, a] of KO) {
    slot++;
    if (stage === "final") t = add(t, o.breakFinal);
    out.push({ stage, code, slot_no: slot, home_team_id: null, away_team_id: null, home_source: h, away_source: a, scheduled_at: t });
    t = add(t, KO_MIN + o.halfTime + o.penBuffer + o.changeover);
  }
  return out;
}

/** Projected final whistle and how it compares with the 20:00 target, 21:00 limit and 22:00 booking end. */
export function feasibility(finalKickoffISO: string, o: Pick<ScheduleOptions, "halfTime" | "penBuffer">) {
  const end = add(finalKickoffISO, KO_MIN + o.halfTime + o.penBuffer);
  const hhmm = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }).format(new Date(end));
  const mins = Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
  const level = mins <= 20 * 60 ? "ok" : mins <= 21 * 60 ? "amber" : "red";
  return { end, hhmm, mins, level: level as "ok" | "amber" | "red" };
}

export type Slim = { id: string; code: string; stage: string; home_team_id: string | null; away_team_id: string | null; home_source: string | null; away_source: string | null };

/** Warnings for a proposed order (index 0 = Match 1). Errors block saving; warnings only inform. */
export function checkOrder(order: Slim[]) {
  const errors: string[] = [], warnings: string[] = [];
  const pos = new Map(order.map((m, i) => [m.code, i]));
  order.forEach((m, i) => {
    if (m.stage === "qf" && order.slice(i).some((x) => x.stage === "group")) errors.push(`${m.code} is before some group matches.`);
    for (const src of [m.home_source, m.away_source]) {
      if (src?.startsWith("W-") && (pos.get(src.slice(2)) ?? -1) > i) errors.push(`${m.code} is before ${src.slice(2)}, which decides its team.`);
    }
    const next = order[i + 1];
    if (next) {
      const a = [m.home_team_id, m.away_team_id].filter(Boolean), b = [next.home_team_id, next.away_team_id].filter(Boolean);
      if (a.some((t) => b.includes(t))) warnings.push(`A team plays back-to-back in Matches ${i + 1} and ${i + 2}.`);
    }
  });
  return { errors: [...new Set(errors)], warnings: [...new Set(warnings)] };
}
