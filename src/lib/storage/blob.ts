import { del, get, head, list, put } from "@vercel/blob";
import type { StorageDriver } from "./types";

/**
 * Vercel Blob, as a private store.
 *
 * Every object is written with `access: "private"`, so nothing in this store
 * has a public address — the same promise the S3 driver keeps with a private
 * bucket. Bytes are read back through `/api/media/[mediaId]`, which has
 * already checked that a `FamilyMember` row ties the viewer to the child.
 *
 * `signedUrl` deliberately returns null. Blob can presign a URL for a private
 * object, but only by first issuing a delegation token — a control-plane round
 * trip per request. Streaming through the app is one hop, keeps the access
 * check and the bytes on the same path, and is what the local driver already
 * does. If egress on this ever matters, `issueSignedToken` + `presignUrl` is
 * the change, and it is contained entirely in this file.
 */
export const blobDriver: StorageDriver = {
  name: "blob",

  async put(key, body, contentType) {
    await put(key, body, {
      access: "private",
      contentType,
      // The key is already unique and is what the database stores; a random
      // suffix would make the row point at a path that doesn't exist.
      addRandomSuffix: false,
      allowOverwrite: true,
    });
  },

  async read(key) {
    const result = await get(key, { access: "private" }).catch(() => null);
    if (!result?.stream) return null;
    return bufferFrom(result.stream);
  },

  async remove(key) {
    await del(key);
  },

  async signedUrl() {
    return null;
  },

  async size(key) {
    const result = await head(key).catch(() => null);
    return result?.size ?? null;
  },

  async readRange(key, start, end) {
    const result = await get(key, {
      access: "private",
      headers: { Range: `bytes=${start}-${end}` },
    }).catch(() => null);

    if (!result?.stream) return null;
    const bytes = await bufferFrom(result.stream);

    // A store that ignored the Range header would hand back the whole object,
    // and serving that as a 206 would corrupt playback. Slice to be sure.
    if (bytes.byteLength > end - start + 1) return bytes.subarray(start, end + 1);
    return bytes;
  },

  async list(prefix) {
    const found: { key: string; modifiedAt: Date }[] = [];
    let cursor: string | undefined;

    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      for (const blob of page.blobs) {
        found.push({ key: blob.pathname, modifiedAt: blob.uploadedAt });
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);

    return found;
  },
};

async function bufferFrom(stream: ReadableStream<Uint8Array>): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  const reader = stream.getReader();

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }

  return Buffer.concat(chunks);
}
