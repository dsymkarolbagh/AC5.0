"use client";
import { useEffect, useState } from "react";
import { removePushSubscription, savePushSubscription } from "@/lib/push-actions";
import { platform, startPwa } from "./pwa";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
function keyBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type State = "loading" | "unsupported" | "ios-install" | "inapp" | "denied" | "off" | "on" | "busy";

/**
 * "Turn on alerts" for this phone. Team managers get their team's messages (you're next, kick-off soon,
 * lineup and payment reminders); fans get public updates.
 */
export function PushToggle({ title, onText, offText }: { title: string; onText: string; offText: string }) {
  const [s, setS] = useState<State>("loading");
  const [err, setErr] = useState("");
  useEffect(() => {
    (async () => {
      const p = platform();
      if (p === "inapp") return setS("inapp");
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !KEY) return setS(p === "ios" ? "ios-install" : "unsupported");
      if (Notification.permission === "denied") return setS("denied");
      startPwa();
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) { await savePushSubscription(sub.toJSON() as never); setS("on"); } else setS("off");   // re-save keeps the team link current
    })().catch(() => setS("unsupported"));
  }, []);

  async function turnOn() {
    setS("busy"); setErr("");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setS("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) }));
      const r = await savePushSubscription(sub.toJSON() as never);
      if (!r.ok) throw new Error();
      setS("on");
    } catch { setErr("Couldn't turn alerts on. Check your connection and try again."); setS("off"); }
  }
  async function turnOff() {
    setS("busy");
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) { await removePushSubscription(sub.endpoint); await sub.unsubscribe(); }
    setS("off");
  }

  const btn = "min-h-11 cursor-pointer border-2 border-navy px-4 text-sm font-bold";
  return (
    <section aria-label={title} className="border-2 border-navy bg-paper-2 p-4 shadow-print">
      <div className="flex flex-wrap items-center gap-3">
        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center bg-red text-xl text-paper">🔔</span>
        <div className="min-w-0 flex-1">
          <b className="block text-navy">{title}</b>
          <p className="m-0 text-sm text-muted">
            {s === "on" ? onText
              : s === "ios-install" ? "On iPhone, first add this site to your Home Screen (Share → Add to Home Screen), open it from there, then turn alerts on."
              : s === "inapp" ? "Open this page in Chrome or Safari (menu → Open in browser) to turn alerts on."
              : s === "denied" ? "Notifications are blocked for this site. Allow them in your browser's site settings, then reload."
              : s === "unsupported" ? "This browser can't show notifications. Try Chrome on Android, or the installed app on iPhone."
              : offText}
          </p>
          {err && <p role="alert" className="m-0 mt-1 text-sm font-semibold text-red">{err}</p>}
        </div>
        {(s === "off" || s === "busy") && <button type="button" onClick={turnOn} disabled={s === "busy"} className={`${btn} bg-red text-paper`}>{s === "busy" ? "Turning on…" : "Turn on alerts"}</button>}
        {s === "on" && <button type="button" onClick={turnOff} className={`${btn} bg-paper text-navy`}>Turn off</button>}
      </div>
    </section>
  );
}
