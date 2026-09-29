"use client";

import { useState } from "react";
import Link from "next/link";
import { deleteMemory } from "@/lib/actions/memory";
import { Button, buttonClass } from "@/components/ui/button";
import { SubmitButton } from "@/components/forms/submit-button";
import { cn } from "@/lib/utils/cn";

/**
 * Removing a memory asks once, in plain words, because these are often the
 * only copies a family has. Nothing here is a one-tap destructive action.
 */
export function MemoryActions({
  memoryId,
  babyId,
  canEdit,
  canRemove,
  className,
}: {
  memoryId: string;
  babyId: string;
  canEdit: boolean;
  canRemove: boolean;
  className?: string;
}) {
  const [confirming, setConfirming] = useState(false);

  if (!canEdit && !canRemove) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-3", className)}>
      {canEdit && (
        <Link href={`/memory/${memoryId}/edit`} className={buttonClass("secondary", "sm")}>
          Edit
        </Link>
      )}

      {canRemove &&
        (confirming ? (
          <form action={deleteMemory} className="flex items-center gap-3">
            <input type="hidden" name="memoryId" value={memoryId} />
            <input type="hidden" name="babyId" value={babyId} />
            <p className="text-sm text-muted">Remove this memory?</p>
            <SubmitButton variant="danger" size="sm" pendingLabel="Removing…">
              Yes, remove it
            </SubmitButton>
            <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </form>
        ) : (
          <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(true)}>
            Remove
          </Button>
        ))}
    </div>
  );
}
