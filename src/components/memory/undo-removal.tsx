import Link from "next/link";
import { restoreMemory } from "@/lib/actions/memory";
import { SubmitButton } from "@/components/forms/submit-button";
import { cn } from "@/lib/utils/cn";

/**
 * The line that appears where a memory used to be.
 *
 * A removal you can't immediately undo is a removal a parent has to be brave
 * about, and nobody should have to be brave about tidying their own archive.
 */
export function UndoRemoval({
  memoryId,
  babyId,
  className,
}: {
  memoryId: string;
  babyId: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[var(--radius-md)] bg-shade px-4 py-3.5",
        className,
      )}
    >
      <p className="text-sm">That memory was removed. It&rsquo;s still kept, and nothing was deleted.</p>
      <form action={restoreMemory}>
        <input type="hidden" name="memoryId" value={memoryId} />
        <SubmitButton variant="secondary" size="sm" pendingLabel="Putting it back…">
          Undo
        </SubmitButton>
      </form>
      <Link
        href={`/baby/${babyId}/removed`}
        className="text-sm text-muted underline underline-offset-4 hover:text-ink"
      >
        See everything removed
      </Link>
    </div>
  );
}
