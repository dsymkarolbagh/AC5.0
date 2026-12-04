"use client";
import { useActionState } from "react";
import { Field, Notice, Submit, inputCls } from "@/components/ui/Form";
import { editNotice } from "./actions";

/** Edit form for a sent notification, opened from its card. */
export function EditNotice({ n }: { n: { id: string; title: string; body: string; audience: string; expires_local: string } }) {
  const [state, action] = useActionState(editNotice, undefined);
  return (
    <details className="mt-2">
      <summary className="inline-flex min-h-11 cursor-pointer items-center border-2 border-navy bg-paper px-3 text-sm font-semibold text-navy">Edit</summary>
      <form action={action} className="mt-3 grid gap-3">
        <input type="hidden" name="id" value={n.id} />
        <Notice state={state} />
        <Field label="Title" htmlFor={`t-${n.id}`}><input id={`t-${n.id}`} name="title" required maxLength={120} defaultValue={n.title} className={inputCls} /></Field>
        <Field label="Message" htmlFor={`b-${n.id}`}><textarea id={`b-${n.id}`} name="body" required maxLength={5000} rows={8} defaultValue={n.body} className={`${inputCls} py-2`} /></Field>
        {n.audience === "public" && (
          <Field label="Hide after (optional, IST)" htmlFor={`e-${n.id}`}><input id={`e-${n.id}`} name="expires" type="datetime-local" defaultValue={n.expires_local} className={inputCls} /></Field>
        )}
        <div><Submit pending="Saving…">Save changes</Submit></div>
      </form>
    </details>
  );
}
