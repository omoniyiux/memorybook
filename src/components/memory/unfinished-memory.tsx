import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { Sticker } from "@/components/ui/sticker";
import { cn } from "@/lib/utils/cn";

/**
 * "You were in the middle of something."
 *
 * A parent interrupted halfway through a memory — which is most of them —
 * should find it waiting rather than wonder whether the photos they chose
 * went anywhere. This is the visible half of the promise the draft makes.
 */
export function UnfinishedMemory({
  babyId,
  draft,
  className,
}: {
  babyId: string;
  draft: { id: string; body: string | null; title: string | null; mediaCount: number; updatedAt: string };
  className?: string;
}) {
  const preview = draft.title ?? excerpt(draft.body);

  return (
    <Link
      href={`/baby/${babyId}/new`}
      className={cn(
        "flex items-center gap-4 rounded-[var(--radius-md)] border border-line bg-surface px-4 py-4 press hover:border-line-strong",
        className,
      )}
    >
      <Sticker name="pencil" size={36} className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9375rem]">Pick up where you left off</span>
        <span className="caption mt-0.5 block truncate">
          {preview ? `“${preview}” · ` : ""}
          {draft.mediaCount > 0 && `${draft.mediaCount} file${draft.mediaCount === 1 ? "" : "s"} kept · `}
          {formatDistanceToNow(new Date(draft.updatedAt), { addSuffix: true })}
        </span>
      </span>
    </Link>
  );
}

function excerpt(body: string | null): string | null {
  if (!body) return null;
  const clean = body.trim().replace(/\s+/g, " ");
  return clean.length > 48 ? `${clean.slice(0, 48).trimEnd()}…` : clean;
}
