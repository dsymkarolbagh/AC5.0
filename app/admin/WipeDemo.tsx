"use client";
import { useActionState } from "react";
import { wipeDemo } from "./actions";
import { Notice, Submit } from "@/components/ui/Form";

export function WipeDemo() {
  const [state, action] = useActionState(wipeDemo, undefined);
  return (
    <form action={action} onSubmit={(e) => { if (!confirm("Delete every DEMO team, player and match? Real data is not touched.")) e.preventDefault(); }}
      className="mb-8 grid gap-3 border-2 border-red bg-[#FCE3E7] p-5">
      <p className="m-0 font-bold text-[#8E0E22]">Demo data is loaded. Remove it before the real registrations start.</p>
      <Notice state={state} />
      <div><Submit pending="Wiping…">Wipe all demo data</Submit></div>
    </form>
  );
}
