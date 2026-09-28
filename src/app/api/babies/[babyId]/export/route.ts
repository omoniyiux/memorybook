import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ForbiddenError, NotFoundError, requireBaby } from "@/lib/permissions";
import { storage } from "@/lib/storage";
import { createZipStream, type ZipEntry } from "@/lib/export/zip";
import { formatLongDate, ageAt } from "@/lib/dates";
import { moodMeta } from "@/lib/moods";

// The platform's ceiling, not a target: the export streams, so it starts
// sending within a second and a family archive finishes long before this.
// See the note in PRODUCT.md about moving it to a background job the day an
// archive is large enough to need one.
export const maxDuration = 300;

const PAGE = 25;

/**
 * The whole archive, as a folder of files anyone can open in twenty years
 * without this app existing.
 *
 * Originals, foldered by year, beside the story they belong to as plain text,
 * plus one JSON file holding everything the app knows. Nothing here is a
 * proprietary format and nothing needs Memorybook to read it — which is the
 * point: an archive you can't get out of is not an archive, it's a hostage.
 *
 * It streams, so a family with eighteen years of video downloads in constant
 * memory rather than waiting for a server to assemble it all first.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ babyId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { babyId } = await params;

  let context;
  try {
    // Taking a copy of everything is an owner's decision, not a viewer's.
    context = await requireBaby(user, babyId, "manage");
  } catch (error) {
    if (error instanceof ForbiddenError) return new Response(error.message, { status: 403 });
    if (error instanceof NotFoundError) return new Response("Not found", { status: 404 });
    throw error;
  }

  const { baby } = context;
  const slug = slugify(baby.name);
  const stamp = new Date().toISOString().slice(0, 10);

  const stream = createZipStream(entries(baby, slug));

  return new Response(stream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}-memorybook-${stamp}.zip"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

type Baby = { id: string; name: string; birthDate: Date; bio: string | null; birthPlace: string | null };

type ExportCursor = { occurredOn: Date; id: string } | null;

/** One page of the story, oldest first — an export reads like the archive does. */
function memoryPage(babyId: string, cursor: ExportCursor) {
  return db.memory.findMany({
    where: {
      babyId,
      deletedAt: null,
      ...(cursor
        ? {
            OR: [
              { occurredOn: { gt: cursor.occurredOn } },
              { occurredOn: cursor.occurredOn, id: { gt: cursor.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ occurredOn: "asc" }, { id: "asc" }],
    take: PAGE,
    select: {
      id: true,
      title: true,
      body: true,
      occurredOn: true,
      kind: true,
      mood: true,
      stickers: true,
      createdAt: true,
      author: { select: { name: true } },
      location: { select: { name: true } },
      milestone: { select: { title: true } },
      people: { select: { person: { select: { name: true } } } },
      media: {
        where: { deletedAt: null },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true, kind: true, storageKey: true, mimeType: true, durationMs: true },
      },
    },
  });
}

async function* entries(baby: Baby, slug: string): AsyncGenerator<ZipEntry> {
  const encoder = new TextEncoder();
  const text = (value: string) => async () => encoder.encode(value);

  yield { path: `${slug}/README.txt`, body: text(readme(baby)) };

  const summary: Record<string, unknown>[] = [];
  let cursor: ExportCursor = null;

  for (;;) {
    const page = await memoryPage(baby.id, cursor);

    if (page.length === 0) break;

    for (const memory of page) {
      const year = memory.occurredOn.getUTCFullYear();
      const day = memory.occurredOn.toISOString().slice(0, 10);
      const folder = `${slug}/memories/${year}/${day}-${slugify(memory.title ?? firstWords(memory.body) ?? "memory")}`;
      const age = ageAt(baby.birthDate, memory.occurredOn);
      const people = memory.people.map((entry) => entry.person.name);

      yield {
        path: `${folder}/story.txt`,
        body: text(storyFile({ memory, baby, ageLabel: age.label, people })),
        modified: memory.createdAt,
      };

      let index = 0;
      for (const media of memory.media) {
        index += 1;
        const name = `${String(index).padStart(2, "0")}-${media.kind.toLowerCase()}.${extensionFor(media.mimeType)}`;
        yield {
          path: `${folder}/${name}`,
          body: async () => {
            const bytes = await storage.read(media.storageKey).catch(() => null);
            return bytes ? new Uint8Array(bytes) : null;
          },
          modified: memory.createdAt,
        };
      }

      summary.push({
        date: day,
        age: age.label,
        kind: memory.kind,
        title: memory.title ?? memory.milestone?.title ?? null,
        story: memory.body,
        mood: memory.mood ? moodMeta(memory.mood)?.label ?? memory.mood : null,
        stickers: memory.stickers,
        people,
        place: memory.location?.name ?? null,
        keptBy: memory.author.name,
        files: memory.media.length,
        folder: folder.slice(slug.length + 1),
      });

      cursor = { occurredOn: memory.occurredOn, id: memory.id };
    }

    if (page.length < PAGE) break;
  }

  // Letters, including sealed ones: this is the family's own copy, and an
  // export that quietly left out the letter written for an eighteenth
  // birthday would be a lie about what the archive holds.
  const letters = await db.letter.findMany({
    where: { babyId: baby.id, deletedAt: null },
    orderBy: { writtenOn: "asc" },
    select: {
      id: true,
      title: true,
      body: true,
      writtenOn: true,
      unlockOn: true,
      createdAt: true,
      author: { select: { name: true } },
    },
  });

  for (const letter of letters) {
    const day = letter.writtenOn.toISOString().slice(0, 10);
    yield {
      path: `${slug}/letters/${day}-${slugify(letter.title)}.txt`,
      body: text(
        [
          letter.title,
          "",
          `Written by ${letter.author.name} on ${formatLongDate(letter.writtenOn)}.`,
          letter.unlockOn ? `Sealed until ${formatLongDate(letter.unlockOn)}.` : null,
          "",
          letter.body,
          "",
        ]
          .filter((line) => line !== null)
          .join("\n"),
      ),
      modified: letter.createdAt,
    };
  }

  yield {
    path: `${slug}/memories.json`,
    body: text(
      JSON.stringify(
        {
          child: {
            name: baby.name,
            born: baby.birthDate.toISOString().slice(0, 10),
            birthPlace: baby.birthPlace,
            about: baby.bio,
          },
          exportedAt: new Date().toISOString(),
          memories: summary,
          letters: letters.map((letter) => ({
            title: letter.title,
            writtenOn: letter.writtenOn.toISOString().slice(0, 10),
            unlockOn: letter.unlockOn?.toISOString().slice(0, 10) ?? null,
            by: letter.author.name,
            body: letter.body,
          })),
        },
        null,
        2,
      ),
    ),
  };
}

function storyFile(params: {
  memory: {
    title: string | null;
    body: string | null;
    occurredOn: Date;
    mood: string | null;
    stickers: string[];
    author: { name: string };
    location: { name: string } | null;
    milestone: { title: string } | null;
  };
  baby: Baby;
  ageLabel: string;
  people: string[];
}): string {
  const { memory, baby, ageLabel, people } = params;

  const heading = memory.title ?? memory.milestone?.title ?? null;

  return [
    // Without a title the date is the heading, so it isn't printed twice.
    ...(heading ? [heading, ""] : []),
    formatLongDate(memory.occurredOn),
    `${baby.name} was ${ageLabel}.`,
    memory.location ? `At ${memory.location.name}.` : null,
    people.length ? `With ${people.join(", ")}.` : null,
    memory.milestone ? `A first: ${memory.milestone.title}` : null,
    "",
    memory.body ?? "",
    "",
    `Kept by ${memory.author.name}.`,
    "",
  ]
    .filter((line) => line !== null)
    .join("\n");
}

function readme(baby: Baby): string {
  return [
    `${baby.name}'s Memorybook`,
    "",
    `Born ${formatLongDate(baby.birthDate)}.`,
    "",
    "This folder is the whole archive, exported as ordinary files.",
    "",
    "  memories/<year>/<date>-<title>/   one folder per memory",
    "      story.txt                     what was written, who was there, where",
    "      01-image.jpg, 02-video.mp4    the originals, in the order they were added",
    "  letters/                          letters written to this child, sealed ones included",
    "  memories.json                     everything above, as structured data",
    "",
    "Nothing here needs Memorybook to open. Photographs are the originals as",
    "uploaded, minus the location data that was stripped when they arrived.",
    "",
    "Keep a copy somewhere that isn't a phone.",
    "",
  ].join("\n");
}

function firstWords(body: string | null): string | null {
  if (!body) return null;
  return body.trim().split(/\s+/).slice(0, 6).join(" ") || null;
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "memory"
  );
}

function extensionFor(mimeType: string): string {
  const known: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "video/webm": "webm",
    "audio/mpeg": "mp3",
    "audio/mp4": "m4a",
    "audio/aac": "aac",
    "audio/wav": "wav",
    "audio/webm": "weba",
    "audio/ogg": "ogg",
  };
  return known[mimeType] ?? mimeType.split("/")[1]?.replace(/[^a-z0-9]/gi, "") ?? "bin";
}
