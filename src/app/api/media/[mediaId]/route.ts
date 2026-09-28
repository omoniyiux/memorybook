import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { serveStoredObject } from "@/lib/media/serve";

function downloadFilename(babyName: string, on: Date, mimeType: string): string {
  const day = on.toISOString().slice(0, 10);
  const slug = babyName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "memory";
  return `${slug}-${day}.${extensionFor(mimeType)}`;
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

/**
 * The single door to a family's photos, videos and recordings.
 *
 * Knowing a media id is not enough and knowing a storage key is worth
 * nothing: the row is only returned when a FamilyMember row ties the viewer
 * to the child the media belongs to.
 */
export async function GET(request: Request, { params }: { params: Promise<{ mediaId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { mediaId } = await params;

  const media = await db.media.findFirst({
    where: { id: mediaId, baby: { family: { members: { some: { userId: user.id } } } } },
    select: {
      storageKey: true,
      thumbnailKey: true,
      mimeType: true,
      kind: true,
      occurredOn: true,
      createdAt: true,
      baby: { select: { name: true } },
    },
  });

  // Deliberately indistinguishable from "this media does not exist".
  if (!media) return new Response("Not found", { status: 404 });

  const search = new URL(request.url).searchParams;
  const wantsThumb = search.get("v") === "thumb";
  const useThumb = wantsThumb && media.thumbnailKey;

  // A family should always be able to get a full-size copy of their own
  // photograph out of here, one tap, without exporting the whole archive.
  const downloadName =
    search.get("download") === "1"
      ? downloadFilename(media.baby.name, media.occurredOn ?? media.createdAt, media.mimeType)
      : undefined;

  return serveStoredObject(
    useThumb ? media.thumbnailKey! : media.storageKey,
    useThumb ? "image/jpeg" : media.mimeType,
    request,
    { downloadName },
  );
}
