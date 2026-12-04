"use client";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { Notice, Submit, inputCls } from "@/components/ui/Form";
import { deletePlayer, savePlayer, submitLineup, uploadDocument, type TeamState } from "./actions";

export type Player = { id: string; full_name: string; jersey_no: number; position: "GK" | "DEF" | "MID" | "FWD"; is_guest: boolean };
const POS: Record<Player["position"], string> = { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" };
const btn = "inline-flex min-h-11 cursor-pointer items-center border-2 border-navy bg-paper px-3 text-sm font-semibold text-navy";

/* ------------------------------------------------------------------ player form (add or edit) */
export function PlayerForm({ player, guestsLeft, onDone }: { player?: Player; guestsLeft: number; onDone?: () => void }) {
  const [state, action] = useActionState(savePlayer, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) { if (!player) ref.current?.reset(); onDone?.(); } }, [state, player, onDone]);
  const k = player?.id ?? "new";
  return (
    <form ref={ref} action={action} className="grid gap-3 border-2 border-navy bg-paper p-4">
      {player && <input type="hidden" name="id" value={player.id} />}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_110px_170px]">
        <label className="grid gap-1 text-[15px] font-semibold">Full name
          <input name="full_name" required minLength={3} maxLength={60} defaultValue={player?.full_name} className={inputCls} autoComplete="off" id={`n-${k}`} />
        </label>
        <label className="grid gap-1 text-[15px] font-semibold">Number
          <input name="jersey_no" type="number" required min={1} max={99} inputMode="numeric" defaultValue={player?.jersey_no} className={inputCls} />
        </label>
        <label className="grid gap-1 text-[15px] font-semibold">Position
          <select name="position" required defaultValue={player?.position ?? ""} className={inputCls}>
            <option value="" disabled>Choose…</option>
            {Object.entries(POS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>
      <label className="flex items-start gap-3 font-medium">
        <input type="checkbox" name="is_guest" defaultChecked={player?.is_guest} disabled={!player?.is_guest && guestsLeft <= 0} className="mt-1 size-5 accent-red" />
        <span>From another parish (guest player). <span className="text-sm text-muted">At most 2 per squad{guestsLeft <= 0 && !player?.is_guest ? " · both guest places used" : ""}.</span></span>
      </label>
      {player && <p className="m-0 text-sm text-muted">Changing the name or guest status sends the player back for checking.</p>}
      <Notice state={state} />
      <div className="flex flex-wrap gap-2">
        <Submit pending="Saving…">{player ? "Save player" : "Add player"}</Submit>
        {onDone && player && <button type="button" className={btn} onClick={onDone}>Cancel</button>}
      </div>
    </form>
  );
}

export function PlayerActions({ player, guestsLeft, locked }: { player: Player; guestsLeft: number; locked: boolean }) {
  const [editing, setEditing] = useState(false);
  const [del, delAction] = useActionState(deletePlayer, undefined);
  if (locked) return null;
  if (editing) return <div className="col-span-full"><PlayerForm player={player} guestsLeft={guestsLeft} onDone={() => setEditing(false)} /></div>;
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={btn} onClick={() => setEditing(true)}>Edit</button>
      <form action={delAction} onSubmit={(e) => { if (!confirm(`Remove ${player.full_name} from the squad?`)) e.preventDefault(); }}>
        <input type="hidden" name="id" value={player.id} />
        <button className={`${btn} border-red text-red`}>Remove</button>
      </form>
      {del?.error && <Notice state={del} />}
    </div>
  );
}

/* ------------------------------------------------------------------ document upload (photo compressed on the phone, PDF as is) */
async function compress(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return file;
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, 1600 / Math.max(im.width, im.height));
    const c = document.createElement("canvas");
    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.8));
    return b ? new File([b], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } finally { URL.revokeObjectURL(url); }
}

