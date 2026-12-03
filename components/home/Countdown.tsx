"use client";
import { useSyncExternalStore } from "react";

// one-second clock; the snapshot only changes once per tick
let tick = Math.floor(Date.now() / 1000) * 1000;
const subscribe = (cb: () => void) => {
  tick = Math.floor(Date.now() / 1000) * 1000;
  const id = setInterval(() => { tick = Math.floor(Date.now() / 1000) * 1000; cb(); }, 1000);
  return () => clearInterval(id);
};
const getNow = () => tick;

const pad = (n: number) => String(n).padStart(2, "0");

/** Countdown to kick-off, as printed scoreboard digits. */
export function Countdown({ targetISO }: { targetISO: string }) {
  const target = new Date(targetISO).getTime();
  const now = useSyncExternalStore(subscribe, getNow, () => null);

  const left = now == null ? null : Math.max(0, target - now);
  const parts = left == null ? null : {
    days: Math.floor(left / 864e5),
    hrs: Math.floor(left / 36e5) % 24,
    min: Math.floor(left / 6e4) % 60,
    sec: Math.floor(left / 1e3) % 60,
  };
  const cells: [string, string][] = parts
    ? [[String(parts.days), "Days"], [pad(parts.hrs), "Hours"], [pad(parts.min), "Min"], [pad(parts.sec), "Sec"]]
    : [["--", "Days"], ["--", "Hours"], ["--", "Min"], ["--", "Sec"]];

  if (left === 0)
    return <p className="font-display text-5xl font-black text-gold">It&apos;s match day.</p>;

  return (
    <div role="timer" aria-label={parts ? `${parts.days} days, ${parts.hrs} hours and ${parts.min} minutes to kick-off` : "Countdown to kick-off"}>
      <div className="flex flex-wrap gap-3 sm:gap-5" aria-hidden="true">
        {cells.map(([v, l]) => (
          <div key={l} className="flex flex-col items-center gap-2">
            <span className="digit">{v}</span>
            <span className="text-xs font-semibold tracking-[.12em] text-navy uppercase">{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
