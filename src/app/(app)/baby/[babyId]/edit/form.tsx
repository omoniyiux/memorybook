"use client";

import { useActionState } from "react";
import Link from "next/link";
import { updateBaby } from "@/lib/actions/baby";
import { idleForm } from "@/lib/forms";
import { Field, Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";
import { AvatarPicker } from "@/components/forms/avatar-picker";
import { babyAvatarUrl } from "@/lib/media/urls";

type Defaults = {
  name: string;
  birthDate: string;
  birthTime: string;
  birthPlace: string;
  birthWeightGrams: string;
  birthHeightCm: string;
  bio: string;
};

export function EditBabyForm({
  babyId,
  defaults,
  hasAvatar,
  today,
}: {
  babyId: string;
  defaults: Defaults;
  hasAvatar: boolean;
  today: string;
}) {
  const [state, action] = useActionState(updateBaby, idleForm);

  return (
    <form action={action} noValidate>
      <input type="hidden" name="babyId" value={babyId} />

      <div className="flex flex-col gap-6">
        <h1 className="display-md">{defaults.name}&rsquo;s profile</h1>

        <FormMessage state={state} />
        {state.status === "success" && (
          <p role="status" className="rounded-[var(--radius-button)] bg-sage-soft px-3.5 py-3 text-sm">
            Saved.
          </p>
        )}

        <AvatarPicker
          currentSrc={hasAvatar ? babyAvatarUrl(babyId) : null}
          label="Their photo"
          hint="Tap to choose a different one."
        />

        <Field label="Name" htmlFor="name" error={state.fieldErrors?.name}>
          <Input id="name" name="name" required defaultValue={defaults.name} />
        </Field>

        <Field label="Date of birth" htmlFor="birthDate" error={state.fieldErrors?.birthDate}>
          <Input id="birthDate" name="birthDate" type="date" required max={today} defaultValue={defaults.birthDate} />
        </Field>

        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Time of birth" htmlFor="birthTime" optional>
            <Input id="birthTime" name="birthTime" type="time" defaultValue={defaults.birthTime} />
          </Field>
          <Field label="Where" htmlFor="birthPlace" optional>
            <Input id="birthPlace" name="birthPlace" defaultValue={defaults.birthPlace} autoComplete="off" />
          </Field>
          <Field label="Weight (grams)" htmlFor="birthWeightGrams" optional error={state.fieldErrors?.birthWeightGrams}>
            <Input id="birthWeightGrams" name="birthWeightGrams" type="number" inputMode="numeric" defaultValue={defaults.birthWeightGrams} />
          </Field>
          <Field label="Length (cm)" htmlFor="birthHeightCm" optional error={state.fieldErrors?.birthHeightCm}>
            <Input id="birthHeightCm" name="birthHeightCm" type="number" step="0.1" inputMode="decimal" defaultValue={defaults.birthHeightCm} />
          </Field>
        </div>

        <Field label="A line about them" htmlFor="bio" optional>
          <Textarea id="bio" name="bio" rows={3} className="min-h-24" defaultValue={defaults.bio} />
        </Field>

        <div className="flex items-center gap-4">
          <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>
          <Link href={`/baby/${babyId}`} className="text-sm text-muted underline underline-offset-4 hover:text-ink">
            Back
          </Link>
        </div>
      </div>
    </form>
  );
}
