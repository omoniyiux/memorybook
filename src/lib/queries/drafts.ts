import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import type { MediaKind, MemoryKind, Mood } from "@/generated/prisma/enums";

/**
 * Unfinished memories.
 *
 * A photo is uploaded before the memory it belongs to exists — that is what
 * makes per-file progress and "keep writing while the video finishes"
 * possible. The cost is that a parent who closes the tab halfway leaves files
 * on the server belonging to nothing, and anything belonging to nothing
 * eventually looks like rubbish to a sweeper.
 *
 * A draft is what they belong to. It exists from the moment the add screen is
 * opened, so from the very first byte every file has a home a parent can see,
 * come back to, and finish. Nothing visible is ever swept.
 */

export type DraftMediaItem = {
  id: string;
  kind: MediaKind;
  width: number | null;
  height: number | null;
  placeholder: string | null;
  durationMs: number | null;
  mimeType: string;
};

export type DraftData = {
  id: string;
  babyId: string;
  memoryId: string | null;
  kind: MemoryKind;
  title: string | null;
  body: string | null;
  occurredOn: Date | null;
  mood: Mood | null;
  stickers: string[];
  people: string[];
  locationName: string | null;
  milestoneKey: string | null;
  updatedAt: Date;
  media: DraftMediaItem[];
};

/** Keeps literal types through the select, so the row type stays exact. */
function draftArgs<T extends Prisma.MemoryDraftDefaultArgs>(args: T): T {
  return args;
}

const draftFields = draftArgs({
  select: {
    id: true,
    babyId: true,
    memoryId: true,
    kind: true,
    title: true,
    body: true,
    occurredOn: true,
    mood: true,
    stickers: true,
    people: true,
    locationName: true,
    milestoneKey: true,
    updatedAt: true,
    media: {
      where: { deletedAt: null },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        kind: true,
        width: true,
        height: true,
        placeholder: true,
        durationMs: true,
        mimeType: true,
      },
    },
  },
});

/**
 * The draft this parent is working on, creating one if there isn't one yet.
 *
 * One open draft per person per child, so a second add screen continues the
 * first rather than starting a rival copy that could be thrown away by
 * whichever tab saves last. Revising a memory that already exists gets its
 * own draft, keyed to that memory, so an edit never collides with a new
 * memory being written in another tab.
 */
export async function openDraft(
  babyId: string,
  authorId: string,
  memoryId: string | null = null,
): Promise<DraftData> {
  const existing = await db.memoryDraft.findFirst({
    where: { babyId, authorId, memoryId },
    orderBy: { updatedAt: "desc" },
    ...draftFields,
  });
  if (existing) return existing;

  return db.memoryDraft.create({
    data: { babyId, authorId, memoryId },
    ...draftFields,
  });
}

export async function getDraft(draftId: string, authorId: string): Promise<DraftData | null> {
  return db.memoryDraft.findFirst({ where: { id: draftId, authorId }, ...draftFields });
}

export type UnfinishedDraft = {
  id: string;
  babyId: string;
  body: string | null;
  title: string | null;
  updatedAt: Date;
  mediaCount: number;
};

/**
 * Anything worth coming back to: a draft with words or files in it. An empty
 * draft is just an add screen somebody opened and closed, and saying "you
 * have an unfinished memory" about it would be noise.
 */
export async function getUnfinishedDrafts(babyId: string, authorId: string): Promise<UnfinishedDraft[]> {
  const rows = await db.memoryDraft.findMany({
    where: {
      babyId,
      authorId,
      memoryId: null,
      OR: [{ body: { not: null } }, { title: { not: null } }, { media: { some: { deletedAt: null } } }],
    },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      babyId: true,
      body: true,
      title: true,
      updatedAt: true,
      _count: { select: { media: { where: { deletedAt: null } } } },
    },
  });

  return rows.map(({ _count, ...rest }) => ({ ...rest, mediaCount: _count.media }));
}

/** How many unfinished memories this person has across every child they can see. */
export async function countUnfinishedDrafts(authorId: string): Promise<number> {
  return db.memoryDraft.count({
    where: {
      authorId,
      memoryId: null,
      OR: [{ body: { not: null } }, { title: { not: null } }, { media: { some: { deletedAt: null } } }],
    },
  });
}
