"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { balanceReceived, setRefreshments, undoBalance, type DeskState } from "./actions";

const big = "inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center border-2 border-navy px-3 text-sm font-bold disabled:cursor-wait disabled:opacity-60";
const small = "inline-flex min-h-11 cursor-pointer items-center border-2 border-navy bg-paper px-3 text-xs font-semibold text-navy disabled:opacity-60";

function Btn({ children, className, name, value }: { children: React.ReactNode; className: string; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" name={name} value={value} disabled={pending} className={className}>{pending ? "…" : children}</button>;
}
const Err = ({ s }: { s: DeskState }) => (s?.error ? <p role="alert" className="m-0 mt-1 text-xs font-semibold text-[#8E0E22]">{s.error}</p> : null);

export function BalanceButtons({ team, name, paid, method, canPay }: { team: string; name: string; paid: boolean; method: string | null; canPay: boolean }) {
  const [s1, pay] = useActionState(balanceReceived, undefined);
  const [s2, undo] = useActionState(undoBalance, undefined);
  if (paid) return (
    <form action={undo} onSubmit={(e) => { if (!confirm(`Undo the balance payment for ${name}?`)) e.preventDefault(); }} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="team" value={team} />
      <span className="font-bold text-[#1E6B4E]">✓ Paid{method ? ` (${method === "cash" ? "cash" : "UPI"})` : ""}</span>
      <Btn className={small}>Undo</Btn><Err s={s2} />
    </form>
  );
  if (!canPay) return <span className="text-sm font-semibold text-red">Advance not verified</span>;
  return (
    <form action={pay} onSubmit={(e) => { if (!confirm(`₹2,500 balance received from ${name}?`)) e.preventDefault(); }}>
      <input type="hidden" name="team" value={team} />
      <div className="flex gap-2">
        <Btn name="method" value="cash" className={`${big} bg-gold text-navy`}>Cash received</Btn>
        <Btn name="method" value="upi" className={`${big} bg-paper text-navy`}>UPI received</Btn>
      </div>
      <Err s={s1} />
    </form>
  );
}

export function RefreshmentsButton({ team, at }: { team: string; at: string | null }) {
  const [s, action] = useActionState(setRefreshments, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="team" value={team} />
      <input type="hidden" name="on" value={String(!at)} />
      {at ? (
        <span className="flex flex-wrap items-center gap-2"><span className="font-bold text-[#1E6B4E]">✓ Collected {at}</span><Btn className={small}>Undo</Btn></span>
      ) : (
        <Btn className={`${big} w-full bg-navy text-paper`}>Refreshments collected</Btn>
      )}
      <Err s={s} />
    </form>
  );
}
