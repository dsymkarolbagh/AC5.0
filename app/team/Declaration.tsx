"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Notice, Submit, inputCls } from "@/components/ui/Form";
import { countryCode, toE164 } from "@/lib/phone";
import { removeDeclaration, signDeclaration } from "./actions";

export type DeclPlayer = { id: string; full_name: string; jersey_no: number; position: string; is_guest: boolean };
const POS: Record<string, string> = { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" };
const when = () => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date());

export const statement = (priest: string, parish: string, team: string) =>
  `I, ${priest || "________"}, Parish Priest of ${parish}, confirm that the players listed below, who will play for ${team} in Augustine Championship 5.0 on 24 January 2027, are members of our parish community, except those marked as guests (at most 2).`;

/* ------------------------------------------------------------------ signature pad */
function SignaturePad({ onChange }: { onChange: (c: HTMLCanvasElement | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false), strokes = useRef(0);
  useEffect(() => {
    const c = ref.current!, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = c.getBoundingClientRect();
    c.width = r.width * dpr; c.height = r.height * dpr;
    const g = c.getContext("2d")!;
    g.scale(dpr, dpr); g.lineWidth = 2.4; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#0B192C";
  }, []);
  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
  return (
    <div className="grid gap-2">
      <canvas ref={ref} aria-label="Signature pad: the parish priest signs here with a finger or mouse" role="img"
        className="h-44 w-full cursor-crosshair touch-none border-2 border-dashed border-navy bg-[#FFFDF6]"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; const [x, y] = pos(e); const g = e.currentTarget.getContext("2d")!; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.1, y + 0.1); g.stroke(); }}
        onPointerMove={(e) => { if (!drawing.current) return; const [x, y] = pos(e); const g = e.currentTarget.getContext("2d")!; g.lineTo(x, y); g.stroke(); }}
        onPointerUp={(e) => { if (!drawing.current) return; drawing.current = false; strokes.current += 1; onChange(strokes.current >= 1 ? e.currentTarget : null); }}
        onPointerCancel={() => { drawing.current = false; }} />
      <div className="flex items-center justify-between text-xs text-muted">
        <span>Parish priest signs above.</span>
        <button type="button" className="min-h-11 cursor-pointer border-2 border-navy bg-paper px-3 text-sm font-semibold text-navy"
          onClick={() => { const c = ref.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); strokes.current = 0; onChange(null); }}>Clear</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the page that is saved (A4-ish PNG) */
async function renderPage(o: { team: string; parish: string; priest: string; phone: string; players: DeclPlayer[]; sig: HTMLCanvasElement }) {
  await document.fonts?.ready;
  const W = 1240, H = 1754, M = 100;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#FFFFFF"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#0B192C"; g.fillRect(0, 0, W, 150);
  g.fillStyle = "#F5C542"; g.fillRect(0, 150, W, 10);
  g.fillStyle = "#F2E8D2"; g.font = "900 56px 'Big Shoulders Display', sans-serif"; g.fillText("AUGUSTINE CHAMPIONSHIP 5.0", M, 92);
  g.font = "600 26px Outfit, sans-serif"; g.fillText("Parish declaration · DSYM Karol Bagh", M, 130);
  let y = 240;
  g.fillStyle = "#0B192C";
  const line = (label: string, v: string) => { g.font = "600 24px Outfit, sans-serif"; g.fillStyle = "#5B6577"; g.fillText(label, M, y); g.font = "700 32px Outfit, sans-serif"; g.fillStyle = "#0B192C"; g.fillText(v, M + 220, y); y += 52; };
  line("Team", o.team); line("Parish", o.parish);
  y += 20;
  g.font = "400 30px Outfit, sans-serif";
  const words = statement(o.priest, o.parish, o.team).split(" ");
  let cur = "";
  for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (g.measureText(t).width > W - 2 * M) { g.fillText(cur, M, y); y += 44; cur = w; } else cur = t; }
  if (cur) { g.fillText(cur, M, y); y += 44; }
  y += 30;
  g.font = "700 24px Outfit, sans-serif"; g.fillStyle = "#5B6577";
  g.fillText("NO.", M, y); g.fillText("PLAYER", M + 110, y); g.fillText("POSITION", M + 700, y); g.fillText("NOTE", M + 920, y);
  y += 14; g.fillRect(M, y, W - 2 * M, 3); y += 44;
  g.fillStyle = "#0B192C";
  for (const p of o.players) {
    g.font = "800 30px 'Big Shoulders Display', sans-serif"; g.fillStyle = "#E31837"; g.fillText(String(p.jersey_no), M, y);
    g.fillStyle = "#0B192C"; g.font = "500 28px Outfit, sans-serif"; g.fillText(p.full_name, M + 110, y);
    g.fillText(POS[p.position] ?? p.position, M + 700, y); if (p.is_guest) g.fillText("Guest", M + 920, y);
    y += 50;
  }
  y = Math.max(y + 40, 1300);
  g.drawImage(o.sig, M, y, 520, 520 * (o.sig.height / o.sig.width));
  y += 520 * (o.sig.height / o.sig.width) + 10;
  g.fillRect(M, y, 520, 3); y += 40;
  g.font = "700 30px Outfit, sans-serif"; g.fillText(o.priest, M, y); y += 40;
  g.font = "400 26px Outfit, sans-serif"; g.fillStyle = "#5B6577";
  g.fillText(`Parish Priest, ${o.parish}`, M, y); y += 36;
  g.fillText(`Phone ${o.phone}`, M, y); y += 36;
  g.fillText(`Signed digitally on ${when()} (IST)`, M, y);
  return new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("render"))), "image/png"));
}

