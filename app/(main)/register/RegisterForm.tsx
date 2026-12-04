"use client";
import "./register.css";
import { countryCode, toE164 } from "@/lib/phone";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { waLink } from "@/lib/content";
import { submitRegistration, type RegisterResult } from "./actions";

type Slots = { taken: number; cap: number; waiting: number };
type Props = {
  editionId: string | null;
  editionNumber: string;
  matchDay: string;            // "24 Jan 2027"
  matchDayLong: string;        // "24 January 2027"
  initial: Slots;
  upiId: string | null;
  upiQrUrl: string | null;
  contact: { name: string; phone: string; display: string };
};

const MB = 1024 * 1024;
const rules: Record<string, (v: string) => string> = {
  team: (v) => (v.trim().length < 2 ? "Enter your team name." : ""),
  parish: (v) => (v.trim().length < 2 ? "Enter your parish." : ""),
  rep: (v) => (v.trim().length < 2 ? "Enter the representative’s name." : ""),
  cc: (v) => (countryCode(v) ? "" : "Enter the country code, e.g. +91."),
  wa: (v) => (/^\d{6,14}$/.test(v.replace(/\D/g, "").replace(/^0+/, "")) ? "" : "Enter the mobile number without the country code."),
  em: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "" : "Enter a valid email address."),
  utr: (v) => (/^[A-Za-z0-9]{10,22}$/.test(v.trim()) ? "" : "Enter the transaction ID from the payment screen (usually 12 digits)."),
};

function loadImg(file: Blob) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = u;
  });
}
/** Max 1600 px, ~80 % JPEG, as the spec asks for uploads on mobile data. */
async function compress(file: File, max = 1600, q = 0.8) {
  const im = await loadImg(file);
  const k = Math.min(1, max / Math.max(im.width, im.height));
  const c = document.createElement("canvas");
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
  return new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
}

