import "server-only";
import { db } from "@/lib/db";
import type { MediaKind } from "@/generated/prisma/enums";

/**
 * What was removed.
 *
 * Nothing in Memorybook deletes a photograph as a side effect of anything
 * else. Removing a memory, taking a picture off one, or throwing away an
 * unfinished draft all land here, where a parent can see exactly what is no
 * longer in the story and put any of it back. Bytes are only ever destroyed
 * by an owner standing on this page asking for it.
 */

export type RemovedMemory = {
  id: string;
  title: string | null;
  body: string | null;
  occurredOn: Date;
  deletedAt: Date;
  authorName: string;
  mediaCount: number;
  cover: { id: string; placeholder: string | null } | null;
};

export type RemovedMediaItem = {
  id: string;
  kind: MediaKind;
  placeholder: string | null;
  sizeBytes: number;
  deletedAt: Date;
  uploaderName: string;
  memory: { id: string; title: string | null } | null;
};

export async function getRemovedMemories(babyId: string): Promise<RemovedMemory[]> {
  const rows = await db.memory.findMany({
    where: { babyId, deletedAt: { not: null } },
    orderBy: { deletedAt: "desc" },
    take: 100,
    select: {
      id: true,
      title: true,
      body: true,
      occurredOn: true,
      deletedAt: true,
      author: { select: { name: true } },
      _count: { select: { media: true } },
      media: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        take: 1,
        select: { id: true, placeholder: true },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    occurredOn: row.occurredOn,
    deletedAt: row.deletedAt!,
    authorName: row.author.name,
    mediaCount: row._count.media,
    cover: row.media[0] ?? null,
  }));
}

/**
 * Files removed on their own — taken off a memory, or left behind by an
 * unfinished memory somebody threw away. Files belonging to a removed memory
 * aren't listed separately; they come back with it.
 */
export type RemovedLetter = {
  id: string;
  title: string;
  writtenOn: Date;
  deletedAt: Date;
  authorName: string;
};

export async function getRemovedLetters(babyId: string): Promise<RemovedLetter[]> {
  const rows = await db.letter.findMany({
    where: { babyId, deletedAt: { not: null } },
    orderBy: { deletedAt: "desc" },
    take: 100,
    select: {
      id: true,
      title: true,
      writtenOn: true,
      deletedAt: true,
      author: { select: { name: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    writtenOn: row.writtenOn,
    deletedAt: row.deletedAt!,
    authorName: row.author.name,
  }));
}

export async function getRemovedMedia(babyId: string): Promise<RemovedMediaItem[]> {
  const rows = await db.media.findMany({
    where: { babyId, deletedAt: { not: null }, OR: [{ memoryId: null }, { memory: { deletedAt: null } }] },
    orderBy: { deletedAt: "desc" },
    take: 200,
    select: {
      id: true,
      kind: true,
      placeholder: true,
      sizeBytes: true,
      deletedAt: true,
      uploadedBy: { select: { name: true } },
      memory: { select: { id: true, title: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    placeholder: row.placeholder,
    sizeBytes: row.sizeBytes,
    deletedAt: row.deletedAt!,
    uploaderName: row.uploadedBy.name,
    memory: row.memory,
  }));
}

/** For the quiet line on the settings page, and the nav badge. */
export async function countRemoved(babyId: string): Promise<number> {
  const [memories, media, letters] = await Promise.all([
    db.memory.count({ where: { babyId, deletedAt: { not: null } } }),
    db.media.count({
      where: { babyId, deletedAt: { not: null }, OR: [{ memoryId: null }, { memory: { deletedAt: null } }] },
    }),
    db.letter.count({ where: { babyId, deletedAt: { not: null } } }),
  ]);
  return memories + media + letters;
}
