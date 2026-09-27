import { getCurrentUser } from "@/lib/auth/session";
import { detectFileType } from "@/lib/media/validate";
import { processPoster } from "@/lib/media/process";
import { stagingKeyFor, storage } from "@/lib/storage";

export const maxDuration = 30;

/**
 * Avatars upload here rather than riding along with the form that sets them.
 *
 * A server action's body is capped at 1MB, and every photo taken on a phone
 * is larger than that — so an avatar sent through the form breaks the moment
 * somebody chooses a real picture rather than a tiny one. Uploading first and
 * submitting only a key keeps forms small, and puts avatars on the same path
 * as every other image: sniffed by its bytes, re-encoded, EXIF stripped.
 *
 * The file lands in a staging area belonging to this user. It becomes the
 * child's avatar only when the form is saved; anything left behind is cleared
 * by `npm run media:sweep`.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Please sign in again" }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "That upload didn't arrive in one piece" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ error: "No photo was sent" }, { status: 400 });
  }
  if (file.size > 25 * 1024 * 1024) {
    return Response.json({ error: "Photos need to be under 25MB" }, { status: 413 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());

  const detected = detectFileType(bytes, file.type ?? "", bytes.byteLength);
  if (!detected.ok) return Response.json({ error: detected.reason }, { status: 415 });
  if (detected.type.kind !== "IMAGE") {
    return Response.json({ error: "A profile photo needs to be a picture" }, { status: 415 });
  }

  try {
    const processed = await processPoster(bytes);
    const key = stagingKeyFor(user.id, processed.extension);
    await storage.put(key, processed.body, processed.mimeType);
    return Response.json({ key }, { status: 201 });
  } catch (error) {
    console.error("[avatars] failed to store", error);
    return Response.json({ error: "Something went wrong with that photo" }, { status: 500 });
  }
}
