"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { canPrompt, onPwaChange, platform, promptInstall, startPwa, type Platform } from "./pwa";

const HIDE_KEY = "ac-install-hidden-until";
const usePrompt = () => useSyncExternalStore(onPwaChange, canPrompt, () => false);
const noop = () => () => {};
/** The kind of browser; null while rendering on the server. */
const usePlatform = () => useSyncExternalStore<Platform | null>(noop, platform, () => null);

/** Steps shown when the browser can't open its own install prompt. */
function Steps({ p }: { p: Platform }) {
  if (p === "ios") return <ol className="m-0 grid gap-1 pl-5 text-sm"><li>Tap the <b>Share</b> button <span aria-hidden="true">(□↑)</span> in Safari.</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>;
  if (p === "inapp") return <p className="m-0 text-sm">This page is open inside another app. Tap <b>⋮</b> or <b>…</b> and choose <b>Open in Chrome</b> (or <b>Open in Safari</b> on iPhone), then install from there.</p>;
  return <ol className="m-0 grid gap-1 pl-5 text-sm"><li>Open the browser menu <b>⋮</b>.</li><li>Choose <b>Install app</b> or <b>Add to Home screen</b>. If you only see <b>Open in Chrome</b>, tap that first.</li></ol>;
}

/** Starts the service worker and the install prompt listener. Mounted once in the root layout. */
export function PwaBoot() {
  useEffect(() => startPwa(), []);
  return null;
}

/** "Install app" button with a fallback panel of steps. Hidden once the app is installed. */
export function InstallButton({ className = "", label = "Install app" }: { className?: string; label?: string }) {
  const p = usePlatform();
  const can = usePrompt();
  const [open, setOpen] = useState(false);
  if (!p || p === "installed") return null;
  return (
    <span className="relative inline-block">
      <button type="button" className={className} aria-expanded={can ? undefined : open}
        onClick={async () => { if (can) await promptInstall(); else setOpen((o) => !o); }}>{label}</button>
      {open && !can && (
        <span role="dialog" aria-label="How to install" className="absolute bottom-full left-0 z-50 mb-2 block w-72 border-2 border-paper bg-navy p-3 text-left text-paper shadow-[4px_4px_0_var(--red)]">
          <b className="mb-1 block font-display text-xl uppercase">Install AC 5.0</b>
          <Steps p={p} />
          <button type="button" onClick={() => setOpen(false)} className="mt-2 min-h-11 cursor-pointer border-2 border-paper bg-transparent px-3 text-sm font-semibold text-paper">Got it</button>
        </span>
      )}
    </span>
  );
}

/** A slim bar on phones inviting people to install the app. Closing it hides it for a week. */
export function InstallBar() {
  const p = usePlatform();
  const can = usePrompt();
  const path = usePathname();
  const [show, setShow] = useState(false);
  const [steps, setSteps] = useState(false);
  useEffect(() => {
    if (!p || p === "installed" || p === "other") return;
    if (Number(localStorage.getItem(HIDE_KEY) ?? 0) > Date.now()) return;
    const t = setTimeout(() => setShow(true), 2500);
    return () => clearTimeout(t);
  }, [p]);
  if (!show || !p || ["/admin", "/login", "/account"].some((x) => path.startsWith(x))) return null;
  const close = () => { localStorage.setItem(HIDE_KEY, String(Date.now() + 7 * 864e5)); setShow(false); };
  const onTeam = path.startsWith("/team");
  return (
    <div role="region" aria-label="Install the app" className={`fixed inset-x-2 z-40 border-2 border-navy bg-gold p-3 text-navy shadow-[4px_4px_0_var(--navy)] md:hidden ${onTeam ? "bottom-2" : "bottom-[calc(64px+env(safe-area-inset-bottom))]"}`}>
      <div className="flex items-center gap-3">
        <Image src="/icons/icon-192.png" alt="" width={40} height={40} className="shrink-0" />
        <p className="m-0 flex-1 text-sm leading-tight"><b className="block">Get the AC 5.0 app</b>Live scores and match alerts on your home screen.</p>
        {can
          ? <button type="button" onClick={async () => { if (await promptInstall()) setShow(false); }} className="min-h-11 shrink-0 cursor-pointer border-2 border-navy bg-navy px-3 text-sm font-bold text-paper">Install</button>
          : <button type="button" onClick={() => setSteps((s) => !s)} aria-expanded={steps} className="min-h-11 shrink-0 cursor-pointer border-2 border-navy bg-navy px-3 text-sm font-bold text-paper">How?</button>}
        <button type="button" onClick={close} aria-label="Close" className="min-h-11 min-w-11 shrink-0 cursor-pointer border-0 bg-transparent text-xl font-bold text-navy">×</button>
      </div>
      {steps && !can && <div className="mt-2 border-t-2 border-navy pt-2"><Steps p={p} /></div>}
    </div>
  );
}
