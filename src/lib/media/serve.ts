import "server-only";
import { storage } from "@/lib/storage";

const SIGNED_URL_TTL_SECONDS = 300;

/**
 * Hands the bytes to the browser once access has already been established.
 *
 * With an object store that can sign URLs, the browser is redirected and
 * fetches directly — the app never proxies the file. With the local driver
 * there is nothing to sign, so the bytes are streamed through this route,
 * honouring Range requests so that videos can be scrubbed.
 */
export async function serveStoredObject(
  key: string,
  mimeType: string,
  request: Request,
  { downloadName }: { downloadName?: string } = {},
): Promise<Response> {
  const signed = await storage.signedUrl(key, SIGNED_URL_TTL_SECONDS, downloadName);
  if (signed) {
    return Response.redirect(signed, 307);
  }

  const disposition = downloadName
    ? `attachment; filename="${downloadName.replace(/"/g, "")}"`
    : "inline";

  // Keys are content-addressed by a random id and never rewritten, so a long
  // private cache is safe. `private` keeps it out of any shared cache.
  const baseHeaders: Record<string, string> = {
    "Content-Type": mimeType,
    "Cache-Control": "private, max-age=31536000, immutable",
    "Content-Disposition": disposition,
    "X-Content-Type-Options": "nosniff",
  };

  const range = request.headers.get("range");
  const totalSize = storage.size ? await storage.size(key) : null;

  if (range && totalSize && storage.readRange) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;

      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalSize) {
        return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${totalSize}` } });
      }

      const chunk = await storage.readRange(key, start, end);
      if (!chunk) return new Response("Not found", { status: 404 });

      return new Response(new Uint8Array(chunk), {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Range": `bytes ${start}-${end}/${totalSize}`,
          "Accept-Ranges": "bytes",
          "Content-Length": String(chunk.byteLength),
        },
      });
    }
  }

  const body = await storage.read(key);
  if (!body) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(body), {
    status: 200,
    headers: { ...baseHeaders, "Accept-Ranges": "bytes", "Content-Length": String(body.byteLength) },
  });
}
