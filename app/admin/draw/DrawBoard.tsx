"use client";
import { useState, useTransition } from "react";
import { Notice } from "@/components/ui/Form";
import { saveDraw, saveToss, type DrawState } from "./actions";

type Team = { id: string; name: string; parish: string; logo_url: string | null; group: string | null };
const G = ["A", "B", "C", "D"] as const;
const btn = "inline-flex min-h-11 cursor-pointer items-center border-2 border-navy px-4 font-semibold";
const norm = (p: string) => p.toLowerCase().replace(/[^a-z]/g, "");

/** Random draw: 4 per group, teams from the same parish kept apart when possible. */
function randomDraw(teams: Team[]): { assign: Record<string, string>; clash: boolean } {
  for (let attempt = 0; attempt < 500; attempt++) {
    const order = [...teams].sort(() => Math.random() - 0.5);
    const groups: Record<string, Team[]> = { A: [], B: [], C: [], D: [] };
    let ok = true;
    for (const t of order) {
      const open = G.filter((g) => groups[g].length < 4);
      const fine = open.filter((g) => !groups[g].some((x) => norm(x.parish) === norm(t.parish)));
      const pick = (fine.length ? fine : open).sort((a, b) => groups[a].length - groups[b].length)[0];
      if (!fine.length) ok = false;
      groups[pick].push(t);
    }
    if (ok || attempt === 499) return { assign: Object.fromEntries(G.flatMap((g) => groups[g].map((t) => [t.id, g]))), clash: !ok };
  }
  return { assign: {}, clash: true };
}

