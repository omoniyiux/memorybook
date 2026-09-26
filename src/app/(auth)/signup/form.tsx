"use client";

import { useActionState } from "react";
import { signUp } from "../actions";
import { idleForm } from "@/lib/forms";
import { Field, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

export function SignUpForm({
  invitation,
  email,
  className,
}: {
  invitation?: string;
  email?: string;
  className?: string;
}) {
  const [state, action] = useActionState(signUp, idleForm);

  return (
    <form action={action} className={className} noValidate>
      <div className="flex flex-col gap-5">
        <FormMessage state={state} />

        {invitation && <input type="hidden" name="invitation" value={invitation} />}

        <Field label="Your name" htmlFor="name" error={state.fieldErrors?.name}>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            required
            autoFocus
            placeholder="Chidinma Adeyemi"
            aria-invalid={Boolean(state.fieldErrors?.name)}
          />
        </Field>

        <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            defaultValue={email}
            readOnly={Boolean(invitation && email)}
            aria-invalid={Boolean(state.fieldErrors?.email)}
          />
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          hint="At least 10 characters."
          error={state.fieldErrors?.password}
        >
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            aria-invalid={Boolean(state.fieldErrors?.password)}
          />
        </Field>

        <SubmitButton className="mt-1 w-full" pendingLabel="Creating your account…">
          Create account
        </SubmitButton>
      </div>
    </form>
  );
}
