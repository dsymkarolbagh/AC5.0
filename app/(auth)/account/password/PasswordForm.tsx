"use client";
import { useActionState } from "react";
import { changePassword } from "../../actions";
import { Field, inputCls, Notice, Submit } from "@/components/ui/Form";

export function PasswordForm() {
  const [state, action] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="grid gap-5">
      <Field label="New password" htmlFor="password" hint="At least 10 characters.">
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required className={inputCls} />
      </Field>
      <Field label="Type it again" htmlFor="again">
        <input id="again" name="again" type="password" autoComplete="new-password" minLength={10} required className={inputCls} />
      </Field>
      <Notice state={state} />
      <Submit pending="Saving…">Save password</Submit>
    </form>
  );
}