export function DrawBoard({ teams, locked }: { teams: Team[]; locked: boolean }) {
  const [assign, setAssign] = useState<Record<string, string>>(() => Object.fromEntries(teams.filter((t) => t.group).map((t) => [t.id, t.group!])));
  const [revealed, setRevealed] = useState<number>(Infinity);
  const [state, setState] = useState<DrawState>(undefined);
  const [pending, start] = useTransition();
  const count = (g: string) => Object.values(assign).filter((x) => x === g).length;
  const clashes = G.filter((g) => {
    const ps = teams.filter((t) => assign[t.id] === g).map((t) => norm(t.parish));
    return new Set(ps).size < ps.length;
  });
  const complete = teams.length === 16 && G.every((g) => count(g) === 4);

  function animate() {
    const r = randomDraw(teams);
    setAssign(r.assign); setState(r.clash ? { error: "Couldn't keep every parish apart; check the groups marked below." } : undefined);
    const order = Object.keys(r.assign);
    setRevealed(0);
    order.forEach((_, i) => setTimeout(() => setRevealed(i + 1), 220 * (i + 1)));
  }
  const revealOrder = Object.keys(assign);
  const shown = (id: string) => revealed === Infinity || revealOrder.indexOf(id) < revealed;

  if (teams.length < 16)
    return <p className="border-2 border-dashed border-muted bg-paper-2 p-5 text-muted">{teams.length} of 16 teams have a verified advance. The draw opens when all 16 do.</p>;

  return (
    <div className="grid gap-5">
      {!locked && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`${btn} bg-red text-paper`} onClick={animate}>Random draw</button>
          <button type="button" className={`${btn} bg-paper text-navy`} onClick={() => { setAssign({}); setState(undefined); }}>Clear</button>
          <button type="button" disabled={!complete || pending} className={`${btn} bg-navy text-paper disabled:opacity-50`}
            onClick={() => { if (clashes.length && !confirm(`Groups ${clashes.join(", ")} have two teams from the same parish. Save anyway?`)) return; start(async () => setState(await saveDraw(assign))); }}>
            {pending ? "Saving…" : "Save draw"}
          </button>
        </div>
      )}
      {locked && <p className="m-0 border-2 border-navy bg-paper p-3 text-sm">The schedule exists, so the draw is locked. Clear the schedule first to change groups.</p>}
      <Notice state={state} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {G.map((g) => (
          <section key={g} aria-labelledby={`g-${g}`} className={`border-2 bg-paper-2 p-3 shadow-print ${clashes.includes(g) ? "border-red" : "border-navy"}`}>
            <h2 id={`g-${g}`} className="m-0 mb-2 font-display text-3xl font-black">Group {g} <span className="text-base text-muted">{count(g)}/4</span></h2>
            <ul className="m-0 grid min-h-[176px] list-none content-start gap-1.5 p-0">
              {teams.filter((t) => assign[t.id] === g && shown(t.id)).map((t) => (
                <li key={t.id} className="flex items-center gap-2 border border-[#D9CDB2] bg-paper px-2 py-1.5 text-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {t.logo_url ? <img src={t.logo_url} alt="" width={24} height={24} className="size-6 object-cover" /> : <span className="size-6 bg-navy" />}
                  <span className="min-w-0 flex-1"><b>{t.name}</b> <span className="text-xs text-muted">{t.parish}</span></span>
                </li>
              ))}
            </ul>
            {clashes.includes(g) && <p className="m-0 mt-2 text-xs font-bold text-red">Two teams from the same parish</p>}
          </section>
        ))}
      </div>
      {!locked && (
        <details className="border-2 border-navy bg-paper-2 p-3">
          <summary className="min-h-11 cursor-pointer font-semibold">Place teams by hand</summary>
          <ul className="m-0 mt-2 grid list-none gap-2 p-0 sm:grid-cols-2">
            {teams.map((t) => (
              <li key={t.id} className="flex items-center gap-2">
                <label htmlFor={`a-${t.id}`} className="min-w-0 flex-1 text-sm"><b>{t.name}</b> <span className="text-muted">{t.parish}</span></label>
                <select id={`a-${t.id}`} value={assign[t.id] ?? ""} onChange={(e) => { const v = e.target.value; setRevealed(Infinity); setAssign((a) => { const n = { ...a }; if (v) n[t.id] = v; else delete n[t.id]; return n; }); }}
                  className="min-h-11 border-2 border-navy bg-paper px-2">
                  <option value="">—</option>{G.map((g) => <option key={g} value={g} disabled={assign[t.id] !== g && count(g) >= 4}>{g}</option>)}
                </select>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="sr-only" aria-live="polite">{revealed !== Infinity && revealed < 16 ? `Drawing team ${revealed + 1}` : ""}</p>
    </div>
  );
}

/** Teams level on everything incl. head-to-head: the Super Admin enters the coin toss result. */
export function TossForm({ groupId, group, teams }: { groupId: string; group: string; teams: { id: string; name: string }[] }) {
  const [order, setOrder] = useState(teams.map((t) => t.id));
  const [state, setState] = useState<DrawState>(undefined);
  const [pending, start] = useTransition();
  const name = new Map(teams.map((t) => [t.id, t.name]));
  const move = (i: number, d: number) => setOrder((o) => { const n = [...o]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  return (
    <div className="grid gap-2 border-2 border-gold bg-paper p-3">
      <b>Group {group}: still level after head-to-head. Who won the coin toss?</b>
      <ol className="m-0 grid gap-1 pl-5">
        {order.map((id, i) => (
          <li key={id} className="flex items-center gap-2">
            <span className="flex-1">{name.get(id)}</span>
            <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="min-h-11 min-w-11 border-2 border-navy disabled:opacity-30" aria-label={`Move ${name.get(id)} up`}>▲</button>
            <button type="button" disabled={i === order.length - 1} onClick={() => move(i, 1)} className="min-h-11 min-w-11 border-2 border-navy disabled:opacity-30" aria-label={`Move ${name.get(id)} down`}>▼</button>
          </li>
        ))}
      </ol>
      <div><button type="button" disabled={pending} onClick={() => start(async () => setState(await saveToss(groupId, order)))} className={`${btn} bg-navy text-paper`}>{pending ? "Saving…" : "Save coin toss"}</button></div>
      <Notice state={state} />
    </div>
  );
}
