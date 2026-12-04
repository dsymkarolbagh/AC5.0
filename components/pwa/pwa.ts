"use client";
/** Shared phone-app helpers: the saved install prompt, and what kind of browser this is. */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

export function startPwa() {
  if (typeof window === "undefined" || (window as { __acPwa?: boolean }).__acPwa) return;
  (window as { __acPwa?: boolean }).__acPwa = true;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as InstallEvent; emit(); });
  window.addEventListener("appinstalled", () => { deferred = null; emit(); });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
}

export const onPwaChange = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const canPrompt = () => !!deferred;
export async function promptInstall() {
  if (!deferred) return false;
  await deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null; emit();
  return outcome === "accepted";
}

export type Platform = "installed" | "ios" | "inapp" | "android" | "other";
export function platform(): Platform {
  const ua = navigator.userAgent;
  if (window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return "installed";
  if (/Instagram|FBAN|FBAV|FB_IAB|Line\/|WhatsApp|Snapchat|; wv\)/i.test(ua)) return "inapp";
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";   // iPads report a Mac browser
  return "other";
}
