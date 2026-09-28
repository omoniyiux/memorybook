"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { removeMedia, updateMemory } from "@/lib/actions/memory";
import { idleForm } from "@/lib/forms";
import { Field, Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";
import { MoodSelector } from "@/components/forms/mood-selector";
import { PeoplePicker } from "@/components/forms/people-picker";
import { StickerPicker } from "@/components/forms/sticker-picker";
import { Dropzone } from "@/components/upload/dropzone";
import { useUploads, type RestoredMedia } from "@/components/upload/use-uploads";
import { useDraftAutosave } from "@/components/memory/use-draft-autosave";
import { DraftStatus } from "@/components/memory/draft-status";
import { Photo } from "@/components/media/photo";
import { mediaUrl } from "@/lib/media/urls";
import { ageAt, parseDateInput } from "@/lib/dates";
import type { MediaKind, Mood } from "@/generated/prisma/enums";
import type { StickerName } from "@/lib/stickers";

type ExistingMedia = { id: string; kind: MediaKind; placeholder: string | null };

export function EditMemoryForm({
  memoryId,
  babyId,
  babyName,
  birthDate,
  defaultBody,
  defaultTitle,
  defaultOccurredOn,
  defaultMood,
  defaultLocation,
  defaultPeople,
  defaultStickers,
  existingMedia,
  canRemoveMedia,
  peopleSuggestions,
  draftId,
  draftUpdatedAt,
  draftMedia,
  resumed,
}: {
  memoryId: string;
  babyId: string;
  babyName: string;
  birthDate: string;
  defaultBody: string;
  defaultTitle: string;
  defaultOccurredOn: string;
  defaultMood: Mood | null;
  defaultLocation: string;
  defaultPeople: string[];
  defaultStickers: StickerName[];
  existingMedia: ExistingMedia[];
  canRemoveMedia: boolean;
  peopleSuggestions: string[];
  draftId: string;
  draftUpdatedAt: number;
  draftMedia: RestoredMedia[];
  resumed: boolean;
}) {
  const [state, action] = useActionState(updateMemory, idleForm);
  const formRef = useRef<HTMLFormElement>(null);
  const uploads = useUploads(babyId, { draftId, restored: draftMedia });
  const autosave = useDraftAutosave({ draftId, formRef, serverUpdatedAt: draftUpdatedAt });
  const [occurredOn, setOccurredOn] = useState(defaultOccurredOn);

  const birth = useMemo(() => new Date(birthDate), [birthDate]);
  const age = useMemo(() => {
    const on = parseDateInput(occurredOn);
    return on ? ageAt(birth, on) : null;
  }, [birth, occurredOn]);

  return (
    <div className="flex flex-col gap-8">
      <header className="animate-rise">
        <p className="marker">{babyName}</p>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h1 className="display-md">Edit this memory</h1>
          <DraftStatus status={autosave.status} />
        </div>
        {resumed && (
          <p className="caption mt-3">
            Picking up where you left off. These changes aren&rsquo;t on the memory yet, so save to keep them.
          </p>
        )}
      </header>

      {/* Existing media is removed one at a time, each its own small form —
          so removing a photo never risks discarding unsaved edits. Removing
          one hides it rather than destroying it; it waits in what was
          removed. */}
      {existingMedia.length > 0 && (
        <section>
          <h2 className="text-sm font-medium">Already here</h2>
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {existingMedia.map((item) => (
              <li key={item.id} className="group relative aspect-square overflow-hidden rounded-[var(--radius-sm)] bg-shade">
                {item.kind === "AUDIO" ? (
                  <span className="caption flex h-full w-full items-center justify-center">Recording</span>
                ) : (
                  <Photo
                    src={mediaUrl(item.id, "thumb")}
                    alt=""
                    placeholder={item.placeholder}
                    aspect={1}
                    className="h-full w-full"
                  />
                )}

                {canRemoveMedia && (
                  <form action={removeMedia} className="absolute right-1.5 top-1.5">
                    <input type="hidden" name="mediaId" value={item.id} />
                    <button
                      type="submit"
                      aria-label="Remove this from the memory. It can be restored."
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-ink/70 text-paper opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
                    >
                      <X size={12} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <form ref={formRef} action={action} noValidate>
        <input type="hidden" name="memoryId" value={memoryId} />
        <input type="hidden" name="babyId" value={babyId} />
        <input type="hidden" name="draftId" value={draftId} />
        {uploads.uploadedIds.map((mediaId) => (
          <input key={mediaId} type="hidden" name="mediaIds" value={mediaId} />
        ))}

        <div className="flex flex-col gap-8">
          <FormMessage state={state} />

          <Field label="What happened?" htmlFor="body" error={state.fieldErrors?.body}>
            <Textarea
              id="body"
              name="body"
              rows={6}
              defaultValue={defaultBody}
              className="prose-memory min-h-40 rounded-[var(--radius-md)] px-4 py-3.5"
            />
          </Field>

          {defaultTitle && (
            <Field label="Title" htmlFor="title" error={state.fieldErrors?.title}>
              <Input id="title" name="title" defaultValue={defaultTitle} autoComplete="off" />
            </Field>
          )}

          <Dropzone
            items={uploads.items}
            onAdd={uploads.add}
            onRetry={uploads.retry}
            onRemove={uploads.remove}
            online={uploads.online}
          />

          <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <Field label="When" htmlFor="occurredOn" error={state.fieldErrors?.occurredOn}>
              <Input
                id="occurredOn"
                name="occurredOn"
                type="date"
                required
                value={occurredOn}
                onChange={(event) => setOccurredOn(event.target.value)}
              />
            </Field>
            {age && (
              <p className="pb-2.5 text-sm text-muted sm:text-right">
                {babyName} was <span className="text-ink">{age.label}</span>
              </p>
            )}
          </div>

          <MoodSelector defaultValue={defaultMood} />

          <StickerPicker defaultValue={defaultStickers} />

          <PeoplePicker suggestions={peopleSuggestions} defaultValue={defaultPeople} />

          <Field label="Where" htmlFor="locationName" optional>
            <Input
              id="locationName"
              name="locationName"
              defaultValue={defaultLocation}
              autoComplete="off"
              className="max-w-sm"
            />
          </Field>

          <div className="flex items-center gap-4">
            <SubmitButton size="lg" pendingLabel="Saving…" onClick={() => autosave.clear()}>
              Save changes
            </SubmitButton>
            <Link href={`/memory/${memoryId}`} className="text-sm text-muted underline underline-offset-4 hover:text-ink">
              Cancel
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
}
