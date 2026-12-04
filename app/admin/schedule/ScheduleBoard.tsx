"use client";
import { useMemo, useState, useTransition } from "react";
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Notice } from "@/components/ui/Form";
import { DEFAULTS, checkOrder, feasibility, generate, istAt, type ScheduleOptions } from "@/lib/schedule";
import { clearSchedule, delayFrom, generateSchedule, saveOrder, undoReorder, type SchedState } from "./actions";

export type Row = {
  id: string; code: string; stage: string; slot_no: number; status: string; group: string | null;
  home_team_id: string | null; away_team_id: string | null; home_source: string | null; away_source: string | null;
  home: string | null; away: string | null; scheduled_at: string; kickoff_at: string;
};
const t = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const btn = "inline-flex min-h-11 cursor-pointer items-center justify-center border-2 border-navy px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40";
const BAR = { ok: ["bg-[#1E6B4E]", "On target: finishes by 20:00."], amber: ["bg-gold", "Past the 20:00 target but inside the 21:00 limit."], red: ["bg-red", "Past the 21:00 limit. Try 4-min changeovers (saves ~30 min), a shorter QF break, or an 08:30 start."] } as const;

function Feasibility({ finalKickoff, o }: { finalKickoff: string; o: Pick<ScheduleOptions, "halfTime" | "penBuffer"> }) {
  const f = feasibility(finalKickoff, o);
  // bar spans 09:00 → 22:00 booking end
  const pct = Math.min(100, Math.max(0, ((f.mins - 9 * 60) / (13 * 60)) * 100));
  return (
    <div className="grid gap-1.5" role="status">
      <div className="relative h-5 border-2 border-navy bg-paper">
        <div className={`h-full ${BAR[f.level][0]}`} style={{ width: `${pct}%` }} />
        {[["20:00", 11], ["21:00", 12]].map(([l, h]) => <span key={l} className="absolute top-0 h-full border-l-2 border-dashed border-navy" style={{ left: `${(((h as number) - 9) / 13) * 100}%` }} title={l as string} />)}
      </div>
      <p className="m-0 text-sm"><b>Final whistle ≈ {f.hhmm}</b> · {BAR[f.level][1]} <span className="text-muted">(target 20:00 · limit 21:00 · booking ends 22:00)</span></p>
    </div>
  );
}

/* ------------------------------------------------------------------ generator (no matches yet) */
export function Generator({ dayISO, ready }: { dayISO: string; ready: boolean }) {
  const [o, setO] = useState<ScheduleOptions>(DEFAULTS);
  const [state, setState] = useState<SchedState>(undefined);
  const [pending, start] = useTransition();
  const preview = useMemo(() => {
    const ids = { A: ["a1", "a2", "a3", "a4"], B: ["b1", "b2", "b3", "b4"], C: ["c1", "c2", "c3", "c4"], D: ["d1", "d2", "d3", "d4"] };
    try { return generate(ids, dayISO, o); } catch { return null; }
  }, [o, dayISO]);
  const num = (k: keyof ScheduleOptions, label: string) => (
    <label className="grid gap-1 text-sm font-semibold">{label}
      <input type="number" min={0} max={60} value={o[k] as number} onChange={(e) => setO({ ...o, [k]: Number(e.target.value) })} className="min-h-11 border-2 border-navy bg-paper px-2" />
    </label>
  );
  const q = preview?.find((m) => m.code === "QF1"), f = preview?.find((m) => m.code === "F");
  return (
    <div className="grid gap-4 border-2 border-navy bg-paper-2 p-5 shadow-print">
      <h2 className="m-0 font-display text-3xl font-black">Generate the schedule</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <label className="grid gap-1 text-sm font-semibold">First kick-off
          <input type="time" value={o.firstKickoff} onChange={(e) => setO({ ...o, firstKickoff: e.target.value })} className="min-h-11 border-2 border-navy bg-paper px-2" />
        </label>
        {num("changeover", "Changeover (min)")}{num("halfTime", "KO half-time")}{num("penBuffer", "Penalty buffer")}{num("breakQF", "Break before QFs")}{num("breakFinal", "Break before final")}
      </div>
      {preview && q && f && <>
        <p className="m-0 text-sm">Groups {t(preview[0].scheduled_at)}–{t(preview[23].scheduled_at)} · QFs from {t(q.scheduled_at)} · Final {t(f.scheduled_at)}</p>
        <Feasibility finalKickoff={f.scheduled_at} o={o} />
      </>}
      <Notice state={state} />
      <div><button type="button" disabled={!ready || pending} className={`${btn} bg-red text-paper`} onClick={() => start(async () => setState(await generateSchedule(o)))}>{pending ? "Generating…" : "Generate 31 matches"}</button>
        {!ready && <span className="ml-3 text-sm text-muted">Make the draw first.</span>}</div>
      <p className="m-0 text-xs text-muted">Day: {new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "full" }).format(new Date(istAt(dayISO, "12:00")))}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ schedule list */
