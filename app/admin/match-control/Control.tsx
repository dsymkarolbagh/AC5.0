"use client";
import { useEffect, useState, useTransition } from "react";
import { Notice } from "@/components/ui/Form";
import { addEvent, removeEvent, setPens, setStatus, shiftLater, startMatch, type CtlState } from "./actions";

export type P = { id: string; name: string; no: number; role: "starter" | "sub" | null; gk: boolean };
export type Side = { id: string | null; name: string; logo: string | null; unpaid: boolean; noLineup: boolean; players: P[] };
export type Ev = { id: string; kind: "goal" | "own_goal" | "yellow" | "red"; team_id: string; player: string | null; assist: string | null; minute: number | null; created_at: string };
export type M = { id: string; code: string; stage: string; status: string; home_score: number; away_score: number; pens_home: number | null; pens_away: number | null; started_at: string | null; kickoff_at: string };

const big = "inline-flex min-h-14 cursor-pointer items-center justify-center border-2 px-4 font-display text-xl font-black uppercase tracking-wide disabled:cursor-not-allowed disabled:opacity-40";
const small = "inline-flex min-h-11 cursor-pointer items-center justify-center border-2 border-navy bg-paper px-3 text-sm font-semibold";
const LABEL = { goal: "Goal", own_goal: "Own goal", yellow: "Yellow card", red: "Red card" } as const;
const ICON = { goal: "⚽", own_goal: "⚽ OG", yellow: "🟨", red: "🟥" } as const;

function Clock({ from }: { from: string | null }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { const tick = () => setNow(Date.now()); tick(); const t = setInterval(tick, 1000); return () => clearInterval(t); }, []);
  if (!from || now === null) return null;
  const s = Math.max(0, Math.floor((now - new Date(from).getTime()) / 1000));
  return <span className="font-mono text-lg">{String(Math.floor(s / 60)).padStart(2, "0")}:{String(s % 60).padStart(2, "0")}</span>;
}

function PlayerGrid({ players, value, set, exclude, none }: { players: P[]; value: string; set: (v: string) => void; exclude?: string; none?: string }) {
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
      {none && <button type="button" onClick={() => set("")} className={`${small} ${value === "" ? "bg-navy text-paper" : ""}`}>{none}</button>}
      {players.filter((p) => p.id !== exclude).map((p) => (
        <button key={p.id} type="button" aria-pressed={value === p.id} onClick={() => set(p.id)} className={`${small} justify-start text-left ${value === p.id ? "bg-navy text-paper" : ""} ${p.role ? "" : "opacity-70"}`}>
          <b className="mr-1.5">{p.no}</b>{p.name}
        </button>
      ))}
    </div>
  );
}

function EventPicker({ m, team, opp, kind, onClose, run }: { m: M; team: Side; opp: Side; kind: Ev["kind"]; onClose: () => void; run: (f: () => Promise<CtlState>) => void }) {
  // own goal: credited to `team`, scored by a player of the opponent
  const pool = (kind === "own_goal" ? opp : team).players;
  const sorted = [...pool].sort((a, b) => (a.role ? 0 : 1) - (b.role ? 0 : 1) || a.no - b.no);
  const [player, setPlayer] = useState<string>("");
  const [assist, setAssist] = useState<string>("");
  const save = () => {
    const fd = new FormData();
    fd.set("match", m.id); fd.set("team", team.id!); fd.set("kind", kind); fd.set("player", player); fd.set("assist", assist);
    run(() => addEvent(fd)); onClose();
  };
  return (
    <div className="grid gap-3 border-2 border-red bg-paper p-3">
      <b>{LABEL[kind]} for {team.name}{kind === "own_goal" ? ` (scored by a ${opp.name} player)` : ""}</b>
      <span className="text-sm font-semibold">{kind === "goal" ? "Scorer" : "Player"}</span>
      <PlayerGrid players={sorted} value={player} set={setPlayer} none={kind === "goal" ? "Unknown" : undefined} />
      {kind === "goal" && <><span className="text-sm font-semibold">Assist (optional)</span><PlayerGrid players={sorted} value={assist} set={setAssist} exclude={player} none="No assist" /></>}
      <div className="flex gap-2">
        <button type="button" disabled={kind !== "goal" && !player} onClick={save} className={`${big} border-red bg-red text-paper`}>Save</button>
        <button type="button" onClick={onClose} className={`${big} border-navy bg-paper text-navy`}>Cancel</button>
      </div>
    </div>
  );
}

