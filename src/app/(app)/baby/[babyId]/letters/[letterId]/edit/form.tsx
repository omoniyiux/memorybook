"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { deleteLetter, updateLetter } from "@/lib/actions/letter";
import { idleForm } from "@/lib/forms";
import { Field, Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

export function EditLetterForm({
  letterId,
  babyId,
  babyName,
  today,
  defaultTitle,
  defaultBody,
  defaultWrittenOn,
  defaultUnlockOn,
}: {
  letterId: string;
  babyId: string;
  babyName: string;
  today: string;
  defaultTitle: string;
  defaultBody: string;
  defaultWrittenOn: string;
  defaultUnlockOn: string;
}) {
  const [state, action] = useActionState(updateLetter, idleForm);
  const [sealed, setSealed] = useState(Boolean(defaultUnlockOn));

  return (
    <div className="flex flex-col gap-8">
      <form action={action} noValidate>
        <input type="hidden" name="letterId" value={letterId} />

        <div className="flex flex-col gap-8">
          <header className="mt-10 animate-rise">
            <p className="marker">To {babyName}</p>
            <h1 className="display-md mt-2">Edit this letter</h1>
          </header>

          <FormMessage state={state} />

          <Field label="Title" htmlFor="title" error={state.fieldErrors?.title}>
            <Input id="title" name="title" required autoComplete="off" defaultValue={defaultTitle} />
          </Field>

          <Field label="The letter" htmlFor="body" error={state.fieldErrors?.body}>
            <Textarea
              id="body"
              name="body"
              rows={14}
              required
              defaultValue={defaultBody}
              className="prose-memory min-h-80 rounded-[var(--radius-md)] px-4 py-4"
            />
          </Field>

          <Field label="Written on" htmlFor="writtenOn" error={state.fieldErrors?.writtenOn} className="max-w-xs">
            <Input
              id="writtenOn"
              name="writtenOn"
              type="date"
              required
              max={today}
              defaultValue={defaultWrittenOn}
            />
          </Field>

          <div className="border-t border-line pt-6">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={sealed}
                onChange={(event) => setSealed(event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#181716]"
              />
              <span>
                <span className="text-sm font-medium">Sealed until a future date</span>
                <span className="caption mt-0.5 block">
                  Unticking this opens the letter to the rest of the family straight away.
                </span>
              </span>
            </label>

            {sealed && (
              <div className="mt-5 animate-fade">
                <Field label="Opens on" htmlFor="unlockOn" error={state.fieldErrors?.unlockOn} className="max-w-xs">
                  <Input id="unlockOn" name="unlockOn" type="date" defaultValue={defaultUnlockOn} />
                </Field>
              </div>
            )}
          </div>

          <div className="flex items-center gap-4">
            <SubmitButton size="lg" pendingLabel="Saving…">
              Save changes
            </SubmitButton>
            <Link
              href={`/baby/${babyId}/letters/${letterId}`}
              className="text-sm text-muted underline underline-offset-4 hover:text-ink"
            >
              Cancel
            </Link>
          </div>
        </div>
      </form>

      <RemoveLetter letterId={letterId} />
    </div>
  );
}

function RemoveLetter({ letterId }: { letterId: string }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <section className="border-t border-line pt-8">
      {confirming ? (
        <form action={deleteLetter} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="letterId" value={letterId} />
          <p className="text-sm text-muted">Put this letter away? The words are kept, and it can come back.</p>
          <SubmitButton variant="danger" size="sm" pendingLabel="Removing…">
            Yes, remove it
          </SubmitButton>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="text-sm text-muted underline underline-offset-4 hover:text-ink"
          >
            Keep it
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="text-sm text-muted underline underline-offset-4 transition-colors hover:text-ink"
        >
          Remove this letter
        </button>
      )}
    </section>
  );
}