function Item({ r, i, canMove, canDelay, total, onMove, onSwap, onDelay, changed }: {
  r: Row; i: number; canMove: boolean; canDelay: boolean; total: number; changed: boolean;
  onMove: (to: number) => void; onSwap: (to: number) => void; onDelay: (min: number) => void;
}) {
  const locked = r.status !== "scheduled";
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: r.id, disabled: !canMove || locked });
  const delayed = r.kickoff_at !== r.scheduled_at;
  const [menu, setMenu] = useState<"" | "move" | "swap" | "delay">("");
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`grid gap-2 border-2 bg-paper p-2 sm:grid-cols-[44px_70px_minmax(0,1fr)_auto] sm:items-center ${isDragging ? "z-10 border-red shadow-print" : changed ? "border-gold" : "border-[#D9CDB2]"}`}>
      <span className="flex items-center gap-1">
        {canMove && !locked && <button type="button" {...attributes} {...listeners} aria-label={`Drag ${r.code}`} className="min-h-11 min-w-8 cursor-grab touch-none text-xl text-muted">⠿</button>}
        <b className="font-display text-xl">{i + 1}</b>
      </span>
      <span className="text-sm">
        {delayed && <s className="block text-xs text-muted">{t(r.scheduled_at)}</s>}
        <b className={delayed ? "text-red" : ""}>{t(r.kickoff_at)}</b>
      </span>
      <span className="min-w-0 text-sm">
        <span className="mr-2 inline-block min-w-12 bg-navy px-1.5 text-center text-xs font-bold text-paper">{r.code}{r.group ? ` · ${r.group}` : ""}</span>
        <b>{r.home ?? r.home_source ?? "TBC"}</b> v <b>{r.away ?? r.away_source ?? "TBC"}</b>
        {locked && <span className="ml-2 text-xs font-bold uppercase text-red">{r.status.replace("_", " ")}</span>}
      </span>
      <span className="flex flex-wrap gap-1">
        {canMove && !locked && <>
          <button type="button" className={btn} disabled={i === 0} onClick={() => onMove(i - 1)} aria-label={`Move ${r.code} up`}>▲</button>
          <button type="button" className={btn} disabled={i === total - 1} onClick={() => onMove(i + 1)} aria-label={`Move ${r.code} down`}>▼</button>
          <button type="button" className={btn} onClick={() => setMenu(menu === "move" ? "" : "move")}>Move to…</button>
          <button type="button" className={btn} onClick={() => setMenu(menu === "swap" ? "" : "swap")}>Swap…</button>
        </>}
        {canDelay && r.status === "scheduled" && <button type="button" className={btn} onClick={() => setMenu(menu === "delay" ? "" : "delay")}>Delay…</button>}
      </span>
      {menu && (
        <div className="flex flex-wrap items-center gap-2 border-t border-[#D9CDB2] pt-2 sm:col-span-4">
          {menu === "delay" ? <>
            <span className="text-sm">From this match onward:</span>
            {[5, 10, 15, 30].map((m) => <button key={m} type="button" className={btn} onClick={() => { setMenu(""); onDelay(m); }}>+{m}</button>)}
            <button type="button" className={btn} onClick={() => { const v = Number(prompt("Delay in minutes (negative brings forward):", "20")); if (v) { setMenu(""); onDelay(v); } }}>Custom</button>
            {delayed && <button type="button" className={btn} onClick={() => { setMenu(""); onDelay(-5); }}>Bring forward 5</button>}
          </> : (
            <label className="flex items-center gap-2 text-sm">{menu === "move" ? "Move to slot #" : "Swap with match #"}
              <select autoFocus defaultValue="" className="min-h-11 border-2 border-navy bg-paper px-2" onChange={(e) => { const v = Number(e.target.value); if (v) { (menu === "move" ? onMove : onSwap)(v - 1); setMenu(""); } }}>
                <option value="">—</option>{Array.from({ length: total }, (_, k) => k + 1).filter((k) => k !== i + 1).map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </label>
          )}
        </div>
      )}
    </li>
  );
}

