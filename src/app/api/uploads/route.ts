import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ForbiddenError, NotFoundError, requireBaby } from "@/lib/permissions";
import { detectFileType, MAX_UPLOAD_BYTES } from "@/lib/media/validate";
import { processImage, processPoster } from "@/lib/media/process";
import { buildStorageKey, storage } from "@/lib/storage";
import { todayAsPlainDate } from "@/lib/dates";

export const maxDuration = 60;

/**
 * Files are uploaded one at a time, before the memory they belong to exists.
 * That is what makes per-file progress, retry of a single failed photo, and
 * "keep writing while the video finishes" possible.
 *
 * Every file arrives carrying the id of the draft it is being kept for, and
 * is attached to it in the same write that creates the row. A file is never
 * loose in the world, not even for a second, which is what lets the sweeper
 * be certain that anything unattached is genuinely rubbish rather than
 * somebody's afternoon.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return json({ error: "Please sign in again" }, 401);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "That upload didn't arrive in one piece" }, 400);
  }

  const babyId = form.get("babyId");
  const file = form.get("file");
  const draftId = form.get("draftId");

  if (typeof babyId !== "string" || !(file instanceof File)) {
    return json({ error: "Something was missing from that upload" }, 400);
  }

  if (file.size === 0) return json({ error: "That file is empty" }, 400);
  if (file.size > MAX_UPLOAD_BYTES) return json({ error: "That file is too large to keep" }, 413);

  let context;
  try {
    context = await requireBaby(user, babyId, "contribute");
  } catch (error) {
    if (error instanceof ForbiddenError) return json({ error: error.message }, 403);
    if (error instanceof NotFoundError) return json({ error: error.message }, 404);
    throw error;
  }

  // The draft is checked before a byte is read: a file that can't be given a
  // home shouldn't be stored at all.
  let draft: { id: string } | null = null;
  if (typeof draftId === "string" && draftId.length > 0) {
    draft = await db.memoryDraft.findFirst({
      where: { id: draftId, authorId: user.id, babyId: context.baby.id },
      select: { id: true },
    });
    if (!draft) return json({ error: "That unfinished memory isn't here any more" }, 409);
  }

  const bytes = Buffer.from(await file.arrayBuffer());

  // The bytes decide what this is — not the filename, not the Content-Type.
  const detected = detectFileType(bytes, file.type ?? "", bytes.byteLength);
  if (!detected.ok) return json({ error: detected.reason }, 415);

  const { type } = detected;
  const on = todayAsPlainDate();
  const keyBase = { familyId: context.familyId, babyId: context.baby.id, on };

  try {
    if (type.kind === "IMAGE") {
      const processed = await processImage(bytes);

      const storageKey = buildStorageKey({ ...keyBase, extension: processed.primary.extension });
      const thumbnailKey = buildStorageKey({ ...keyBase, extension: processed.thumbnail.extension, variant: "thumb" });

      await storage.put(storageKey, processed.primary.body, processed.primary.mimeType);
      await storage.put(thumbnailKey, processed.thumbnail.body, processed.thumbnail.mimeType);

      const media = await db.media.create({
        data: {
          babyId: context.baby.id,
          draftId: draft?.id ?? null,
          uploadedById: user.id,
          kind: "IMAGE",
          storageKey,
          thumbnailKey,
          mimeType: processed.primary.mimeType,
          sizeBytes: processed.primary.body.byteLength,
          width: processed.width,
          height: processed.height,
          placeholder: processed.placeholder,
        },
        select: { id: true, kind: true, width: true, height: true, placeholder: true },
      });

      return json({ media }, 201);
    }

    // Video and audio are stored as uploaded. A poster frame captured in the
    // browser stands in as the thumbnail, so there is no transcoder to run
    // before a parent can see what they just saved.
    const storageKey = buildStorageKey({ ...keyBase, extension: type.extension });
    await storage.put(storageKey, bytes, type.mimeType);

    let thumbnailKey: string | null = null;
    const poster = form.get("poster");
    if (type.kind === "VIDEO" && poster instanceof File && poster.size > 0 && poster.size < 8 * 1024 * 1024) {
      const posterBytes = Buffer.from(await poster.arrayBuffer());
      const posterCheck = detectFileType(posterBytes, poster.type ?? "", posterBytes.byteLength);
      if (posterCheck.ok && posterCheck.type.kind === "IMAGE") {
        const processedPoster = await processPoster(posterBytes);
        thumbnailKey = buildStorageKey({ ...keyBase, extension: processedPoster.extension, variant: "thumb" });
        await storage.put(thumbnailKey, processedPoster.body, processedPoster.mimeType);
      }
    }

    const media = await db.media.create({
      data: {
        babyId: context.baby.id,
        draftId: draft?.id ?? null,
        uploadedById: user.id,
        kind: type.kind,
        storageKey,
        thumbnailKey,
        mimeType: type.mimeType,
        sizeBytes: bytes.byteLength,
        width: numberOrNull(form.get("width")),
        height: numberOrNull(form.get("height")),
        durationMs: numberOrNull(form.get("durationMs")),
      },
      select: { id: true, kind: true, width: true, height: true, durationMs: true },
    });

    return json({ media }, 201);
  } catch (error) {
    console.error("[uploads] failed to store media", error);
    return json({ error: "Something went wrong while saving that file" }, 500);
  }
}

/** Client-reported dimensions are hints, so they are bounded before storing. */
function numberOrNull(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100_000_000) return null;
  return Math.round(parsed);
}

function json(body: unknown, status: number) {
  return Response.json(body, { status });
}
