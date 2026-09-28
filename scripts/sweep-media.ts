import "./load-env";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { storage } from "../src/lib/storage";

/**
 * Clears out genuine rubbish, and nothing else.
 *
 * This script used to delete two things: files not attached to a memory, and
 * files belonging to memories somebody had removed. Both could destroy a
 * photograph a family still wanted — the first because an upload that finished
 * while a parent was interrupted looks identical to one they abandoned, and
 * the second because "removed" in this app has always meant hidden, and a
 * family that changes its mind in five weeks rather than four should not be
 * punished for it.
 *
 * So it no longer does either. What remains is the only thing that is
 * unambiguously rubbish:
 *
 *   • rows attached to no memory, no letter and no draft — which, since every
 *     upload is bound to a draft as it lands, can now only be left behind by a
 *     crash mid-request. Swept after a day.
 *   • avatars staged but never saved, in a user's own staging area.
 *   • drafts that were opened and never written in, which hold nothing.
 *
 * Removed memories and removed photos stay where they are, for as long as the
 * family leaves them there. The only thing that destroys them is an owner
 * choosing to, on the "Recently removed" screen.
 *
 * Run it from cron, a scheduled function, or by hand:  npm run media:sweep
 */
const ORPHAN_GRACE_HOURS = 24;
const EMPTY_DRAFT_GRACE_HOURS = 48;

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const now = Date.now();
  const orphanCutoff = new Date(now - ORPHAN_GRACE_HOURS * 3600_000);

  const orphans = await db.media.findMany({
    where: {
      memoryId: null,
      letterId: null,
      draftId: null,
      deletedAt: null,
      createdAt: { lt: orphanCutoff },
    },
    select: { id: true, storageKey: true, thumbnailKey: true, sizeBytes: true },
  });

  const emptyDrafts = await db.memoryDraft.findMany({
    where: {
      body: null,
      title: null,
      locationName: null,
      media: { none: {} },
      updatedAt: { lt: new Date(now - EMPTY_DRAFT_GRACE_HOURS * 3600_000) },
    },
    select: { id: true },
  });

  const staleStaged = await stagedAvatars(now);

  console.log(`${orphans.length} file(s) attached to nothing.`);
  console.log(`${emptyDrafts.length} empty draft(s).`);
  console.log(`${staleStaged.length} staged avatar(s) past their grace period.`);

  const kept = await db.media.count({ where: { deletedAt: { not: null } } });
  if (kept > 0) {
    console.log(`${kept} removed file(s) are being kept. This script never touches those.`);
  }

  if (dryRun) {
    console.log("Dry run — nothing was deleted.");
    return;
  }

  let removed = 0;
  for (const media of orphans) {
    await storage.remove(media.storageKey).catch((error) => {
      console.warn(`Could not remove ${media.storageKey}:`, error);
    });
    if (media.thumbnailKey) await storage.remove(media.thumbnailKey).catch(() => {});
    await db.media.delete({ where: { id: media.id } });
    removed += 1;
  }

  for (const file of staleStaged) {
    await storage.remove(file.key).catch(() => {});
  }

  if (emptyDrafts.length > 0) {
    await db.memoryDraft.deleteMany({ where: { id: { in: emptyDrafts.map((draft) => draft.id) } } });
  }

  console.log(`Swept ${removed} file(s), ${staleStaged.length} staged avatar(s), ${emptyDrafts.length} empty draft(s).`);
}

/** Avatars chosen but never saved, left in a user's staging area. */
async function stagedAvatars(now: number) {
  const staged = await storage.list("staging/");
  return staged.filter((file) => file.modifiedAt.getTime() < now - ORPHAN_GRACE_HOURS * 3600_000);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