export function ScheduleBoard({ rows, canMove, canDelay, canUndo }: { rows: Row[]; canMove: boolean; canDelay: boolean; canUndo: boolean }) {
  const [order, setOrder] = useState(rows);
  const [base, setBase] = useState(rows);
  const [state, setState] = useState<SchedState>(undefined);
  const [pending, start] = useTransition();
  if (base !== rows) { setBase(rows); setOrder(rows); }  // server data changed (saved, delayed, live update)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const dirty = order.some((r, i) => r.id !== rows[i]?.id);
  const check = useMemo(() => checkOrder(order), [order]);
  // played matches can't move: moving others must not change their slot
  const lockedMoved = order.some((r, i) => r.status !== "scheduled" && rows[i]?.id !== r.id);

  const move = (from: number, to: number) => setOrder((o) => arrayMove(o, from, to));
  const swap = (a: number, b: number) => setOrder((o) => { if (o[b].status !== "scheduled") return o; const n = [...o]; [n[a], n[b]] = [n[b], n[a]]; return n; });
  const onDragEnd = (e: DragEndEvent) => { if (e.over && e.active.id !== e.over.id) move(order.findIndex((r) => r.id === e.active.id), order.findIndex((r) => r.id === e.over!.id)); };
  const run = (fn: () => Promise<SchedState>) => start(async () => setState(await fn()));
  const final = order.find((r) => r.code === "F");

  return (
    <div className="grid gap-4">
      {final && <Feasibility finalKickoff={final.kickoff_at} o={DEFAULTS} />}
      {canMove && (
        <div className="sticky top-0 z-20 flex flex-wrap items-center gap-2 border-2 border-navy bg-paper-2 p-2">
          <button type="button" className={`${btn} bg-red text-paper`} disabled={!dirty || check.errors.length > 0 || lockedMoved || pending}
            onClick={() => run(() => saveOrder(order.map((r) => r.id)))}>{pending ? "Saving…" : "Save new order"}</button>
          <button type="button" className={`${btn} bg-paper`} disabled={!dirty} onClick={() => setOrder(rows)}>Reset</button>
          <button type="button" className={`${btn} bg-paper`} disabled={dirty || !canUndo || pending} onClick={() => { if (confirm("Undo the last saved reorder?")) run(undoReorder); }}>Undo last reorder</button>
          <button type="button" className={`${btn} ml-auto border-red bg-paper text-red`} disabled={pending} onClick={() => { if (confirm("Delete all 31 matches? Only possible before any match is played.")) run(clearSchedule); }}>Clear schedule</button>
          {dirty && <span className="w-full text-sm">Preview: times stay with the slots, so moved matches take their new slot’s time.</span>}
          {dirty && [...check.errors, ...(lockedMoved ? ["A live or finished match would change slot."] : [])].map((e) => <span key={e} className="w-full text-sm font-bold text-red">✕ {e}</span>)}
          {dirty && check.warnings.map((w) => <span key={w} className="w-full text-sm font-semibold text-[#8a6100]">⚠ {w}</span>)}
        </div>
      )}
      <Notice state={state} />
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={order.map((r) => r.id)} strategy={verticalListSortingStrategy}>
          <ol className="m-0 grid list-none gap-1.5 p-0">
            {order.map((r, i) => (
              <Item key={r.id} r={{ ...r, scheduled_at: rows[i].scheduled_at, kickoff_at: rows[i].kickoff_at }} i={i} total={order.length}
                canMove={canMove} canDelay={canDelay} changed={rows[i].id !== r.id}
                onMove={(to) => move(i, to)} onSwap={(to) => swap(i, to)} onDelay={(m) => run(() => delayFrom(r.id, m))} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
}
