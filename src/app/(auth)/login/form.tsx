"use client";

import { useActionState } from "react";
import { signIn } from "../actions";
import { idleForm } from "@/lib/forms";
import { Field, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

export function SignInForm({ invitation, className }: { invitation?: string; className?: string }) {
  const [state, action] = useActionState(signIn, idleForm);

  return (
    <form action={action} className={className} noValidate>
      <div className="flex flex-col gap-5">
        <FormMessage state={state} />

        {invitation && <input type="hidden" name="invitation" value={invitation} />}

        <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            autoFocus
            aria-invalid={Boolean(state.fieldErrors?.email)}
          />
        </Field>

        <Field label="Password" htmlFor="password" error={state.fieldErrors?.password}>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={Boolean(state.fieldErrors?.password)}
          />
        </Field>

        <SubmitButton className="mt-1 w-full" pendingLabel="Signing in…">
          Sign in
        </SubmitButton>
      </div>
    </form>
  );
}
