"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { createMemory } from "@/lib/actions/memory";
import { discardDraft } from "@/lib/actions/draft";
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
import { ageAt, parseDateInput, toDateInputValue, todayAsPlainDate } from "@/lib/dates";
import type { SuggestedMilestone } from "@/lib/milestones";
import type { Mood } from "@/generated/prisma/enums";
import type { StickerName } from "@/lib/stickers";
import { Sticker } from "@/components/ui/sticker";
import { milestoneSticker } from "@/lib/stickers";
import { cn } from "@/lib/utils/cn";

export type DraftDefaults = {
  id: string;
  updatedAt: number;
  title: string;
  body: string;
  occurredOn: string | null;
  mood: Mood | null;
  stickers: StickerName[];
  people: string[];
  locationName: string;
  milestoneKey: string | null;
  kind: "MOMENT" | "MILESTONE" | "VOICE";
  media: RestoredMedia[];
};

/**
 * The one-minute path: say what happened, add a photo, save. Everything else
 * on this screen is optional and stays out of the way until asked for.
 *
 * Nothing typed here is held only in this tab. The words are saved as they're
 * written and the files the moment they land, both against a draft that
 * belongs to this parent and this child — so a dead battery, a closed tab or
 * a walk out of signal costs a sentence at worst, and never a photograph.
 */
