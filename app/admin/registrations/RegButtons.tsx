"use client";
import { useActionState, useState } from "react";
import { Notice, Submit, inputCls } from "@/components/ui/Form";
import { promote, rejectAdvance, removeTeam, resendLogin, verifyAdvance, type RegState } from "./actions";

const btn = "inline-flex min-h-11 cursor-pointer items-center border-2 border-navy bg-paper px-3 text-sm font-semibold text-navy no-underline";

function Result({ state }: { state: RegState }) {
  const [copied, setCopied] = useState(false);
  if (!state) return null;
  return (
    <div className="grid gap-2">
      <Notice state={state} />
      {state.login && (
        <div className="grid gap-2 border-2 border-navy bg-paper p-3">
          <span className="text-sm text-muted">Username</span>
          <code className="font-bold text-navy">{state.login.login}</code>
          <span className="text-sm text-muted">Password (shown once)</span>
          <code className="text-base font-bold break-all text-navy">{state.login.password}</code>
          <div className="flex flex-wrap gap-2">
            <a className="inline-flex min-h-11 items-center bg-[#1E6B4E] px-3 text-sm font-bold text-paper no-underline" href={state.login.whatsapp} target="_blank" rel="noopener">Send via WhatsApp</a>
            {state.login.email && <a className={btn} href={state.login.email}>Send via email</a>}
            <button type="button" className={btn} onClick={() => navigator.clipboard.writeText(`Username: ${state.login!.login}\nPassword: ${state.login!.password}`).then(() => setCopied(true))}>{copied ? "Copied" : "Copy"}</button>
          </div>
        </div>
      )}
      {state.wa && <a className="inline-flex min-h-11 w-fit items-center bg-[#1E6B4E] px-3 text-sm font-bold text-paper no-underline" href={state.wa.href} target="_blank" rel="noopener">{state.wa.label}</a>}
    </div>
  );
}

export function VerifyButton({ team, name, again }: { team: string; name: string; again?: boolean }) {
  const [state, action] = useActionState(verifyAdvance, undefined);
  if (state?.ok) return <Result state={state} />;
  return (
    <form action={action} className="grid gap-2" onSubmit={(e) => { if (!confirm(`Confirm the ₹1,000 advance for ${name} is in your account? This issues their Team Manager login.`)) e.preventDefault(); }}>
      <input type="hidden" name="team" value={team} />
      <Submit pending="Verifying…">{again ? "Verify now & issue login" : "Verify advance & issue login"}</Submit>
      <Result state={state} />
    </form>
  );
}

/** Sends the login again on WhatsApp (makes a new password, since passwords are never stored). */
export function ResendLogin({ team, name }: { team: string; name: string }) {
  const [state, action] = useActionState(resendLogin, undefined);
  if (state?.ok) return <Result state={state} />;
  return (
    <form action={action} className="grid gap-2" onSubmit={(e) => { if (!confirm(`Send ${name} its login on WhatsApp? This makes a new password; the old one stops working.`)) e.preventDefault(); }}>
      <input type="hidden" name="team" value={team} />
      <button type="submit" className="inline-flex min-h-11 cursor-pointer items-center bg-[#1E6B4E] px-3 text-sm font-bold text-paper">Send login on WhatsApp</button>
      <Result state={state} />
    </form>
  );
}

export function RejectPayment({ team }: { team: string }) {
  const [state, action] = useActionState(rejectAdvance, undefined);
  const [open, setOpen] = useState(false);
  if (state?.ok) return <Result state={state} />;
  if (!open) return <button type="button" className={btn} onClick={() => setOpen(true)}>Payment not received…</button>;
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="team" value={team} />
      <label className="text-sm font-semibold" htmlFor={`rr-${team}`}>Reason (the team sees it)</label>
      <input id={`rr-${team}`} name="reason" required minLength={3} className={inputCls} placeholder="e.g. no payment with this transaction ID" />
      <div className="flex flex-wrap gap-2"><Submit tone="navy" pending="Saving…">Mark not received</Submit><button type="button" className={btn} onClick={() => setOpen(false)}>Cancel</button></div>
      <Result state={state} />
    </form>
  );
}

export function RemoveTeam({ team, name }: { team: string; name: string }) {
  const [state, action] = useActionState(removeTeam, undefined);
  const [open, setOpen] = useState(false);
  if (state?.ok) return <Result state={state} />;
  if (!open) return <button type="button" className={`${btn} border-red text-red`} onClick={() => setOpen(true)}>Withdraw / reject…</button>;
  return (
    <form action={action} className="grid gap-2" onSubmit={(e) => { if (!confirm(`Remove ${name} from the tournament? Their place is freed and their manager login is deleted.`)) e.preventDefault(); }}>
      <input type="hidden" name="team" value={team} />
      <select name="kind" className={inputCls} defaultValue="withdrawn" aria-label="Withdraw or reject">
        <option value="withdrawn">Withdrawn (the team dropped out)</option>
        <option value="rejected">Rejected (by the organisers)</option>
      </select>
      <label className="text-sm font-semibold" htmlFor={`wr-${team}`}>Reason</label>
      <input id={`wr-${team}`} name="reason" required minLength={3} className={inputCls} />
      <div className="flex flex-wrap gap-2"><Submit pending="Removing…">Remove team</Submit><button type="button" className={btn} onClick={() => setOpen(false)}>Cancel</button></div>
      <Result state={state} />
    </form>
  );
}

export function PromoteButton({ wait, name, disabled }: { wait: string; name: string; disabled: boolean }) {
  const [state, action] = useActionState(promote, undefined);
  if (state?.ok) return <Result state={state} />;
  if (disabled) return <span className="text-sm text-muted">Promote when a place is free</span>;
  return (
    <form action={action} className="grid gap-2" onSubmit={(e) => { if (!confirm(`Give the free place to ${name}?`)) e.preventDefault(); }}>
      <input type="hidden" name="wait" value={wait} />
      <Submit pending="Promoting…">Give them the place</Submit>
      <Result state={state} />
    </form>
  );
}
