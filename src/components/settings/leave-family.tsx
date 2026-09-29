"use client";

import { useState } from "react";
import { leaveFamily } from "@/lib/actions/account";
import { SubmitButton } from "@/components/forms/submit-button";

/**
 * Leaving somebody else's archive. Everything this person added stays where
 * it is — the archive belongs to the child, not to whoever typed it in.
 */
export function LeaveFamily({ familyId, familyName }: { familyId: string; familyName: string }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="text-sm text-muted underline underline-offset-4 transition-colors hover:text-ink"
      >
        Leave this archive
      </button>
    );
  }

  return (
    <form action={leaveFamily} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="familyId" value={familyId} />
      <p className="text-sm text-muted">
        Leave {familyName}? Anything you added stays in the archive.
      </p>
      <SubmitButton variant="danger" size="sm" pendingLabel="Leaving…">
        Yes, leave
      </SubmitButton>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="text-sm text-muted underline underline-offset-4 hover:text-ink"
      >
        Stay
      </button>
    </form>
  );
}
