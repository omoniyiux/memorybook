import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { NotFoundError, requireBaby } from "@/lib/permissions";
import { getMemoryDetail } from "@/lib/queries/memories";
import { db } from "@/lib/db";
import { toDateInputValue } from "@/lib/dates";
import { sanitiseStickers } from "@/lib/stickers";
import { openDraft } from "@/lib/queries/drafts";
import { EditMemoryForm } from "./form";

export const metadata: Metadata = { title: "Edit a memory" };

export default async function EditMemoryPage({ params }: { params: Promise<{ memoryId: string }> }) {
  const user = await requireUser();
  const { memoryId } = await params;

  const memory = await getMemoryDetail(memoryId, user.id);
  if (!memory) notFound();

  let context;
  try {
    context = await requireBaby(user, memory.baby.id, "contribute");
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  // Contributors revise their own; owners revise anything.
  if (context.role !== "OWNER" && memory.authorId !== user.id) notFound();

  const people = await db.person.findMany({
    where: { familyId: context.familyId },
    orderBy: { name: "asc" },
    select: { name: true },
    take: 40,
  });

  // Revising a memory gets its own draft, so half-finished edits and any
  // photos added along the way survive a closed tab just like a new memory.
  const draft = await openDraft(memory.baby.id, user.id, memory.id);
  const resumed = Boolean(draft.body || draft.title || draft.locationName || draft.people.length);

  return (
    <main id="content" className="mx-auto max-w-2xl px-6 py-10 sm:py-14">
      <EditMemoryForm
        memoryId={memory.id}
        babyId={memory.baby.id}
        babyName={memory.baby.name}
        birthDate={memory.baby.birthDate.toISOString()}
        defaultBody={draft.body ?? memory.body ?? ""}
        defaultTitle={draft.title ?? memory.title ?? ""}
        defaultOccurredOn={toDateInputValue(draft.occurredOn ?? memory.occurredOn)}
        defaultMood={draft.mood ?? memory.mood}
        defaultLocation={draft.locationName ?? memory.location?.name ?? ""}
        defaultPeople={resumed ? draft.people : memory.people.map((entry) => entry.person.name)}
        defaultStickers={sanitiseStickers(resumed && draft.stickers.length ? draft.stickers : memory.stickers)}
        existingMedia={memory.media.map((item) => ({
          id: item.id,
          kind: item.kind,
          placeholder: item.placeholder,
        }))}
        canRemoveMedia={context.role === "OWNER" || memory.authorId === user.id}
        peopleSuggestions={people.map((person) => person.name)}
        draftId={draft.id}
        draftUpdatedAt={draft.updatedAt.getTime()}
        draftMedia={draft.media.map((item) => ({ id: item.id, kind: item.kind, mimeType: item.mimeType }))}
        resumed={resumed}
      />
    </main>
  );
}
