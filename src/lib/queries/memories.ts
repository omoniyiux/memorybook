import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import type { MediaKind, Mood } from "@/generated/prisma/enums";

/**
 * Reads for the timeline and gallery.
 *
 * Nothing here ever selects a whole archive. An archive that has grown for
 * eighteen years has to open as quickly as one with five memories in it, so
 * every list is a page with a cursor and every card carries only the one
 * thumbnail it needs.
 */

export const TIMELINE_PAGE_SIZE = 20;
export const GALLERY_PAGE_SIZE = 60;

/** Keeps literal types through the select, so the row type stays exact. */
function memoryArgs<T extends Prisma.MemoryDefaultArgs>(args: T): T {
  return args;
}

const cardArgs = memoryArgs({
  select: {
    id: true,
    kind: true,
    title: true,
    body: true,
    occurredOn: true,
    mood: true,
    stickers: true,
    location: { select: { name: true } },
    author: { select: { name: true } },
    _count: { select: { media: { where: { deletedAt: null } } } },
    media: {
      where: { deletedAt: null },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      take: 4,
      select: { id: true, kind: true, width: true, height: true, placeholder: true, durationMs: true },
    },
  },
});

type RawCard = Prisma.MemoryGetPayload<typeof cardArgs>;

export type MemoryCardData = Omit<RawCard, "_count"> & { mediaCount: number };

function toCard(row: RawCard): MemoryCardData {
  const { _count, ...rest } = row;
  return { ...rest, mediaCount: _count.media };
}

export type TimelineCursor = { occurredOn: string; id: string };

/**
 * Newest first, which is what a parent adding to the archive wants. The
 * cursor is (date, id) rather than an offset, so inserting a memory from
 * last year doesn't shuffle the page someone is already reading.
 */
