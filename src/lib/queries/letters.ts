import "server-only";
import { db } from "@/lib/db";
import { todayAsPlainDate } from "@/lib/dates";

/**
 * A letter with an unlock date is sealed: its body is not read out of the
 * database at all until the day comes. The lock is a query boundary, not a
 * hidden div — a sealed letter's words are never sent to a browser that
 * isn't allowed to see them.
 *
 * The person who wrote it can always reread their own letter. They wrote it;
 * locking them out would only mean they could never fix a typo.
 */
export type LetterSummary = {
  id: string;
  title: string;
  writtenOn: Date;
  unlockOn: Date | null;
  locked: boolean;
  authorName: string;
  preview: string | null;
};

function isSealed(unlockOn: Date | null, authorId: string, viewerId: string): boolean {
  if (!unlockOn) return false;
  if (authorId === viewerId) return false;
  return unlockOn.getTime() > todayAsPlainDate().getTime();
}

export async function listLetters(babyId: string, viewerId: string): Promise<LetterSummary[]> {
  const rows = await db.letter.findMany({
    where: { babyId, deletedAt: null },
    orderBy: [{ writtenOn: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      body: true,
      writtenOn: true,
      unlockOn: true,
      authorId: true,
      author: { select: { name: true } },
    },
  });

  return rows.map((row) => {
    const locked = isSealed(row.unlockOn, row.authorId, viewerId);
    return {
      id: row.id,
      title: row.title,
      writtenOn: row.writtenOn,
      unlockOn: row.unlockOn,
      locked,
      authorName: row.author.name,
      preview: locked ? null : excerpt(row.body),
    };
  });
}

export type LetterDetail = {
  id: string;
  title: string;
  body: string | null;
  writtenOn: Date;
  unlockOn: Date | null;
  locked: boolean;
  authorName: string;
  authorId: string;
  baby: { id: string; name: string; birthDate: Date; familyId: string };
};

export async function getLetter(letterId: string, viewerId: string): Promise<LetterDetail | null> {
  const row = await db.letter.findFirst({
    where: { id: letterId, deletedAt: null, baby: { family: { members: { some: { userId: viewerId } } } } },
    select: {
      id: true,
      title: true,
      body: true,
      writtenOn: true,
      unlockOn: true,
      authorId: true,
      author: { select: { name: true } },
      baby: { select: { id: true, name: true, birthDate: true, familyId: true } },
    },
  });

  if (!row) return null;

  const locked = isSealed(row.unlockOn, row.authorId, viewerId);

  return {
    id: row.id,
    title: row.title,
    body: locked ? null : row.body,
    writtenOn: row.writtenOn,
    unlockOn: row.unlockOn,
    locked,
    authorName: row.author.name,
    authorId: row.authorId,
    baby: row.baby,
  };
}

function excerpt(body: string): string {
  const trimmed = body.trim().replace(/\s+/g, " ");
  return trimmed.length > 150 ? `${trimmed.slice(0, 150).trimEnd()}…` : trimmed;
}
