"use client";
import { useFormStatus } from "react-dom";

export const inputCls =
  "block w-full min-h-12 border-2 border-navy bg-paper-2 px-3 text-base text-navy placeholder:text-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-red";

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="text-[15px] font-semibold text-navy">{label}</label>
      {children}
      {hint && <span className="text-sm text-muted">{hint}</span>}
    </div>
  );
}

export function Submit({ children, pending: pendingLabel = "Working…", tone = "red" }: { children: React.ReactNode; pending?: string; tone?: "red" | "navy" }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}
      className={`inline-flex min-h-12 cursor-pointer items-center justify-center border-2 border-navy px-6 font-bold text-paper shadow-print transition-transform active:translate-x-0.5 active:translate-y-0.5 disabled:cursor-wait disabled:opacity-70 ${tone === "red" ? "bg-red" : "bg-navy"}`}>
      {pending ? pendingLabel : children}
    </button>
  );
}

export function Notice({ state }: { state?: { error?: string; ok?: string } }) {
  if (!state?.error && !state?.ok) return null;
  return (
    <p role={state.error ? "alert" : "status"} className={`m-0 border-2 p-3 font-semibold ${state.error ? "border-red bg-[#FCE3E7] text-[#8E0E22]" : "border-[#1E6B4E] bg-[#E2F1E8] text-[#134A35]"}`}>
      {state.error ?? state.ok}
    </p>
  );
}
