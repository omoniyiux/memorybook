import { Sticker } from "@/components/ui/sticker";
import { isStickerName, STICKER_LABELS, type StickerName } from "@/lib/stickers";
import { cn } from "@/lib/utils/cn";

/**
 * The stickers somebody put on a memory, scattered rather than lined up — a
 * row of evenly spaced icons looks like a toolbar, a slight tilt looks like
 * they were stuck on by hand.
 *
 * The tilt is derived from the sticker's own name, so it never changes
 * between renders or between the server and the browser.
 */
export function StickerStrip({
  stickers,
  size = 44,
  animateOnHover,
  className,
}: {
  stickers: string[];
  size?: number;
  /** Straighten up slightly when the card they sit on is hovered. */
  animateOnHover?: boolean;
  className?: string;
}) {
  const valid = stickers.filter(isStickerName);
  if (valid.length === 0) return null;

  return (
    <ul className={cn("flex flex-wrap items-center gap-2", className)}>
      {valid.map((sticker, index) => (
        <li
          key={sticker}
          className={cn(
            "animate-pop transition-transform duration-300 ease-[var(--ease-pop)]",
            animateOnHover && "group-hover:!rotate-0 group-hover:scale-110",
          )}
          style={
            {
              transform: `rotate(${tiltFor(sticker)}deg)`,
              animationDelay: `${index * 70}ms`,
            } as React.CSSProperties
          }
        >
          <Sticker name={sticker} size={size} decorative={false} />
          <span className="sr-only">{STICKER_LABELS[sticker]}</span>
        </li>
      ))}
    </ul>
  );
}

function tiltFor(sticker: StickerName): number {
  let sum = 0;
  for (let i = 0; i < sticker.length; i++) sum += sticker.charCodeAt(i);
  return (sum % 13) - 6;
}