export async function getTimelinePage(babyId: string, cursor: TimelineCursor | null) {
  const rows = await db.memory.findMany({
    where: {
      babyId,
      deletedAt: null,
      ...(cursor
        ? {
            OR: [
              { occurredOn: { lt: new Date(cursor.occurredOn) } },
              { occurredOn: new Date(cursor.occurredOn), id: { lt: cursor.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ occurredOn: "desc" }, { id: "desc" }],
    take: TIMELINE_PAGE_SIZE + 1,
    ...cardArgs,
  });

  const hasMore = rows.length > TIMELINE_PAGE_SIZE;
  const page = (hasMore ? rows.slice(0, TIMELINE_PAGE_SIZE) : rows).map(toCard);
  const last = page[page.length - 1];

  return {
    memories: page,
    nextCursor: hasMore && last ? { occurredOn: last.occurredOn.toISOString(), id: last.id } : null,
  };
}

export async function getRecentMemories(babyId: string, take: number): Promise<MemoryCardData[]> {
  const rows = await db.memory.findMany({
    where: { babyId, deletedAt: null },
    orderBy: [{ occurredOn: "desc" }, { id: "desc" }],
    take,
    ...cardArgs,
  });
  return rows.map(toCard);
}

export type BabyStats = {
  memories: number;
  photos: number;
  videos: number;
  recordings: number;
  milestones: number;
  letters: number;
};

/** Six counts in one round trip, rather than six page-blocking queries. */
export async function getBabyStats(babyId: string): Promise<BabyStats> {
  const [memories, mediaByKind, milestones, letters] = await Promise.all([
    db.memory.count({ where: { babyId, deletedAt: null } }),
    db.media.groupBy({
      by: ["kind"],
      where: { babyId, memoryId: { not: null }, deletedAt: null, memory: { deletedAt: null } },
      _count: { _all: true },
    }),
    db.milestone.count({ where: { babyId, achievedOn: { not: null } } }),
    db.letter.count({ where: { babyId, deletedAt: null } }),
  ]);

  const countFor = (kind: MediaKind) => mediaByKind.find((row) => row.kind === kind)?._count._all ?? 0;

  return {
    memories,
    photos: countFor("IMAGE"),
    videos: countFor("VIDEO"),
    recordings: countFor("AUDIO"),
    milestones,
    letters,
  };
}

export type GalleryFilter = "all" | "photos" | "videos";

export type GalleryItem = {
  id: string;
  kind: MediaKind;
  width: number | null;
  height: number | null;
  placeholder: string | null;
  durationMs: number | null;
  occurredOn: Date | null;
  memory: { id: string; title: string | null; body: string | null } | null;
};

export type GalleryCursor = { occurredOn: string; id: string };

/**
 * The gallery is ordered by when things happened, not when they were
 * uploaded — a batch of newborn photos added years later belongs at the
 * beginning of the story, not the end.
 */
export async function getGalleryPage(babyId: string, filter: GalleryFilter, cursor: GalleryCursor | null) {
  const kinds: MediaKind[] = filter === "photos" ? ["IMAGE"] : filter === "videos" ? ["VIDEO"] : ["IMAGE", "VIDEO"];

  const items = await db.media.findMany({
    where: {
      babyId,
      kind: { in: kinds },
      deletedAt: null,
      memory: { deletedAt: null },
      ...(cursor
        ? {
            OR: [
              { occurredOn: { lt: new Date(cursor.occurredOn) } },
              { occurredOn: new Date(cursor.occurredOn), id: { lt: cursor.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ occurredOn: "desc" }, { id: "desc" }],
    take: GALLERY_PAGE_SIZE + 1,
    select: {
      id: true,
      kind: true,
      width: true,
      height: true,
      placeholder: true,
      durationMs: true,
      occurredOn: true,
      memory: { select: { id: true, title: true, body: true } },
    },
  });

  const hasMore = items.length > GALLERY_PAGE_SIZE;
  const page = hasMore ? items.slice(0, GALLERY_PAGE_SIZE) : items;
  const last = page[page.length - 1];

  return {
    items: page as GalleryItem[],
    nextCursor:
      hasMore && last?.occurredOn ? { occurredOn: last.occurredOn.toISOString(), id: last.id } : null,
  };
}

export async function getMemoryDetail(memoryId: string, userId: string) {
  return db.memory.findFirst({
    where: { id: memoryId, deletedAt: null, baby: { family: { members: { some: { userId } } } } },
    select: {
      id: true,
      kind: true,
      title: true,
      body: true,
      occurredOn: true,
      mood: true,
      stickers: true,
      createdAt: true,
      authorId: true,
      author: { select: { name: true } },
      location: { select: { id: true, name: true } },
      baby: { select: { id: true, name: true, birthDate: true, familyId: true } },
      milestone: { select: { id: true, key: true, title: true } },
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
      people: { select: { person: { select: { id: true, name: true } } } },
    },
  });
}

/** The memories a particular person appears in, newest first. */
export async function getMemoriesWithPerson(
  babyId: string,
  personId: string,
  take = 30,
): Promise<MemoryCardData[]> {
  const rows = await db.memory.findMany({
    where: { babyId, deletedAt: null, people: { some: { personId } } },
    orderBy: [{ occurredOn: "desc" }, { id: "desc" }],
    take,
    ...cardArgs,
  });
  return rows.map(toCard);
}

/** The memory the home screen leads with: this month's, with a photo. */
export async function getFeaturedMemory(babyId: string): Promise<MemoryCardData | null> {
  const row = await db.memory.findFirst({
    where: { babyId, deletedAt: null, media: { some: { kind: "IMAGE", deletedAt: null } } },
    orderBy: [{ occurredOn: "desc" }, { id: "desc" }],
    ...cardArgs,
  });
  return row ? toCard(row) : null;
}

// ─── Finding things again ──────────────────────────────────────────────────

/**
 * An archive is only worth keeping if you can find what's in it. Everything
 * below exists for the year the timeline is long enough that scrolling stops
 * being an answer.
 */

export type TimelineFilters = {
  /** Free text, matched against the story, the title, a place, or a person. */
  query?: string | null;
  personId?: string | null;
  mood?: Mood | null;
  /** Only firsts. */
  milestonesOnly?: boolean;
  /** Only memories carrying a particular kind of file. */
  has?: MediaKind | null;
  year?: number | null;
  month?: number | null;
};

export function hasFilters(filters: TimelineFilters): boolean {
  return Boolean(
    filters.query ||
      filters.personId ||
      filters.mood ||
      filters.milestonesOnly ||
      filters.has ||
      filters.year ||
      filters.month,
  );
}

/**
 * Text search is `ILIKE` rather than a tsvector index, deliberately: it
 * matches partial words the way a parent hunting for "hosp" expects, needs no
 * migration to stay in step with the schema, and a single family's archive is
 * thousands of rows, not millions. The day that stops being true, this is the
 * one function that changes.
 */
function whereFor(babyId: string, filters: TimelineFilters): Prisma.MemoryWhereInput {
  const where: Prisma.MemoryWhereInput = { babyId, deletedAt: null };

  const query = filters.query?.trim();
  if (query) {
    where.OR = [
      { title: { contains: query, mode: "insensitive" } },
      { body: { contains: query, mode: "insensitive" } },
      { location: { name: { contains: query, mode: "insensitive" } } },
      { people: { some: { person: { name: { contains: query, mode: "insensitive" } } } } },
      { milestone: { title: { contains: query, mode: "insensitive" } } },
    ];
  }

  if (filters.personId) where.people = { some: { personId: filters.personId } };
  if (filters.mood) where.mood = filters.mood;
  if (filters.milestonesOnly) where.kind = "MILESTONE";
  if (filters.has) where.media = { some: { kind: filters.has, deletedAt: null } };

  if (filters.year) {
    const year = filters.year;
    const month = filters.month;
    const from = month ? new Date(Date.UTC(year, month - 1, 1)) : new Date(Date.UTC(year, 0, 1));
    const to = month ? new Date(Date.UTC(year, month, 1)) : new Date(Date.UTC(year + 1, 0, 1));
    where.occurredOn = { gte: from, lt: to };
  }

  return where;
}

export async function searchMemories(
  babyId: string,
  filters: TimelineFilters,
  cursor: TimelineCursor | null,
) {
  const base = whereFor(babyId, filters);

  const rows = await db.memory.findMany({
    where: cursor
      ? {
          AND: [
            base,
            {
              OR: [
                { occurredOn: { lt: new Date(cursor.occurredOn) } },
                { occurredOn: new Date(cursor.occurredOn), id: { lt: cursor.id } },
              ],
            },
          ],
        }
      : base,
    orderBy: [{ occurredOn: "desc" }, { id: "desc" }],
    take: TIMELINE_PAGE_SIZE + 1,
    ...cardArgs,
  });

  const hasMore = rows.length > TIMELINE_PAGE_SIZE;
  const page = (hasMore ? rows.slice(0, TIMELINE_PAGE_SIZE) : rows).map(toCard);
  const last = page[page.length - 1];

  return {
    memories: page,
    nextCursor: hasMore && last ? { occurredOn: last.occurredOn.toISOString(), id: last.id } : null,
  };
}

export async function countMemories(babyId: string, filters: TimelineFilters): Promise<number> {
  return db.memory.count({ where: whereFor(babyId, filters) });
}

export type YearCount = { year: number; count: number };

/**
 * How many memories live in each year, for the rail that lets someone jump
 * back to 2019 without scrolling through everything since. One grouped scan
 * over an indexed column, so it stays cheap as the archive grows.
 */
export async function getYearCounts(babyId: string): Promise<YearCount[]> {
  const rows = await db.$queryRaw<{ year: number; count: bigint }[]>`
    SELECT EXTRACT(YEAR FROM "occurredOn")::int AS year, COUNT(*) AS count
    FROM "Memory"
    WHERE "babyId" = ${babyId} AND "deletedAt" IS NULL
    GROUP BY 1
    ORDER BY 1 DESC
  `;
  return rows.map((row) => ({ year: Number(row.year), count: Number(row.count) }));
}

/** Everyone who appears in this child's memories, most-photographed first. */
export async function getPeopleForFilter(babyId: string) {
  const rows = await db.person.findMany({
    where: { memories: { some: { memory: { babyId, deletedAt: null } } } },
    select: {
      id: true,
      name: true,
      _count: { select: { memories: { where: { memory: { babyId, deletedAt: null } } } } },
    },
  });

  return rows
    .map((row) => ({ id: row.id, name: row.name, count: row._count.memories }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * The memories either side of this one, so a reader can turn the page rather
 * than going back to the timeline and finding their place again.
 */
export async function getMemoryNeighbours(babyId: string, occurredOn: Date, id: string) {
  const [older, newer] = await Promise.all([
    db.memory.findFirst({
      where: {
        babyId,
        deletedAt: null,
        OR: [{ occurredOn: { lt: occurredOn } }, { occurredOn, id: { lt: id } }],
      },
      orderBy: [{ occurredOn: "desc" }, { id: "desc" }],
      select: { id: true, title: true, occurredOn: true },
    }),
    db.memory.findFirst({
      where: {
        babyId,
        deletedAt: null,
        OR: [{ occurredOn: { gt: occurredOn } }, { occurredOn, id: { gt: id } }],
      },
      orderBy: [{ occurredOn: "asc" }, { id: "asc" }],
      select: { id: true, title: true, occurredOn: true },
    }),
  ]);

  return { older, newer };
}

/**
 * What happened on this day in earlier years. The retention feature, and the
 * reason a parent opens the app on a day they weren't planning to.
 */
export async function getOnThisDay(babyId: string, on: Date): Promise<MemoryCardData[]> {
  const month = on.getUTCMonth() + 1;
  const day = on.getUTCDate();

  const ids = await db.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "Memory"
    WHERE "babyId" = ${babyId}
      AND "deletedAt" IS NULL
      AND EXTRACT(MONTH FROM "occurredOn") = ${month}
      AND EXTRACT(DAY FROM "occurredOn") = ${day}
      AND EXTRACT(YEAR FROM "occurredOn") < ${on.getUTCFullYear()}
    ORDER BY "occurredOn" DESC
    LIMIT 12
  `;

  if (ids.length === 0) return [];

  const rows = await db.memory.findMany({
    where: { id: { in: ids.map((row) => row.id) } },
    orderBy: [{ occurredOn: "desc" }],
    ...cardArgs,
  });
  return rows.map(toCard);
}
