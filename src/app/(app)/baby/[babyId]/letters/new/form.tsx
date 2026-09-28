"use client";

import { useActionState, useState } from "react";
import { createLetter } from "@/lib/actions/letter";
import { idleForm } from "@/lib/forms";
import { Field, Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

export function LetterForm({
  babyId,
  babyName,
  today,
  eighteenthBirthday,
}: {
  babyId: string;
  babyName: string;
  today: string;
  eighteenthBirthday: string;
}) {
  const [state, action] = useActionState(createLetter, idleForm);
  const [sealed, setSealed] = useState(false);

  return (
    <form action={action} noValidate>
      <input type="hidden" name="babyId" value={babyId} />

      <div className="flex flex-col gap-8">
        <header className="animate-rise">
          <p className="marker">To {babyName}</p>
          <h1 className="display-md mt-2">Write a letter</h1>
        </header>

        <FormMessage state={state} />

        <Field label="Title" htmlFor="title" error={state.fieldErrors?.title}>
          <Input
            id="title"
            name="title"
            required
            autoFocus
            autoComplete="off"
            placeholder={`To ${babyName}, on your first day`}
          />
        </Field>

        <Field label="The letter" htmlFor="body" error={state.fieldErrors?.body}>
          <Textarea
            id="body"
            name="body"
            rows={14}
            required
            placeholder={`To ${babyName},\n\n`}
            className="prose-memory min-h-80 rounded-[var(--radius-md)] px-4 py-4"
          />
        </Field>

        <Field label="Written on" htmlFor="writtenOn" error={state.fieldErrors?.writtenOn} className="max-w-xs">
          <Input id="writtenOn" name="writtenOn" type="date" required max={today} defaultValue={today} />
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
              <span className="text-sm font-medium">Seal this letter until a future date</span>
              <span className="caption mt-0.5 block">
                Nobody but you will be able to read it until then, not even the rest of the family.
              </span>
            </span>
          </label>

          {sealed && (
            <div className="mt-5 animate-fade">
              <Field
                label="Opens on"
                htmlFor="unlockOn"
                hint={`${babyName}'s eighteenth birthday is ${eighteenthBirthday}.`}
                error={state.fieldErrors?.unlockOn}
                className="max-w-xs"
              >
                <Input id="unlockOn" name="unlockOn" type="date" defaultValue={eighteenthBirthday} />
              </Field>
            </div>
          )}
        </div>

        <div>
          <SubmitButton size="lg" pendingLabel="Keeping it…">
            Keep this letter
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}