export default function RegisterForm(p: Props) {
  const [slots, setSlots] = useState<Slots>(p.initial);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [formErr, setFormErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<(RegisterResult & { ok: true; team: string; parish: string }) | null>(null);
  const [copied, setCopied] = useState<"" | "ok" | "fail">("");
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLElement>(null);

  // logo (square crop) and payment screenshot
  const [logo, setLogo] = useState<{ blob: Blob; url: string } | null>(null);
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const cropRef = useRef<HTMLCanvasElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const crop = useRef({ src: null as HTMLImageElement | null, zoom: 1, ox: 0, oy: 0, drag: null as null | { x: number; y: number; ox: number; oy: number } });
  const [zoom, setZoom] = useState(1);

  const full = slots.taken >= slots.cap;
  const left = Math.max(0, slots.cap - slots.taken);

  /* ---- live places: any change to teams triggers a recount ---- */
  const recount = useCallback(async () => {
    if (!p.editionId) return;
    const { data } = await supabaseBrowser().from("public_slot_status").select("taken,cap,waiting").eq("edition_id", p.editionId).maybeSingle();
    if (data) setSlots(data);
  }, [p.editionId]);
  useEffect(() => {
    if (!p.editionId) return;
    const sb = supabaseBrowser();
    const ch = sb.channel("slots").on("postgres_changes", { event: "*", schema: "public", table: "teams" }, () => { recount(); }).subscribe();
    const onFocus = () => { if (document.visibilityState === "visible") recount(); };
    document.addEventListener("visibilitychange", onFocus);
    return () => { sb.removeChannel(ch); document.removeEventListener("visibilitychange", onFocus); };
  }, [p.editionId, recount]);

  const setErr = (k: string, msg: string) => setErrs((e) => ({ ...e, [k]: msg }));

  /* ---- crop ---- */
  const drawCrop = useCallback(() => {
    const cc = cropRef.current, s = crop.current;
    if (!cc) return;
    const cx = cc.getContext("2d")!;
    cx.fillStyle = "#fff"; cx.fillRect(0, 0, 512, 512);
    if (!s.src) return;
    const base = 512 / Math.min(s.src.width, s.src.height), k = base * s.zoom, w = s.src.width * k, h = s.src.height * k;
    s.ox = Math.min(0, Math.max(512 - w, s.ox)); s.oy = Math.min(0, Math.max(512 - h, s.oy));
    cx.drawImage(s.src, s.ox, s.oy, w, h);
  }, []);
  useEffect(() => { if (cropOpen) drawCrop(); }, [cropOpen, drawCrop]);
  useEffect(() => {
    if (!cropOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setCropOpen(false); logoInput.current?.focus(); } };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [cropOpen]);

  async function onLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    if (f.size > 2 * MB) return setErr("logo", "That file is over 2 MB. Please pick a smaller one.");
    try { crop.current.src = await loadImg(f); } catch { return setErr("logo", "Could not read that image."); }
    const s = crop.current, k = 512 / Math.min(s.src!.width, s.src!.height);
    s.zoom = 1; setZoom(1); s.ox = (512 - s.src!.width * k) / 2; s.oy = (512 - s.src!.height * k) / 2;
    setCropOpen(true);
  }
  function onZoom(v: number) {
    const s = crop.current, c = 256, pz = s.zoom;
    s.zoom = v; s.ox = c - (c - s.ox) * v / pz; s.oy = c - (c - s.oy) * v / pz;
    setZoom(v); drawCrop();
  }
  function applyCrop() {
    cropRef.current!.toBlob((b) => {
      if (!b) return;
      if (logo) URL.revokeObjectURL(logo.url);
      setLogo({ blob: b, url: URL.createObjectURL(b) });
      setErr("logo", ""); setCropOpen(false); logoInput.current?.focus();
    }, "image/webp", 0.9);
  }

  async function onShot(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) return setErr("shot", "Please upload an image of the payment screen.");
    const b = await compress(f).catch(() => null);
    if (!b) return setErr("shot", "Could not read that image.");
    if (b.size > 2 * MB) return setErr("shot", "Still over 2 MB after compressing. Try a cropped screenshot.");   // logo + screenshot must stay under Vercel's 4.5 MB
    if (shot) URL.revokeObjectURL(shot.url);
    setShot({ blob: b, url: URL.createObjectURL(b) }); setErr("shot", "");
  }

  const blur = (k: string) => (e: React.FocusEvent<HTMLInputElement>) => { if (e.target.value) setErr(k, rules[k](e.target.value)); };

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget, fd = new FormData(form);
    const next: Record<string, string> = {};
    for (const k in rules) { if (full && k === "utr") continue; next[k] = rules[k](String(fd.get(k) ?? "")); }
    if (!next.cc && !next.wa && !toE164(String(fd.get("cc") ?? ""), String(fd.get("wa") ?? ""))) next.wa = "Indian numbers have 10 digits starting with 6, 7, 8 or 9.";
    next.logo = logo ? "" : "Add your team logo.";
    next.shot = !full && !shot ? "Upload the payment screenshot." : "";
    next.ok = fd.get("ok") ? "" : "Please tick to agree.";
    setErrs(next); setFormErr("");
    const first = Object.keys(next).find((k) => next[k]);
    if (first) { (form.querySelector(`#${first}`) as HTMLElement | null)?.focus(); return; }

    fd.delete("ok");
    fd.set("logo", new File([logo!.blob], "logo.webp", { type: logo!.blob.type || "image/webp" }));
    if (full) { fd.delete("utr"); fd.delete("shot"); }
    else fd.set("shot", new File([shot!.blob], "payment.jpg", { type: "image/jpeg" }));

    setBusy(true);
    let r: RegisterResult;
    try { r = await submitRegistration(fd); }
    catch { r = { ok: false, error: "Could not reach the server. Check your connection and try again." }; }
    setBusy(false);
    if (!r.ok) {
      if (r.field) { setErr(r.field, r.error); (form.querySelector(`#${r.field}`) as HTMLElement | null)?.focus(); }
      else setFormErr(r.error);
      if (r.field === "shot") recount();
      return;
    }
    setDone({ ...r, team: String(fd.get("team") ?? "").trim(), parish: String(fd.get("parish") ?? "").trim() });
    recount();
    requestAnimationFrame(() => { doneRef.current?.focus(); doneRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); });
  }

  const first = p.contact.name.split(" ")[0];
  const help = waLink(`Hi ${first}, we just registered for Augustine Championship ${p.editionNumber}`, p.contact.phone);

  return (
    <div className="reg">
      <section className="hero">
        <h1>{full ? "Join the waitlist" : "Register your team"}</h1>
        <p>{slots.cap === 16 ? "Sixteen" : slots.cap} places, first come, first served. Pay the ₹1,000 advance to hold your place; the ₹2,500 balance is paid at the desk on match day.</p>
        <div className="slots" aria-live="polite">
          <div className="row" aria-hidden="true" style={{ "--cap": slots.cap } as React.CSSProperties}>
            {Array.from({ length: slots.cap }, (_, i) => <span key={i} className={`slot${i < slots.taken ? " on" : ""}`} />)}
          </div>
          <div className="lab">
            <span><b>{Math.min(slots.taken, slots.cap)}</b> <span>of {slots.cap} places taken</span></span>
            <small>{left > 0 ? `${left} left` : slots.waiting ? `Waitlist open · ${slots.waiting} waiting` : "Waitlist open"}</small>
          </div>
        </div>
        {full && <div className="closed" role="status">Registration closed: all {slots.cap} places are taken. Join the waitlist below; if a team drops out, the next team in line is invited.</div>}
      </section>

      <div className="body">
        {done ? (
          <section className="done" ref={doneRef} tabIndex={-1} aria-live="polite">
            <h2>{done.kind === "waitlist" ? "You’re on the waitlist" : "Registration received"}</h2>
            <div className="ticket">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {logo && <img src={logo.url} alt="" />}
              <div>
                <div className="no">{done.kind === "waitlist" ? `Waitlist #${done.position}` : `Place #${done.place} of ${done.cap}`}</div>
                <div>{done.team} · {done.parish}</div>
              </div>
            </div>
            {done.kind === "place" ? (
              <ol>
                <li>The organisers check your ₹1,000 payment (usually within a day).</li>
                <li>Your Team Manager username and password arrive on WhatsApp.</li>
                <li>Log in, add your 8 players and upload the documents.</li>
                <li>Bring the ₹2,500 balance to the desk on {p.matchDayLong} before your first match.</li>
              </ol>
            ) : (
              <ol>
                {done.paid && <li>All places filled up just before you submitted. Your payment is noted: the organisers will contact you about it.</li>}
                <li>If a registered team withdraws, the next team on the waitlist gets a WhatsApp message.</li>
                <li>You then pay the ₹1,000 advance to take the place.</li>
              </ol>
            )}
            <a className="wa" href={help} target="_blank" rel="noopener">Questions? WhatsApp {first} · {p.contact.display}</a>
          </section>
        ) : (
          <form ref={formRef} onSubmit={onSubmit} noValidate>
            <div className="hp" aria-hidden="true"><label htmlFor="website">Leave this empty</label><input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" /></div>

            <fieldset>
              <legend>Your team</legend>
              <div className="two">
                <div className={`f${errs.team ? " bad" : ""}`}><label htmlFor="team">Team name</label><input id="team" name="team" type="text" autoComplete="off" maxLength={40} required onBlur={blur("team")} aria-describedby="team-h team-e" /><span className="hintx" id="team-h">Two teams from one parish? Use names like “Karol Bagh A” and “Karol Bagh B”.</span><span className="err" id="team-e">{errs.team}</span></div>
                <div className={`f${errs.parish ? " bad" : ""}`}><label htmlFor="parish">Parish</label><input id="parish" name="parish" type="text" autoComplete="off" maxLength={60} required placeholder="e.g. St. Augustine's, Karol Bagh" onBlur={blur("parish")} aria-describedby="parish-e" /><span className="err" id="parish-e">{errs.parish}</span></div>
              </div>
              <div className="f"><span className="lab2">Team colours</span>
                <div className="colors"><label><input type="color" id="c1" name="c1" defaultValue="#E31837" /> Primary</label><label><input type="color" id="c2" name="c2" defaultValue="#0B192C" /> Secondary</label></div>
              </div>
              <div className={`f${errs.logo ? " bad" : ""}`}><label htmlFor="logo">Team logo</label>
                <div className={`drop${logo ? " has" : ""}`}>
                  <input ref={logoInput} id="logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={onLogo} aria-describedby="logo-h logo-e" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {logo && <img className="thumb" src={logo.url} alt="" />}
                  <span><span className="t">{logo ? "Logo ready · tap to change" : "Choose or drop your logo"}</span><br /><span className="hintx" id="logo-h">PNG, JPG or WebP, up to 2 MB. You’ll crop it to a square.</span></span>
                </div>
                <span className="err" id="logo-e">{errs.logo}</span></div>
            </fieldset>

            <fieldset>
              <legend>Team contact</legend>
              <div className={`f${errs.rep ? " bad" : ""}`}><label htmlFor="rep">Representative’s full name</label><input id="rep" name="rep" type="text" autoComplete="name" maxLength={60} required onBlur={blur("rep")} aria-describedby="rep-e" /><span className="err" id="rep-e">{errs.rep}</span></div>
              <div className="two">
                <div className={`f${errs.wa || errs.cc ? " bad" : ""}`}>
                  <label htmlFor="wa">WhatsApp number (with country code)</label>
                  <div className="phone">
                    <input id="cc" name="cc" type="tel" inputMode="tel" autoComplete="tel-country-code" placeholder="+91" maxLength={5} required aria-label="Country code" onBlur={blur("cc")} aria-describedby="wa-h cc-e" />
                    <input id="wa" name="wa" type="tel" autoComplete="tel-national" inputMode="tel" placeholder="98765 43210" required onBlur={blur("wa")} aria-describedby="wa-h wa-e" />
                  </div>
                  <span className="hintx" id="wa-h">Country code first (+91 for India). Your Team Manager login is sent here.</span>
                  <span className="err" id="cc-e">{errs.cc}</span><span className="err" id="wa-e">{errs.wa}</span>
                </div>
                <div className={`f${errs.em ? " bad" : ""}`}><label htmlFor="em">Email</label><input id="em" name="em" type="email" autoComplete="email" required onBlur={blur("em")} aria-describedby="em-e" /><span className="err" id="em-e">{errs.em}</span></div>
              </div>
            </fieldset>

            {!full && (
              <fieldset>
                <legend>Advance payment</legend>
                <div className="stub">
                  <div className="l"><small>Entry fee per team</small><span className="amt">₹3,500</span><small>₹1,000 now to register · ₹2,500 at the desk on {p.matchDay}</small></div>
                  <div className="r"><div><small>Pay now</small><span className="amt">₹1,000</span></div></div>
                </div>
                <div className="pay">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <div className="qr">{p.upiQrUrl ? <img src={p.upiQrUrl} alt={`UPI QR code${p.upiId ? ` for ${p.upiId}` : ""}`} /> : "UPI QR code goes here before launch"}</div>
                  <div>
                    <ol className="steps">
                      <li>Open GPay, PhonePe or any UPI app and scan the code, or pay to the UPI ID below.</li>
                      <li>Pay exactly <b>₹1,000</b> and add your team name in the note.</li>
                      <li>Take a screenshot of the success screen and upload it here.</li>
                    </ol>
                    <div className="upi">
                      <code>{p.upiId ?? "UPI ID added before launch"}</code>
                      {p.upiId && <button type="button" className="btn2" onClick={() => navigator.clipboard.writeText(p.upiId!).then(() => setCopied("ok"), () => setCopied("fail")).then(() => setTimeout(() => setCopied(""), 1500))}>{copied === "ok" ? "Copied" : copied === "fail" ? "Select & copy" : "Copy"}</button>}
                    </div>
                  </div>
                </div>
                <div className="two" style={{ marginTop: 18 }}>
                  <div className={`f${errs.shot ? " bad" : ""}`}><label htmlFor="shot">Payment screenshot</label>
                    <div className={`drop${shot ? " has" : ""}`}>
                      <input id="shot" type="file" accept="image/*" onChange={onShot} aria-describedby="shot-h shot-e" />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {shot && <img className="thumb" src={shot.url} alt="" />}
                      <span><span className="t">{shot ? "Screenshot ready · tap to change" : "Upload screenshot"}</span><br /><span className="hintx" id="shot-h">Image of the payment success screen.</span></span>
                    </div>
                    <span className="err" id="shot-e">{errs.shot}</span></div>
                  <div className={`f${errs.utr ? " bad" : ""}`}><label htmlFor="utr">UPI transaction ID</label><input id="utr" name="utr" type="text" inputMode="numeric" maxLength={22} placeholder="12-digit UTR / reference" required onBlur={blur("utr")} aria-describedby="utr-h utr-e" /><span className="hintx" id="utr-h">Shown on the payment success screen.</span><span className="err" id="utr-e">{errs.utr}</span></div>
                </div>
              </fieldset>
            )}

            <fieldset>
              <legend>{full ? "Check and join the waitlist" : "Check and submit"}</legend>
              <ul className="rules">
                <li>6-a-side. Squad of up to 8 players, at most 2 from outside your parish.</li>
                <li>After approval you’ll get a Team Manager login to add players, their Christian proof (baptism certificate or parish ID) and get the parish declaration signed online by your parish priest (no printing).</li>
                <li>Your place is confirmed once the organisers verify the ₹1,000 payment.</li>
              </ul>
              <div className={`f${errs.ok ? " bad" : ""}`}><label className="check"><input type="checkbox" id="ok" name="ok" required aria-describedby="ok-e" /> I agree that DSYM Karol Bagh may store our team’s details and documents to run the tournament.</label><span className="err" id="ok-e">{errs.ok}</span></div>
              {formErr && <p className="formerr" role="alert">{formErr}</p>}
              <button className="submit" type="submit" disabled={busy}>{busy ? "Sending…" : full ? "Join waitlist" : "Register team"}</button>
            </fieldset>
          </form>
        )}
      </div>

      {cropOpen && (
        <div className="crop" role="dialog" aria-modal="true" aria-labelledby="cropH">
          <div className="box">
            <h3 id="cropH">Crop your logo</h3>
            <canvas ref={cropRef} width={512} height={512} aria-label="Drag to move the logo"
              onPointerDown={(e) => { const s = crop.current; s.drag = { x: e.clientX, y: e.clientY, ox: s.ox, oy: s.oy }; e.currentTarget.setPointerCapture(e.pointerId); }}
              onPointerMove={(e) => { const s = crop.current; if (!s.drag) return; const r = 512 / e.currentTarget.clientWidth; s.ox = s.drag.ox + (e.clientX - s.drag.x) * r; s.oy = s.drag.oy + (e.clientY - s.drag.y) * r; drawCrop(); }}
              onPointerUp={() => { crop.current.drag = null; }} />
            <label htmlFor="zoom" className="hintx">Zoom</label>
            <input type="range" id="zoom" min={1} max={4} step={0.01} value={zoom} onChange={(e) => onZoom(+e.target.value)} />
            <div className="acts">
              <button type="button" onClick={() => { setCropOpen(false); logoInput.current?.focus(); }}>Cancel</button>
              <button type="button" className="p" onClick={applyCrop} autoFocus>Use this logo</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
