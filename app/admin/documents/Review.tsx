"use client";
import { useActionState, useState } from "react";
import { Notice, inputCls } from "@/components/ui/Form";
import { reviewDoc } from "./actions";

const btn = "inline-flex min-h-11 cursor-pointer items-center border-2 px-3 text-sm font-semibold";

export function Review({ doc }: { doc: string }) {
  const [state, action, pending] = useActionState(reviewDoc, undefined);
  const [rejecting, setRejecting] = useState(false);
  if (state?.ok) return <p role="status" className="m-0 text-sm font-semibold text-[#134A35]">{state.ok}</p>;
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="doc" value={doc} />
      {rejecting ? (
        <>
          <input name="reason" required minLength={3} placeholder="Why? e.g. name doesn’t match, photo unreadable" aria-label="Reason for rejecting" className={inputCls} autoFocus />
          <div className="flex flex-wrap gap-2">
            <button name="decision" value="reject" disabled={pending} className={`${btn} border-red bg-red text-paper`}>Reject</button>
            <button type="button" onClick={() => setRejecting(false)} className={`${btn} border-navy bg-paper text-navy`}>Cancel</button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button name="decision" value="verify" disabled={pending} className={`${btn} border-[#1E6B4E] bg-[#1E6B4E] text-paper`}>Verify</button>
          <button type="button" onClick={() => setRejecting(true)} className={`${btn} border-red bg-paper text-red`}>Reject…</button>
        </div>
      )}
      {state?.error && <Notice state={state} />}
    </form>
  );
}
