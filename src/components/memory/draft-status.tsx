"use client";

import { Check, CloudOff, Loader2 } from "lucide-react";
import type { DraftStatus as Status } from "./use-draft-autosave";
import { cn } from "@/lib/utils/cn";

/**
 * A quiet line, never a banner. A parent writing about their child should
 * never be made to think about saving — but if something is only on this
 * device, they are told plainly rather than reassured falsely.
 */
export function DraftStatus({ status, className }: { status: Status; className?: string }) {
  if (status === "clean") return null;

  const content =
    status === "saving" ? (
      <>
        <Loader2 size={13} strokeWidth={2} aria-hidden="true" className="animate-spin" />
        Saving
      </>
    ) : status === "saved" ? (
      <>
        <Check size={13} strokeWidth={2} aria-hidden="true" />
        Saved. You can come back to this
      </>
    ) : (
      <>
        <CloudOff size={13} strokeWidth={2} aria-hidden="true" />
        Kept on this device until you&rsquo;re back online
      </>
    );

  return (
    <p
      aria-live="polite"
      className={cn("caption inline-flex items-center gap-1.5 animate-fade", className)}
    >
      {content}
    </p>
  );
}
