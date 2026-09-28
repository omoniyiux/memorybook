import "./load-env";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { storage } from "../src/lib/storage";

/**
 * Checks that every photograph, video and recording this archive claims to
 * hold is actually there.
 *
 * A database row is a promise. This is the script that tests the promise, by
 * asking object storage for the bytes behind every row — originals,
 * thumbnails, and the files behind removed items, which are still owed to the
 * family that removed them.
 *
 * It changes nothing. It reports, and exits non-zero if anything is missing,
 * so it can sit in a cron job or a deploy check and be noisy exactly once:
 * the first time something is wrong, rather than the day somebody goes
 * looking for a photograph.
 *
 *   npm run media:verify
 *   npm run media:verify -- --baby <babyId>
 */
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

type Missing = { mediaId: string; key: string; what: "original" | "thumbnail"; babyName: string; occurredOn: Date | null };

async function main() {
  const babyArg = argValue("--baby");

  const rows = await db.media.findMany({
    where: babyArg ? { babyId: babyArg } : {},
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      storageKey: true,
      thumbnailKey: true,
      sizeBytes: true,
      kind: true,
      deletedAt: true,
      occurredOn: true,
      baby: { select: { name: true } },
    },
  });

  if (rows.length === 0) {
    console.log("Nothing to check yet.");
    return;
  }

  console.log(`Checking ${rows.length} file${rows.length === 1 ? "" : "s"} in ${storage.name} storage…\n`);

  const missing: Missing[] = [];
  let bytes = 0;
  let checked = 0;

  for (const row of rows) {
    bytes += row.sizeBytes;
    checked += 1;

    if (!(await exists(row.storageKey))) {
      missing.push({
        mediaId: row.id,
        key: row.storageKey,
        what: "original",
        babyName: row.baby.name,
        occurredOn: row.occurredOn,
      });
    }

    if (row.thumbnailKey && !(await exists(row.thumbnailKey))) {
      missing.push({
        mediaId: row.id,
        key: row.thumbnailKey,
        what: "thumbnail",
        babyName: row.baby.name,
        occurredOn: row.occurredOn,
      });
    }

    if (checked % 100 === 0) process.stdout.write(`  …${checked}\n`);
  }

  const removed = rows.filter((row) => row.deletedAt).length;

  console.log(`\n${rows.length} file(s), ${formatBytes(bytes)}.`);
  if (removed > 0) console.log(`${removed} of them are in "Recently removed" and still kept.`);

  if (missing.length === 0) {
    console.log("\nEvery file is where it should be.");
    return;
  }

  console.error(`\n${missing.length} file(s) are missing from storage:\n`);
  for (const item of missing) {
    const when = item.occurredOn ? item.occurredOn.toISOString().slice(0, 10) : "undated";
    console.error(`  • ${item.what.padEnd(9)} ${item.babyName} ${when}  media=${item.mediaId}  key=${item.key}`);
  }
  console.error(
    "\nA missing original means the bytes are gone from the bucket while the archive still expects them." +
      "\nCheck the storage driver and bucket in .env.local, and any lifecycle rule on the bucket itself.",
  );
  process.exitCode = 1;
}

async function exists(key: string): Promise<boolean> {
  if (storage.size) {
    const size = await storage.size(key).catch(() => null);
    if (size !== null) return size > 0;
    return false;
  }
  const body = await storage.read(key).catch(() => null);
  return body !== null && body.byteLength > 0;
}

function argValue(flag: string): string | null {
  const index = process.argv.indexOf(flag);
  if (index === -1) return null;
  return process.argv[index + 1] ?? null;
}

function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`;
  if (value < 1024 ** 2) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 ** 3) return `${(value / 1024 ** 2).toFixed(1)} MB`;
  return `${(value / 1024 ** 3).toFixed(2)} GB`;
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