/* ------------------------------------------------------------------ form */
export function DeclarationForm({ team, parish, players, again }: { team: string; parish: string; players: DeclPlayer[]; again?: boolean }) {
  const [state, action, pending] = useActionState(signDeclaration, undefined);
  const [open, setOpen] = useState(!again);
  const [priest, setPriest] = useState("");
  const [sig, setSig] = useState<HTMLCanvasElement | null>(null);
  const [err, setErr] = useState("");
  if (state?.ok) return <Notice state={state} />;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 w-fit cursor-pointer items-center border-2 border-navy bg-paper px-3 text-sm font-semibold text-navy">Sign again</button>;
  if (players.length < 6) return <p className="m-0 text-sm font-semibold text-red">Add at least 6 players first: the priest signs for your squad.</p>;

  async function submit(fd: FormData) {
    setErr("");
    const phone = toE164(String(fd.get("cc") ?? ""), String(fd.get("phone") ?? ""));
    if (String(fd.get("priest") ?? "").trim().length < 3) return setErr("Enter the parish priest's full name.");
    if (!countryCode(String(fd.get("cc") ?? ""))) return setErr("Enter the country code of the priest's phone, e.g. +91.");
    if (!phone) return setErr("Enter the priest's mobile number (Indian numbers: 10 digits).");
    if (!sig) return setErr("The parish priest must sign in the box.");
    if (!fd.get("ok")) return setErr("Tick the box to confirm.");
    const page = await renderPage({ team, parish, priest: String(fd.get("priest")).trim(), phone, players, sig });
    fd.set("page", new File([page], "declaration.png", { type: "image/png" }));
    fd.delete("ok");
    startTransition(() => action(fd));
  }

  return (
    <form action={submit} className="grid gap-4 border-2 border-navy bg-paper p-4">
      <p className="m-0 border-l-4 border-gold bg-paper-2 p-3 text-[15px]">{statement(priest.trim(), parish, team)}</p>
      <ul className="m-0 grid list-none gap-1 p-0 text-sm">
        {players.map((p) => <li key={p.id}><b className="mr-2 text-red">{p.jersey_no}</b>{p.full_name} <span className="text-muted">· {POS[p.position] ?? p.position}{p.is_guest ? " · guest" : ""}</span></li>)}
      </ul>
      <label className="grid gap-1 text-[15px] font-semibold">Parish priest&apos;s full name
        <input name="priest" required minLength={3} maxLength={80} className={inputCls} value={priest} onChange={(e) => setPriest(e.target.value)} placeholder="Fr. …" autoComplete="off" />
      </label>
      <div className="grid gap-1">
        <span className="text-[15px] font-semibold">Parish priest&apos;s phone (with country code)</span>
        <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
          <input name="cc" required maxLength={5} placeholder="+91" inputMode="tel" aria-label="Country code" className={inputCls} />
          <input name="phone" required type="tel" inputMode="tel" placeholder="98765 43210" aria-label="Priest's mobile number" className={inputCls} />
        </div>
        <span className="text-sm text-muted">The organisers may call to confirm.</span>
      </div>
      <SignaturePad onChange={setSig} />
      <label className="flex items-start gap-2 text-sm font-semibold"><input type="checkbox" name="ok" className="mt-0.5 size-5 accent-red" /> I am the parish priest named above and I confirm this declaration.</label>
      {err && <p role="alert" className="m-0 border-2 border-red bg-[#FCE3E7] p-3 font-semibold text-[#8E0E22]">{err}</p>}
      <Notice state={state} />
      <div><Submit pending="Saving…">{pending ? "Saving…" : "Sign and send declaration"}</Submit></div>
    </form>
  );
}


/** Removes the declaration so the priest can sign again from scratch. */
export function RemoveDeclaration() {
  const [state, action, pending] = useActionState(removeDeclaration, undefined);
  return (
    <form action={action} onSubmit={(e) => { if (!confirm("Remove the parish declaration? The priest will need to sign again.")) e.preventDefault(); }} className="grid gap-1">
      <button type="submit" disabled={pending} className="inline-flex min-h-11 w-fit cursor-pointer items-center border-2 border-red bg-paper px-3 text-sm font-semibold text-red disabled:opacity-60">{pending ? "Removing…" : "Remove declaration"}</button>
      {state?.error && <span role="alert" className="text-xs font-semibold text-red">{state.error}</span>}
    </form>
  );
}
