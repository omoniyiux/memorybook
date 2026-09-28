import { Sticker } from "@/components/ui/sticker";
import type { StickerName } from "@/lib/stickers";
import { cn } from "@/lib/utils/cn";

/**
 * An empty archive is a beginning, not an error. These screens say so.
 */
export function EmptyState({
  title,
  description,
  action,
  sticker,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  sticker?: StickerName;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-20 text-center sm:py-28", className)}>
      {sticker && <Sticker name={sticker} size={80} float className="mb-7 animate-pop" />}
      <p className="display-sm max-w-md text-balance stagger-in" style={{ "--i": 1 } as React.CSSProperties}>
        {title}
      </p>
      {description && (
        <p
          className="mt-3 max-w-sm text-[0.9375rem] text-muted stagger-in"
          style={{ "--i": 2 } as React.CSSProperties}
        >
          {description}
        </p>
      )}
      {action && (
        <div className="mt-8 stagger-in" style={{ "--i": 3 } as React.CSSProperties}>
          {action}
        </div>
      )}
    </div>
  );
}
