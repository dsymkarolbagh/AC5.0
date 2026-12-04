"use client";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { signIn } from "../actions";
import { Field, inputCls, Notice, Submit } from "@/components/ui/Form";

export function LoginForm() {
  const [state, action] = useActionState(signIn, undefined);
  const next = useSearchParams().get("next") ?? "";
  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="next" value={next} />
      <Field label="Email or team login" hint="Team managers: use the login you were sent, e.g. team-karol-bagh-a." htmlFor="email">
        <input id="email" name="email" type="text" inputMode="email" autoCapitalize="none" spellCheck={false} autoComplete="username" required className={inputCls} />
      </Field>
      <Field label="Password" htmlFor="password">
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputCls} />
      </Field>
      <Notice state={state} />
      <Submit pending="Signing in…">Sign in</Submit>
      <p className="m-0 text-sm text-muted">Forgot your password? Team managers: ask the Form Admin. Organisers: ask the Super Admin.</p>
    </form>
  );
}