export function UploadDoc({ kind, player, label }: { kind: "player_proof" | "declaration"; player?: string; label: string }) {
  const [state, setState] = useState<TeamState>(undefined);
  const [busy, setBusy] = useState(false);
  const id = `up-${kind}-${player ?? "team"}`;
  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    setBusy(true); setState(undefined);
    try {
      const file = await compress(f);
      if (file.size > 4 * 1024 * 1024) { setState({ error: "That file is over 4 MB. Take a photo instead of a scan, or use a smaller PDF." }); return; }   // Vercel refuses uploads over 4.5 MB
      const fd = new FormData();
      fd.set("kind", kind); if (player) fd.set("player", player); fd.set("file", file);
      setState(await uploadDocument(undefined, fd));
    } catch { setState({ error: "Upload failed. Check your connection and try again." }); }
    finally { setBusy(false); }
  }
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className={`${btn} relative w-fit ${busy ? "opacity-60" : ""}`}>
        {busy ? "Uploading…" : label}
        <input id={id} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={busy} onChange={onChange} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
      {state?.error && <Notice state={state} />}
      {state?.ok && <p role="status" className="m-0 text-sm font-semibold text-[#134A35]">{state.ok}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ lineup picker */
export function LineupPicker({ match, players, current, lockISO, opponent }: {
  match: string; players: Player[]; lockISO: string; opponent: string;
  current: { starters: string[]; subs: string[]; gk: string | null };
}) {
  const [state, action] = useActionState(submitLineup, undefined);
  const [starters, setStarters] = useState<string[]>(current.starters);
  const [subs, setSubs] = useState<string[]>(current.subs);
  const [gk, setGk] = useState<string | null>(current.gk);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = new Date(lockISO).getTime() - now;
  const locked = left <= 0;
  const countdown = useMemo(() => {
    if (locked) return "Locked";
    const s = Math.floor(left / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${s % 60}s`;
  }, [left, locked]);

  const toggle = (id: string, role: "starter" | "sub") => {
    if (role === "starter") {
      setSubs((x) => x.filter((y) => y !== id));
      setStarters((x) => (x.includes(id) ? x.filter((y) => y !== id) : x.length < 6 ? [...x, id] : x));
      if (gk === id) setGk(null);
    } else {
      setStarters((x) => x.filter((y) => y !== id));
      if (gk === id) setGk(null);
      setSubs((x) => (x.includes(id) ? x.filter((y) => y !== id) : x.length < 2 ? [...x, id] : x));
    }
  };

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="match" value={match} />
      {starters.map((s) => <input key={s} type="hidden" name="starter" value={s} />)}
      {subs.map((s) => <input key={s} type="hidden" name="sub" value={s} />)}
      {gk && <input type="hidden" name="gk" value={gk} />}
      <p className="m-0 flex flex-wrap items-baseline gap-x-3 text-sm">
        <b className="font-display text-2xl">{starters.length}/6 starters · {subs.length}/2 subs</b>
        <span className="text-muted">v {opponent} · locks in <b className="text-navy" suppressHydrationWarning>{countdown}</b></span>
      </p>
      <fieldset disabled={locked} className="m-0 grid gap-2 border-0 p-0">
        <legend className="sr-only">Pick your lineup</legend>
        {players.map((p) => {
          const st = starters.includes(p.id), sb = subs.includes(p.id);
          return (
            <div key={p.id} className={`flex flex-wrap items-center gap-2 border-2 p-2 ${st ? "border-red bg-[#FCE3E7]" : sb ? "border-navy bg-paper" : "border-[#D9CDB2] bg-paper-2"}`}>
              <b className="w-8 text-center font-display text-xl">{p.jersey_no}</b>
              <span className="min-w-0 flex-1 font-semibold">{p.full_name} <span className="text-xs font-normal text-muted">{POS[p.position]}</span></span>
              <button type="button" aria-pressed={st} onClick={() => toggle(p.id, "starter")} className={`${btn} ${st ? "border-red bg-red text-paper" : ""}`}>Start</button>
              <button type="button" aria-pressed={sb} onClick={() => toggle(p.id, "sub")} className={`${btn} ${sb ? "bg-navy text-paper" : ""}`}>Sub</button>
              <label className={`flex min-h-11 items-center gap-2 px-2 text-sm font-semibold ${st ? "" : "invisible"}`}>
                <input type="radio" name="gk-pick" checked={gk === p.id} onChange={() => setGk(p.id)} className="size-5 accent-red" /> GK
              </label>
            </div>
          );
        })}
      </fieldset>
      <Notice state={state} />
      {!locked && <div><Submit pending="Saving…">Save lineup</Submit></div>}
    </form>
  );
}
