"use client";

import { useState } from "react";
import { purgeMedia, purgeMemory, restoreMedia, restoreMemory } from "@/lib/actions/memory";
import { restoreLetter } from "@/lib/actions/letter";
import { SubmitButton } from "@/components/forms/submit-button";
import { cn } from "@/lib/utils/cn";

/**
 * Putting something back is one tap. Destroying it is three, and says what it
 * means: the file itself, gone, not recoverable. The asymmetry is the point.
 */
export function RestoreMemory({
  memoryId,
  canPurge,
  className,
}: {
  memoryId: string;
  canPurge: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-3", className)}>
      <form action={restoreMemory}>
        <input type="hidden" name="memoryId" value={memoryId} />
        <SubmitButton variant="secondary" size="sm" pendingLabel="Putting it back…">
          Put it back
        </SubmitButton>
      </form>

      {canPurge && <PurgeButton action={purgeMemory} name="memoryId" value={memoryId} what="memory" />}
    </div>
  );
}

export function RestoreMediaItem({
  mediaId,
  canPurge,
  className,
}: {
  mediaId: string;
  canPurge: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <form action={restoreMedia}>
        <input type="hidden" name="mediaId" value={mediaId} />
        <SubmitButton variant="secondary" size="sm" pendingLabel="Putting it back…">
          Put it back
        </SubmitButton>
      </form>

      {canPurge && <PurgeButton action={purgeMedia} name="mediaId" value={mediaId} what="file" />}
    </div>
  );
}

/**
 * A letter's words were never destroyed, so there is nothing here to delete
 * for good — only to bring back.
 */
export function RestoreLetter({ letterId, className }: { letterId: string; className?: string }) {
  return (
    <form action={restoreLetter} className={className}>
      <input type="hidden" name="letterId" value={letterId} />
      <SubmitButton variant="secondary" size="sm" pendingLabel="Putting it back…">
        Put it back
      </SubmitButton>
    </form>
  );
}

function PurgeButton({
  action,
  name,
  value,
  what,
}: {
  action: (formData: FormData) => Promise<void>;
  name: string;
  value: string;
  what: "memory" | "file";
}) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="text-sm text-muted underline underline-offset-4 transition-colors hover:text-ink"
      >
        Delete for good
      </button>
    );
  }

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name={name} value={value} />
      <span className="text-sm text-muted">
        {what === "memory"
          ? "Destroy this memory and its files? This can't be undone."
          : "Destroy this file? This can't be undone."}
      </span>
      <SubmitButton variant="danger" size="sm" pendingLabel="Deleting…">
        Delete for good
      </SubmitButton>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="text-sm text-muted underline underline-offset-4 hover:text-ink"
      >
        Keep it
      </button>
    </form>
  );
}
