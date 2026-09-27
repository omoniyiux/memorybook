"use client";

import { useActionState, useState } from "react";
import { createBaby } from "@/lib/actions/baby";
import { idleForm } from "@/lib/forms";
import { Field, Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";
import { AvatarPicker } from "@/components/forms/avatar-picker";
import { toDateInputValue, todayAsPlainDate } from "@/lib/dates";

export function NewBabyForm({ className }: { className?: string }) {
  const [state, action] = useActionState(createBaby, idleForm);
  const [showDetails, setShowDetails] = useState(false);

  return (
    <form action={action} className={className} noValidate>
      <div className="flex flex-col gap-6">
        <FormMessage state={state} />

        <AvatarPicker />

        <Field label="Their name" htmlFor="name" error={state.fieldErrors?.name}>
          <Input id="name" name="name" required autoComplete="off" placeholder="Amara" />
        </Field>

        <Field label="Date of birth" htmlFor="birthDate" error={state.fieldErrors?.birthDate}>
          <Input
            id="birthDate"
            name="birthDate"
            type="date"
            required
            max={toDateInputValue(todayAsPlainDate())}
          />
        </Field>

        {!showDetails ? (
          <button
            type="button"
            onClick={() => setShowDetails(true)}
            className="self-start text-sm text-muted underline underline-offset-4 transition-colors hover:text-ink"
          >
            Add birth details
          </button>
        ) : (
          <div className="flex flex-col gap-6 border-t border-line pt-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Time of birth" htmlFor="birthTime" optional>
                <Input id="birthTime" name="birthTime" type="time" />
              </Field>
              <Field label="Where" htmlFor="birthPlace" optional>
                <Input id="birthPlace" name="birthPlace" placeholder="Lagos" autoComplete="off" />
              </Field>
              <Field label="Weight (grams)" htmlFor="birthWeightGrams" optional>
                <Input id="birthWeightGrams" name="birthWeightGrams" type="number" inputMode="numeric" placeholder="3200" />
              </Field>
              <Field label="Length (cm)" htmlFor="birthHeightCm" optional>
                <Input id="birthHeightCm" name="birthHeightCm" type="number" step="0.1" inputMode="decimal" placeholder="49" />
              </Field>
            </div>

            <Field label="A line about them" htmlFor="bio" optional>
              <Textarea id="bio" name="bio" rows={3} className="min-h-24" placeholder="Born on a Monday morning, three weeks early and in a hurry." />
            </Field>
          </div>
        )}

        <SubmitButton className="mt-2 w-full sm:w-auto sm:self-start" pendingLabel="Setting things up…" size="lg">
          Begin their archive
        </SubmitButton>
      </div>
    </form>
  );
}
