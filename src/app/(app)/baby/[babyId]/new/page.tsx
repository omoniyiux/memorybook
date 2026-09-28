import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { ForbiddenError, NotFoundError, requireBaby } from "@/lib/permissions";
import { db } from "@/lib/db";
import { SUGGESTED_MILESTONES } from "@/lib/milestones";
import { openDraft } from "@/lib/queries/drafts";
import { sanitiseStickers } from "@/lib/stickers";
import { toDateInputValue } from "@/lib/dates";
import { AddMemoryForm } from "./form";

export const metadata: Metadata = { title: "Add a memory" };

export default async function AddMemoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ babyId: string }>;
  searchParams: Promise<{ kind?: string; milestone?: string }>;
}) {
  const user = await requireUser();
  const { babyId } = await params;
  const { kind, milestone } = await searchParams;

  let context;
  try {
    context = await requireBaby(user, babyId, "contribute");
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (error instanceof ForbiddenError) {
      return (
        <div className="mx-auto max-w-md px-6 py-24 text-center">
          <p className="display-sm">You have view-only access</p>
          <p className="mt-3 text-[0.9375rem] text-muted">
            Ask whoever owns this archive to make you a contributor, and you&rsquo;ll be able to add memories too.
          </p>
        </div>
      );
    }
    throw error;
  }

  const people = await db.person.findMany({
    where: { familyId: context.familyId },
    orderBy: { name: "asc" },
    select: { name: true },
    take: 40,
  });

  // Firsts that haven't happened yet, offered as a shortcut.
  const recorded = await db.milestone.findMany({
    where: { babyId: context.baby.id, key: { not: null } },
    select: { key: true },
  });
  const takenKeys = new Set(recorded.map((entry) => entry.key));
  const availableMilestones = SUGGESTED_MILESTONES.filter((entry) => !takenKeys.has(entry.key));

  // Opening this screen opens a draft. From here on, every word and every
  // file has somewhere to belong — see src/lib/queries/drafts.ts.
  const draft = await openDraft(context.baby.id, user.id);

  const requestedKind = kind === "MILESTONE" || kind === "VOICE" ? kind : null;

  return (
    <div className="mx-auto max-w-2xl px-6 py-10 sm:py-14">
      <AddMemoryForm
        key={draft.id}
        babyId={context.baby.id}
        babyName={context.baby.name}
        birthDate={context.baby.birthDate.toISOString()}
        peopleSuggestions={people.map((person) => person.name)}
        milestones={availableMilestones}
        draft={{
          id: draft.id,
          updatedAt: draft.updatedAt.getTime(),
          title: draft.title ?? "",
          body: draft.body ?? "",
          occurredOn: draft.occurredOn ? toDateInputValue(draft.occurredOn) : null,
          mood: draft.mood,
          stickers: sanitiseStickers(draft.stickers),
          people: draft.people,
          locationName: draft.locationName ?? "",
          milestoneKey: milestone ?? draft.milestoneKey,
          kind: requestedKind ?? draft.kind,
          media: draft.media.map((item) => ({ id: item.id, kind: item.kind, mimeType: item.mimeType })),
        }}
      />
    </div>
  );
}
