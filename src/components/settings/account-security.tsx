"use client";

import { useActionState, useState } from "react";
import { changeEmail, changePassword, closeAccount, signOutEverywhere } from "@/lib/actions/account";
import { idleForm } from "@/lib/forms";
import { Field, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

/**
 * The things an account needs and didn't have: a way to change the password,
 * a way to change the address, a way to turn off a session left signed in on
 * a laptop that isn't yours any more, and a way out.
 *
 * Each one is folded away until asked for. Settings is not a control panel —
 * most visits here are to find a child's page, not to change a password.
 */
export function AccountSecurity({ email, className }: { email: string; className?: string }) {
  const [open, setOpen] = useState<"password" | "email" | "close" | null>(null);

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Toggle active={open === "password"} onClick={() => setOpen(open === "password" ? null : "password")}>
          Change password
        </Toggle>
        <Toggle active={open === "email"} onClick={() => setOpen(open === "email" ? null : "email")}>
          Change email
        </Toggle>
        <form action={signOutEverywhere}>
          <button
            type="submit"
            className="text-sm text-muted underline underline-offset-4 transition-colors hover:text-ink"
          >
            Sign out everywhere
          </button>
        </form>
      </div>

      {open === "password" && <PasswordForm />}
      {open === "email" && <EmailForm email={email} />}

      <div className="mt-8 border-t border-line pt-6">
        <Toggle active={open === "close"} onClick={() => setOpen(open === "close" ? null : "close")}>
          Close my account
        </Toggle>
        {open === "close" && <CloseForm />}
      </div>
    </div>
  );
}

function Toggle({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={active}
      className="text-sm text-muted underline underline-offset-4 transition-colors hover:text-ink"
    >
      {children}
    </button>
  );
}

function PasswordForm() {
  const [state, action] = useActionState(changePassword, idleForm);

  return (
    <form action={action} noValidate className="mt-6 flex max-w-sm flex-col gap-5 animate-fade">
      <FormMessage state={state} />

      <Field label="Current password" htmlFor="currentPassword" error={state.fieldErrors?.currentPassword}>
        <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
      </Field>

      <Field
        label="New password"
        htmlFor="newPassword"
        hint="At least 10 characters. A short sentence is easier to remember than a jumble."
        error={state.fieldErrors?.newPassword}
      >
        <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required />
      </Field>

      <p className="caption">Changing it signs out every other device.</p>

      <div>
        <SubmitButton size="sm" pendingLabel="Changing…">
          Change password
        </SubmitButton>
      </div>
    </form>
  );
}

function EmailForm({ email }: { email: string }) {
  const [state, action] = useActionState(changeEmail, idleForm);

  return (
    <form action={action} noValidate className="mt-6 flex max-w-sm flex-col gap-5 animate-fade">
      <FormMessage state={state} />

      <Field label="New email" htmlFor="email" error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" defaultValue={email} required />
      </Field>

      <Field label="Your password" htmlFor="password" error={state.fieldErrors?.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>

      <div>
        <SubmitButton size="sm" pendingLabel="Saving…">
          Change email
        </SubmitButton>
      </div>
    </form>
  );
}

function CloseForm() {
  const [state, action] = useActionState(closeAccount, idleForm);

  return (
    <form action={action} noValidate className="mt-6 flex max-w-md flex-col gap-5 animate-fade">
      <FormMessage state={state} />

      <p className="text-[0.9375rem] leading-relaxed text-muted">
        Your memories, photographs and letters stay in the archive, and your name stays on the ones you kept.
        That&rsquo;s what an archive is for. What ends is signing in. If you own an archive, make someone else an
        owner first.
      </p>

      <Field label="Your password" htmlFor="close-password" error={state.fieldErrors?.password}>
        <Input id="close-password" name="password" type="password" autoComplete="current-password" required />
      </Field>

      <Field label="Type “close my account”" htmlFor="confirm" error={state.fieldErrors?.confirm}>
        <Input id="confirm" name="confirm" autoComplete="off" required />
      </Field>

      <div>
        <SubmitButton variant="danger" size="sm" pendingLabel="Closing…">
          Close my account
        </SubmitButton>
      </div>
    </form>
  );
}
