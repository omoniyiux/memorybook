import "server-only";
import { isStagingKeyFor, storage } from "@/lib/storage";

/**
 * Moves a photo out of the uploader's staging area and into its final home.
 *
 * The staged key must belong to the person doing the claiming — one user
 * cannot claim another's upload by guessing at a path. The bytes were sniffed
 * and re-encoded when they were staged, so all that is left is to file them.
 */
export async function claimStagedAvatar(
  stagedKey: string | null,
  userId: string,
  destinationKey: string,
): Promise<string | null> {
  if (!stagedKey || !isStagingKeyFor(stagedKey, userId)) return null;

  const bytes = await storage.read(stagedKey);
  if (!bytes) return null;

  await storage.put(destinationKey, bytes, "image/jpeg");
  await storage.remove(stagedKey).catch(() => {});

  return destinationKey;
}
