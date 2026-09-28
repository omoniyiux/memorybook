import { mkdir, open, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StorageDriver } from "./types";

/**
 * Writes media to `.storage/` next to the project. Meant for development and
 * for self-hosting on a single box with a persistent disk — it has no way to
 * sign a URL, so bytes are streamed back through an authorised route.
 */
const ROOT = path.join(process.cwd(), ".storage");

function resolveWithin(key: string): string {
  const target = path.resolve(ROOT, key);
  // A key containing ../ must never escape the storage root.
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) {
    throw new Error("Refusing to access a path outside the storage root");
  }
  return target;
}

export const localDriver: StorageDriver = {
  name: "local",

  async put(key, body) {
    const target = resolveWithin(key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, body);
  },

  async read(key) {
    try {
      return await readFile(resolveWithin(key));
    } catch {
      return null;
    }
  },

  async remove(key) {
    await rm(resolveWithin(key), { force: true });
  },

  async size(key) {
    try {
      return (await stat(resolveWithin(key))).size;
    } catch {
      return null;
    }
  },

  async readRange(key, start, end) {
    let handle;
    try {
      handle = await open(resolveWithin(key), "r");
      const length = end - start + 1;
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buffer, 0, length, start);
      return buffer.subarray(0, bytesRead);
    } catch {
      return null;
    } finally {
      await handle?.close();
    }
  },

  async list(prefix) {
    const root = resolveWithin(prefix);
    const found: { key: string; modifiedAt: Date }[] = [];

    try {
      const entries = await readdir(root, { withFileTypes: true, recursive: true });
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        const absolute = path.join(entry.parentPath, entry.name);
        const info = await stat(absolute);
        found.push({ key: path.relative(ROOT, absolute), modifiedAt: info.mtime });
      }
    } catch {
      // A prefix that was never written to simply has nothing under it.
    }

    return found;
  },

  async signedUrl() {
    return null;
  },
};