export function Control({ m, home, away, events }: { m: M; home: Side; away: Side; events: Ev[] }) {
  const [state, setState] = useState<CtlState>(undefined);
  const [pending, start] = useTransition();
  const [pick, setPick] = useState<{ side: "home" | "away"; kind: Ev["kind"] } | null>(null);
  const [pens, setP] = useState({ h: m.pens_home ?? 0, a: m.pens_away ?? 0 });
  const run = (f: () => Promise<CtlState>) => start(async () => setState(await f()));
  const playing = ["live", "half_time", "finished"].includes(m.status);
  const ko = m.stage !== "group";
  const drawn = m.home_score === m.away_score;
  const needPens = ko && drawn && m.status === "finished";

  return (
    <div className="grid gap-4">
      {/* scoreboard */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-2 border-navy bg-navy p-4 text-paper shadow-[4px_4px_0_var(--red)]">
        {[home, away].map((s, i) => (
          <div key={i} className={`flex items-center gap-3 ${i ? "order-3 flex-row-reverse text-right" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {s.logo ? <img src={s.logo} alt="" width={48} height={48} className="size-12 border-2 border-paper bg-paper object-cover" /> : <span className="size-12 border-2 border-paper" />}
            <div className="min-w-0">
              <b className="block font-display text-2xl leading-tight">{s.name}</b>
              {s.unpaid && <span className="bg-gold px-1.5 text-xs font-bold text-navy">Balance unpaid</span>}
              {s.noLineup && <span className="ml-1 bg-red px-1.5 text-xs font-bold">No lineup</span>}
            </div>
          </div>
        ))}
        <div className="order-2 text-center">
          <b className="block font-display text-6xl leading-none">{m.home_score}–{m.away_score}</b>
          {m.pens_home !== null && <span className="text-sm">pens {m.pens_home}–{m.pens_away}</span>}
          <span className="block text-xs font-bold tracking-widest text-gold uppercase">{m.status.replace("_", " ")}</span>
          {m.status === "live" && <Clock from={m.started_at} />}
        </div>
      </div>

      <Notice state={state} />
      {state?.missing && state.missing.length > 0 && <p role="alert" className="m-0 border-2 border-red bg-[#FCE3E7] p-3 font-semibold text-[#8E0E22]">No lineup for {state.missing.join(" and ")} (first match, never picked). Note the players on the touchline.</p>}
      {state?.lateMin && (
        <div className="flex flex-wrap items-center gap-2 border-2 border-gold bg-paper p-3">
          <b>Match started {state.lateMin} min late. Shift later matches?</b>
          <button type="button" className={small} onClick={() => run(() => shiftLater(m.id, state.lateMin!))}>Yes, +{state.lateMin} min</button>
          <button type="button" className={small} onClick={() => setState(undefined)}>No</button>
        </div>
      )}

      {/* flow */}
      <div className="flex flex-wrap gap-2">
        {m.status === "scheduled" && <button type="button" disabled={pending || !home.id || !away.id} onClick={() => run(() => startMatch(m.id))} className={`${big} border-[#1E6B4E] bg-[#1E6B4E] text-paper`}>Start match</button>}
        {m.status === "live" && ko && <button type="button" disabled={pending} onClick={() => run(() => setStatus(m.id, "half_time"))} className={`${big} border-navy bg-paper text-navy`}>Half-time</button>}
        {m.status === "half_time" && <button type="button" disabled={pending} onClick={() => run(() => setStatus(m.id, "live"))} className={`${big} border-[#1E6B4E] bg-[#1E6B4E] text-paper`}>Second half</button>}
        {m.status === "live" && <button type="button" disabled={pending} onClick={() => { if (confirm("Blow the final whistle?")) run(() => setStatus(m.id, "finished")); }} className={`${big} border-red bg-red text-paper`}>End match</button>}
        {m.status === "finished" && <button type="button" disabled={pending || (needPens && (m.pens_home === null || m.pens_home === m.pens_away))} onClick={() => { if (confirm(`Confirm ${home.name} ${m.home_score}–${m.away_score} ${away.name}${m.pens_home !== null ? ` (pens ${m.pens_home}–${m.pens_away})` : ""}?`)) run(() => setStatus(m.id, "confirmed")); }} className={`${big} border-navy bg-navy text-paper`}>Confirm result</button>}
        {m.status === "finished" && <button type="button" disabled={pending} onClick={() => run(() => setStatus(m.id, "live"))} className={`${big} border-navy bg-paper text-navy`}>Back to live</button>}
        {m.status === "confirmed" && <button type="button" disabled={pending} onClick={() => { if (confirm("Re-open this result to correct it? Tables and the bracket update again when you confirm.")) run(() => setStatus(m.id, "finished")); }} className={`${big} border-navy bg-paper text-navy`}>Re-open result</button>}
      </div>

      {needPens && (
        <div className="flex flex-wrap items-end gap-3 border-2 border-red bg-paper p-3">
          <b className="w-full">Drawn knockout: straight to penalties. Enter the shootout score.</b>
          {(["h", "a"] as const).map((k) => (
            <label key={k} className="grid gap-1 text-sm font-semibold">{k === "h" ? home.name : away.name}
              <input type="number" min={0} max={30} value={pens[k]} onChange={(e) => setP({ ...pens, [k]: Number(e.target.value) })} className="min-h-12 w-24 border-2 border-navy bg-paper px-2 text-xl" />
            </label>
          ))}
          <button type="button" disabled={pending} onClick={() => run(() => setPens(m.id, pens.h, pens.a))} className={`${big} border-navy bg-navy text-paper`}>Save shootout</button>
          <span className="w-full text-xs text-muted">Shootout goals never count for the Golden Boot, goal difference or team goals.</span>
        </div>
      )}

      {/* events */}
      {playing && !pick && (
        <div className="grid gap-3 sm:grid-cols-2">
          {(["home", "away"] as const).map((side) => (
            <div key={side} className="grid gap-2 border-2 border-navy bg-paper-2 p-3">
              <b>{side === "home" ? home.name : away.name}</b>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={pending} onClick={() => setPick({ side, kind: "goal" })} className={`${big} col-span-2 border-red bg-red text-paper`}>+ Goal</button>
                <button type="button" disabled={pending} onClick={() => setPick({ side, kind: "own_goal" })} className={`${small}`}>Own goal (for {side === "home" ? home.name : away.name})</button>
                <button type="button" disabled={pending} onClick={() => setPick({ side, kind: "yellow" })} className={`${small} bg-gold`}>🟨 Yellow</button>
                <button type="button" disabled={pending} onClick={() => setPick({ side, kind: "red" })} className={`${small} col-span-2 border-red text-red`}>🟥 Red card</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {pick && <EventPicker m={m} kind={pick.kind} team={pick.side === "home" ? home : away} opp={pick.side === "home" ? away : home} onClose={() => setPick(null)} run={run} />}

      <section aria-labelledby="evH" className="border-2 border-navy bg-paper-2 p-3">
        <h2 id="evH" className="m-0 mb-2 font-display text-2xl font-black">Events</h2>
        {events.length === 0 ? <p className="m-0 text-sm text-muted">Nothing yet.</p> : (
          <ol className="m-0 grid list-none gap-1.5 p-0">
            {events.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-2 border border-[#D9CDB2] bg-paper px-2 py-1.5 text-sm">
                <span className="w-14">{ICON[e.kind]}</span>
                <span className="min-w-0 flex-1"><b>{e.player ?? "Unknown"}</b>{e.assist && <span className="text-muted"> · assist {e.assist}</span>} <span className="text-xs text-muted">({e.team_id === home.id ? home.name : away.name})</span></span>
                {m.status !== "confirmed" && <button type="button" disabled={pending} onClick={() => { if (confirm(`Remove this ${LABEL[e.kind].toLowerCase()}?`)) run(() => removeEvent(e.id)); }} className={small}>Undo</button>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
