"use client";
import { useActionState, useState } from "react";
import { addStaff, resetPassword, type ActionState } from "../actions";
import { Field, inputCls, Notice, Submit } from "@/components/ui/Form";

function Secret({ state }: { state: ActionState }) {
  const [copied, setCopied] = useState(false);
  if (!state?.secret) return null;
  const text = `Login: ${state.secret.login}\nPassword: ${state.secret.password}`;
  return (
    <div className="mt-2 grid gap-2 border-2 border-navy bg-paper p-3">
      <code className="text-base font-bold break-all text-navy">{state.secret.password}</code>
      <button type="button" className="min-h-11 cursor-pointer border-2 border-navy bg-transparent px-3 text-sm font-semibold"
        onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}>{copied ? "Copied" : "Copy login + password"}</button>
    </div>
  );
}

export function ResetButton({ id, login }: { id: string; login: string }) {
  const [state, action] = useActionState(resetPassword, undefined);
  return (
    <form action={action} onSubmit={(e) => { if (!confirm(`Give ${login} a new password? Their current one stops working.`)) e.preventDefault(); }} className="grid min-w-[220px] gap-2">
      <input type="hidden" name="id" value={id} /><input type="hidden" name="login" value={login} />
      {!state?.secret && <Submit tone="navy" pending="Resetting…">Reset password</Submit>}
      {state?.error && <Notice state={state} />}
      <Secret state={state} />
    </form>
  );
}

export function AddStaffForm() {
  const [state, action] = useActionState(addStaff, undefined);
  return (
    <form action={action} className="grid max-w-[520px] gap-4 border-2 border-navy bg-paper-2 p-5 shadow-print">
      <Field label="Login email" htmlFor="email" hint="Made-up is fine, e.g. score2@ac.com. No email is sent.">
        <input id="email" name="email" type="email" required className={inputCls} />
      </Field>
      <Field label="Role" htmlFor="role">
        <select id="role" name="role" required className={inputCls} defaultValue="score_admin">
          <option value="score_admin">Score Admin</option>
          <option value="form_admin">Form Admin</option>
          <option value="super_admin">Super Admin</option>
        </select>
      </Field>
      <Notice state={state} />
      <Secret state={state} />
      <div><Submit pending="Adding…">Add admin</Submit></div>
    </form>
  );
}