export function AddMemoryForm({
  babyId,
  babyName,
  birthDate,
  peopleSuggestions,
  milestones,
  draft,
}: {
  babyId: string;
  babyName: string;
  birthDate: string;
  peopleSuggestions: string[];
  milestones: SuggestedMilestone[];
  draft: DraftDefaults;
}) {
  const [state, action] = useActionState(createMemory, idleForm);
  const formRef = useRef<HTMLFormElement>(null);

  const uploads = useUploads(babyId, { draftId: draft.id, restored: draft.media });
  const autosave = useDraftAutosave({
    draftId: draft.id,
    formRef,
    serverUpdatedAt: draft.updatedAt,
  });

  const today = toDateInputValue(todayAsPlainDate());
  const [occurredOn, setOccurredOn] = useState(draft.occurredOn ?? today);
  const [isMilestone, setIsMilestone] = useState(draft.kind === "MILESTONE");
  const [milestoneKey, setMilestoneKey] = useState<string | null>(draft.milestoneKey);
  const [showExtras, setShowExtras] = useState(Boolean(draft.people.length || draft.locationName));
  const [hasWords, setHasWords] = useState(Boolean(draft.body || draft.title));

  // Words typed while offline live on this device until the server catches
  // up. If they are newer than what the server has, they win — and they are
  // written into the form itself rather than into React state, because the
  // form is what the parent is looking at.
  useEffect(() => {
    const local = autosave.pendingLocal();
    const form = formRef.current;
    if (!local || !form) return;

    const apply = (name: string, value: string | null | undefined) => {
      if (!value) return;
      const field = form.elements.namedItem(name);
      if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) {
        if (!field.value) field.value = value;
      }
    };

    apply("body", local.body);
    apply("title", local.title);
    apply("locationName", local.locationName);
  }, [autosave]);

  const birth = useMemo(() => new Date(birthDate), [birthDate]);
  const age = useMemo(() => {
    const on = parseDateInput(occurredOn);
    return on ? ageAt(birth, on) : null;
  }, [birth, occurredOn]);

  const selectedMilestone = milestones.find((entry) => entry.key === milestoneKey);
  const hasSomething = hasWords || uploads.items.length > 0;

  return (
    <>
      <form ref={formRef} action={action} noValidate>
        <input type="hidden" name="babyId" value={babyId} />
        <input type="hidden" name="draftId" value={draft.id} />
        <input type="hidden" name="kind" value={isMilestone ? "MILESTONE" : "MOMENT"} />
        {uploads.uploadedIds.map((mediaId) => (
          <input key={mediaId} type="hidden" name="mediaIds" value={mediaId} />
        ))}
        {isMilestone && milestoneKey && <input type="hidden" name="milestoneKey" value={milestoneKey} />}

        <div className="flex flex-col gap-8">
          <header className="animate-rise">
            <p className="marker">{babyName}</p>
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h1 className="display-md">Add a memory</h1>
              <DraftStatus status={autosave.status} />
            </div>
          </header>

          <FormMessage state={state} />

          <Field label="What happened?" htmlFor="body" error={state.fieldErrors?.body}>
            <Textarea
              id="body"
              name="body"
              rows={5}
              autoFocus
              defaultValue={draft.body}
              onChange={(event) => setHasWords(event.target.value.trim().length > 0)}
              placeholder="Tell the story…"
              className="prose-memory min-h-36 rounded-[var(--radius-md)] px-4 py-3.5"
            />
          </Field>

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
                max={today}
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

          <MoodSelector defaultValue={draft.mood} />

          <StickerPicker defaultValue={draft.stickers} />

          <div className="border-t border-line pt-6">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={isMilestone}
                onChange={(event) => setIsMilestone(event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#181716]"
              />
              <span>
                <span className="text-sm font-medium">This was a first</span>
                <span className="caption mt-0.5 block">It&rsquo;ll be kept with {babyName}&rsquo;s milestones.</span>
              </span>
            </label>

            {isMilestone && (
              <div className="mt-4 animate-fade">
                <div className="flex flex-wrap gap-2">
                  {milestones.map((milestone) => {
                    const active = milestoneKey === milestone.key;
                    return (
                      <button
                        key={milestone.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setMilestoneKey(active ? null : milestone.key)}
                        className={cn(
                          "inline-flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-4 text-sm transition-all duration-200 ease-[var(--ease-gentle)]",
                          active
                            ? "border-ink bg-shade text-ink scale-[1.03]"
                            : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink",
                        )}
                      >
                        <Sticker name={milestoneSticker(milestone.key)} size={24} />
                        {milestone.title}
                      </button>
                    );
                  })}
                </div>

                {!selectedMilestone && (
                  <div className="mt-4">
                    <Field label="Or name your own" htmlFor="title" error={state.fieldErrors?.title}>
                      <Input
                        id="title"
                        name="title"
                        defaultValue={draft.title}
                        placeholder="First time you called me Dad"
                        autoComplete="off"
                      />
                    </Field>
                  </div>
                )}
              </div>
            )}
          </div>

          {!showExtras ? (
            <button
              type="button"
              onClick={() => setShowExtras(true)}
              className="self-start text-sm text-muted underline underline-offset-4 transition-colors hover:text-ink"
            >
              Add people and a place
            </button>
          ) : (
            <div className="flex flex-col gap-6 border-t border-line pt-6 animate-fade">
              <PeoplePicker suggestions={peopleSuggestions} defaultValue={draft.people} />
              <Field label="Where" htmlFor="locationName" optional>
                <Input
                  id="locationName"
                  name="locationName"
                  defaultValue={draft.locationName}
                  placeholder="Grandma's house, Ibadan"
                  autoComplete="off"
                  className="max-w-sm"
                />
              </Field>
            </div>
          )}

          <div className="sticky bottom-20 z-10 -mx-6 border-t border-line bg-paper/92 px-6 py-4 backdrop-blur-md md:bottom-0">
            <div className="flex items-center gap-4">
              <SubmitButton size="lg" pendingLabel="Saving…" onClick={() => autosave.clear()}>
                Save memory
              </SubmitButton>
              {uploads.busy && <p className="caption">Waiting for uploads to finish…</p>}
              {!uploads.busy && uploads.failedCount > 0 && (
                <p className="caption">
                  {uploads.failedCount} file{uploads.failedCount > 1 ? "s" : ""} didn&rsquo;t upload. Tap to retry, or
                  save without {uploads.failedCount > 1 ? "them" : "it"}.
                </p>
              )}
            </div>
          </div>
        </div>
      </form>

      {/* Its own form, outside the one above: throwing this away must never
          be one tap from saving it. */}
      {hasSomething && <DiscardDraft draftId={draft.id} />}
    </>
  );
}

function DiscardDraft({ draftId }: { draftId: string }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="mt-10 self-start text-sm text-muted underline underline-offset-4 transition-colors hover:text-ink"
      >
        Throw this away
      </button>
    );
  }

  return (
    <form action={discardDraft} className="mt-10 flex flex-wrap items-center gap-3">
      <input type="hidden" name="draftId" value={draftId} />
      <p className="text-sm text-muted">Throw away this unfinished memory?</p>
      <SubmitButton variant="danger" size="sm" pendingLabel="Throwing away…">
        Yes, throw it away
      </SubmitButton>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="text-sm text-muted underline underline-offset-4 hover:text-ink"
      >
        Keep writing
      </button>
      <p className="caption basis-full">
        Photos you added stay in what was removed, so you can still get them back.
      </p>
    </form>
  );
}
