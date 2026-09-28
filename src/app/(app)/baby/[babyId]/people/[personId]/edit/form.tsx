"use client";

import { useActionState, useState } from "react";
import { mergePeople, removePerson, updatePerson } from "@/lib/actions/person";
import { idleForm } from "@/lib/forms";
import { Field, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";
import { AvatarPicker } from "@/components/forms/avatar-picker";

export type OtherPerson = { id: string; name: string; count: number };

export function EditPersonForm({
  babyId,
  person,
  appearances,
  others,
  canRemove,
}: {
  babyId: string;
  person: { id: string; name: string; relation: string; avatarSrc: string | null };
  appearances: number;
  others: OtherPerson[];
  canRemove: boolean;
}) {
  const [state, action] = useActionState(updatePerson, idleForm);

  return (
    <div className="flex flex-col gap-8">
      <header className="mt-10 animate-rise">
        <h1 className="display-md">{person.name}</h1>
        <p className="caption mt-2">
          {appearances === 0
            ? "Not in a memory yet"
            : `In ${appearances} ${appearances === 1 ? "memory" : "memories"} across the family`}
        </p>
      </header>

      <form action={action} noValidate className="flex flex-col gap-7">
        <input type="hidden" name="personId" value={person.id} />
        <input type="hidden" name="babyId" value={babyId} />

        <FormMessage state={state} />

        <AvatarPicker
          currentSrc={person.avatarSrc}
          label="A photo of them"
          hint="It shows beside their name, and on every memory they were part of."
        />

        <Field label="Name" htmlFor="name" error={state.fieldErrors?.name}>
          <Input id="name" name="name" defaultValue={person.name} autoComplete="off" required />
        </Field>

        <Field label="Who they are" htmlFor="relation" optional error={state.fieldErrors?.relation}>
          <Input
            id="relation"
            name="relation"
            defaultValue={person.relation}
            placeholder="Grandma, Uncle, godmother…"
            autoComplete="off"
            className="max-w-sm"
          />
        </Field>

        <div>
          <SubmitButton pendingLabel="Saving…">Save</SubmitButton>
        </div>
      </form>

      {others.length > 0 && <MergeSection babyId={babyId} person={person} others={others} />}

      {canRemove && <RemoveSection babyId={babyId} person={person} appearances={appearances} />}
    </div>
  );
}

/**
 * The same grandmother typed three different ways is the most common mess in
 * this part of the app, because people arrive by being typed into a memory.
 * Merging keeps one name and hands it everything the other was in.
 */
function MergeSection({
  babyId,
  person,
  others,
}: {
  babyId: string;
  person: { id: string; name: string };
  others: OtherPerson[];
}) {
  const [selected, setSelected] = useState("");

  return (
    <section className="border-t border-line pt-8">
      <h2 className="marker">Same person, twice?</h2>
      <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-muted">
        If someone here is also {person.name} under another spelling, merge them. Every memory they were in
        becomes {person.name}&rsquo;s, and nothing is lost.
      </p>

      <form action={mergePeople} className="mt-5 flex flex-wrap items-end gap-3">
        <input type="hidden" name="babyId" value={babyId} />
        <input type="hidden" name="keepId" value={person.id} />

        <Field label={`Merge into ${person.name}`} htmlFor="mergeId" className="min-w-56">
          <select
            id="mergeId"
            name="mergeId"
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
            className="h-11 w-full rounded-[var(--radius-button)] border border-line bg-surface px-3 text-[0.9375rem]"
          >
            <option value="">Choose someone…</option>
            {others.map((other) => (
              <option key={other.id} value={other.id}>
                {other.name} ({other.count})
              </option>
            ))}
          </select>
        </Field>

        {selected && (
          <SubmitButton variant="secondary" pendingLabel="Merging…">
            Merge them
          </SubmitButton>
        )}
      </form>
    </section>
  );
}

function RemoveSection({
  babyId,
  person,
  appearances,
}: {
  babyId: string;
  person: { id: string; name: string };
  appearances: number;
}) {
  const [confirming, setConfirming] = useState(false);

  return (
    <section className="border-t border-line pt-8">
      <h2 className="marker">Remove them</h2>
      <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-muted">
        {person.name} stops being part of the cast and is taken off the{" "}
        {appearances === 1 ? "memory" : `${appearances} memories`} they were tagged in. The memories, the words
        and the photographs are untouched.
      </p>

      {confirming ? (
        <form action={removePerson} className="mt-5 flex flex-wrap items-center gap-3">
          <input type="hidden" name="babyId" value={babyId} />
          <input type="hidden" name="personId" value={person.id} />
          <SubmitButton variant="danger" size="sm" pendingLabel="Removing…">
            Yes, remove {person.name}
          </SubmitButton>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="text-sm text-muted underline underline-offset-4 hover:text-ink"
          >
            Keep them
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-5 text-sm text-muted underline underline-offset-4 transition-colors hover:text-ink"
        >
          Remove {person.name}
        </button>
      )}
    </section>
  );
}
